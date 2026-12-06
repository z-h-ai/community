import { randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	readdirSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { signUploadToken } from "../../storage/upload-token";

/**
 * PERF-MEDIA-01：local driver 公开回读端点的分段请求（Range）与流式传输。
 *
 * 事故（2026-11-28 路演卡顿）：该端点把整个文件 read 进内存一次性返回，且
 * 不支持 Range——浏览器无法拖动进度条；手机拍摄的 MP4 元信息（moov）在文件
 * 末尾，必须整包下完才能起播；每个并发播放占用约 3 倍文件大小的内存（线上
 * 实测单个 63.5MB 视频使容器内存 +190MB），多人同时观看即拖慢整站。
 *
 * 本文件断言修复后的静态文件语义：单区间 206 / Content-Range / Accept-Ranges /
 * Content-Length、不可满足区间 416、畸形单区间回退整包、If-Range、HEAD 不读
 * 文件体，以及直传 PUT 落盘内容逐字节一致。storage/local-storage 用真实临时
 * 文件（不 mock，否则测不到流式语义）；db 与 auth 中间件 mock。
 */
vi.mock("@community/lib-server/database/prisma", () => ({ db: {} }));

// 会话用户 id 可按用例切换（user-key-1 用例要验证含黑名单子串的 id 不被误伤）
const authState = vi.hoisted(() => ({ userId: "user-1" }));

vi.mock("../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", { id: authState.userId });
		await next();
	},
}));

const bucket = config.storage.bucketNames.public;
const testScope = `__tests__/${randomUUID()}`;
const uploadRoot = path.join(process.cwd(), ".data", "uploads");
const scopeDir = path.join(uploadRoot, bucket, testScope);

// 经分配端点产生的 key（avatar 落在桶根，不在 scope 目录下）逐个登记，
// afterAll 精确清理
const allocatedKeys: string[] = [];

// 256KB 确定性内容：第 i 字节 = i % 251，便于逐字节比对任意区间
const SIZE = 256 * 1024;
const content = Buffer.alloc(SIZE);
for (let i = 0; i < SIZE; i++) {
	content[i] = i % 251;
}

beforeAll(() => {
	// COM-3：local driver 直传 PUT 需要 (bucket, path) 令牌，测前注入密钥。
	// process.env 赋 undefined 会落成字符串 "undefined"，所以走 stubEnv：
	// unstubAllEnvs 会把 stub 前不存在的 key 真正删掉
	vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
	mkdirSync(path.join(scopeDir, "media"), { recursive: true });
	writeFileSync(path.join(scopeDir, "media", "range-sample.bin"), content);
});

afterAll(() => {
	// 落盘路径是 .data/uploads/<bucket>/__tests__/<scope>/：清理要带上桶层，
	// 且只删本文件的 scope（其他测试文件共享 __tests__ 父目录，并行跑时不能互删）
	rmSync(path.join(uploadRoot, bucket, testScope), {
		recursive: true,
		force: true,
	});
	// 分配端点产出的桶根 key（avatar 无目录前缀）逐个删
	for (const key of allocatedKeys) {
		try {
			unlinkSync(path.join(uploadRoot, bucket, key));
		} catch {
			// 清理尽力而为
		}
	}
	vi.unstubAllEnvs();
});

// UPLOAD_DRIVER / MAX_FILE_SIZE 在模块加载时读取：统一走动态 import 并缓存
let routerPromise: Promise<typeof import("../uploads")> | null = null;
const uploadsRouterP = () => {
	if (!routerPromise) {
		vi.stubEnv("UPLOAD_DRIVER", "local");
		routerPromise = import("../uploads");
	}
	return routerPromise;
};

const filePath = `${testScope}/media/range-sample.bin`;
const fileUrl = () => `/uploads/file/${bucket}/${filePath}`;

const routerP = () => uploadsRouterP().then((m) => m.uploadsRouter);

const get = (headers: Record<string, string> = {}) =>
	routerP().then((router) => router.request(fileUrl(), { headers }));

describe("uploads local driver 公开回读（PERF-MEDIA-01 Range/流式）", () => {
	it("无 Range：200 整包，带 Accept-Ranges / Content-Length / 强缓存头", async () => {
		const res = await get();
		expect(res.status).toBe(200);
		expect(res.headers.get("Accept-Ranges")).toBe("bytes");
		expect(res.headers.get("Content-Length")).toBe(String(SIZE));
		expect(res.headers.get("Content-Type")).toBe(
			"application/octet-stream",
		);
		expect(res.headers.get("Cache-Control")).toBe(
			"public, max-age=31536000, immutable",
		);
		expect(res.headers.get("ETag")).toBeTruthy();
		expect(res.headers.get("Last-Modified")).toBeTruthy();
		expect(Buffer.from(await res.arrayBuffer()).equals(content)).toBe(true);
	});

	it("bytes=0-9 → 206，仅返回前 10 字节", async () => {
		const res = await get({ Range: "bytes=0-9" });
		expect(res.status).toBe(206);
		expect(res.headers.get("Content-Range")).toBe(`bytes 0-9/${SIZE}`);
		expect(res.headers.get("Content-Length")).toBe("10");
		expect(
			Buffer.from(await res.arrayBuffer()).equals(
				content.subarray(0, 10),
			),
		).toBe(true);
	});

	it("bytes=100000-（开区间）→ 206，返回到文件末尾", async () => {
		const res = await get({ Range: "bytes=100000-" });
		expect(res.status).toBe(206);
		expect(res.headers.get("Content-Range")).toBe(
			`bytes 100000-${SIZE - 1}/${SIZE}`,
		);
		const body = Buffer.from(await res.arrayBuffer());
		expect(body.length).toBe(SIZE - 100000);
		expect(body.equals(content.subarray(100000))).toBe(true);
	});

	it("bytes=-4096（后缀区间）→ 206，返回末尾 4096 字节", async () => {
		const res = await get({ Range: "bytes=-4096" });
		expect(res.status).toBe(206);
		expect(res.headers.get("Content-Range")).toBe(
			`bytes ${SIZE - 4096}-${SIZE - 1}/${SIZE}`,
		);
		expect(
			Buffer.from(await res.arrayBuffer()).equals(
				content.subarray(SIZE - 4096),
			),
		).toBe(true);
	});

	it("区间终点超过文件长度 → 截断到 SIZE-1", async () => {
		const res = await get({ Range: `bytes=10-${SIZE + 5000}` });
		expect(res.status).toBe(206);
		expect(res.headers.get("Content-Range")).toBe(
			`bytes 10-${SIZE - 1}/${SIZE}`,
		);
		expect(res.headers.get("Content-Length")).toBe(String(SIZE - 10));
		await res.arrayBuffer();
	});

	it("起点越界 → 416 + Content-Range: bytes */SIZE", async () => {
		const res = await get({ Range: `bytes=${SIZE}-` });
		expect(res.status).toBe(416);
		expect(res.headers.get("Content-Range")).toBe(`bytes */${SIZE}`);
	});

	it("畸形 / 多区间 Range → 忽略，回整包 200", async () => {
		for (const range of [
			"bytes=abc",
			"bytes=5-1",
			"bytes=0-1,3-4",
			"items=0-1",
		]) {
			const res = await get({ Range: range });
			expect(res.status, range).toBe(200);
			expect(res.headers.get("Content-Range"), range).toBeNull();
			expect(res.headers.get("Content-Length"), range).toBe(String(SIZE));
			await res.arrayBuffer();
		}
	});

	it("If-Range 与 ETag 不匹配 → 回整包 200；匹配 → 206", async () => {
		const full = await get();
		const etag = full.headers.get("ETag") as string;
		await full.arrayBuffer();

		const stale = await get({
			Range: "bytes=0-9",
			"If-Range": '"stale-etag"',
		});
		expect(stale.status).toBe(200);
		await stale.arrayBuffer();

		const fresh = await get({ Range: "bytes=0-9", "If-Range": etag });
		expect(fresh.status).toBe(206);
		await fresh.arrayBuffer();
	});

	it("HEAD：只回头部不读文件体，Content-Length 为文件大小", async () => {
		const router = await routerP();
		const res = await router.request(fileUrl(), { method: "HEAD" });
		expect(res.status).toBe(200);
		expect(res.headers.get("Content-Length")).toBe(String(SIZE));
		expect(res.headers.get("Accept-Ranges")).toBe("bytes");
		expect(await res.text()).toBe("");
	});

	it("路径穿越 / 非白名单桶 / 文件不存在 → 一律 404", async () => {
		const router = await routerP();
		const traversal = await router.request(
			`/uploads/file/${bucket}/${testScope}/media/%2E%2E/%2E%2E/%2E%2E/range-sample.bin`,
		);
		expect(traversal.status).toBe(404);
		const badBucket = await router.request(
			`/uploads/file/not-a-bucket/${testScope}/media/range-sample.bin`,
		);
		expect(badBucket.status).toBe(404);
		const missing = await router.request(
			`/uploads/file/${bucket}/${testScope}/media/nope.bin`,
		);
		expect(missing.status).toBe(404);
	});

	it("非 local driver → 404（S3 环境不走本地回读）", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "s3");
		try {
			const res = await get();
			expect(res.status).toBe(404);
		} finally {
			vi.stubEnv("UPLOAD_DRIVER", "local");
		}
	});
});

describe("uploads local driver 直传 PUT（PERF-MEDIA-01 流式落盘）", () => {
	const putPath = `${testScope}/media/upload-stream.bin`;

	it("流式请求体逐字节落盘，响应 fileUrl 指向同路径", async () => {
		const chunk = Buffer.alloc(100 * 1024);
		for (let i = 0; i < chunk.length; i++) {
			chunk[i] = (i * 7) % 256;
		}
		const chunks = [chunk, chunk, chunk];
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				for (const c of chunks) {
					controller.enqueue(c);
				}
				controller.close();
			},
		});
		const router = await routerP();
		const putToken = signUploadToken(bucket, putPath, "user-1");
		const res = await router.request(
			`/uploads/file/${bucket}/${putPath}?t=${putToken}`,
			{
				method: "PUT",
				headers: { "Content-Type": "application/octet-stream" },
				body: body as ReadableStream,
				duplex: "half",
			} as RequestInit,
		);
		expect(res.status).toBe(200);
		const payload = (await res.json()) as { fileUrl?: string };
		expect(payload.fileUrl).toBe(`/api/uploads/file/${bucket}/${putPath}`);
		const written = readFileSync(path.join(uploadRoot, bucket, putPath));
		expect(written.equals(Buffer.concat(chunks))).toBe(true);
	});

	it("超过 MAX_FILE_SIZE → 413，不落最终文件也不残留临时文件（流式超限即中止）", async () => {
		// MAX_FILE_SIZE 在模块加载时读取：重置模块缓存，以 256KB 上限重新加载路由
		vi.resetModules();
		vi.stubEnv("UPLOAD_DRIVER", "local");
		vi.stubEnv("MAX_FILE_SIZE", String(256 * 1024));
		const { uploadsRouter } = await import("../uploads");
		try {
			// 惰性生成 2MB 请求体：不预先生成整块内存
			const CHUNK = 64 * 1024;
			let sent = 0;
			const body = new ReadableStream<Uint8Array>({
				pull(controller) {
					if (sent >= 2 * 1024 * 1024) {
						controller.close();
						return;
					}
					controller.enqueue(new Uint8Array(CHUNK));
					sent += CHUNK;
				},
			});
			const overPath = `${testScope}/media/upload-too-large.bin`;
			const res = await uploadsRouter.request(
				`/uploads/file/${bucket}/${overPath}?t=${signUploadToken(bucket, overPath, "user-1")}`,
				{
					method: "PUT",
					headers: { "Content-Type": "application/octet-stream" },
					body: body as ReadableStream,
					duplex: "half",
				} as RequestInit,
			);
			expect(res.status).toBe(413);
			const dir = path.join(uploadRoot, bucket, testScope, "media");
			expect(existsSync(path.join(dir, "upload-too-large.bin"))).toBe(
				false,
			);
			const leftovers = readdirSync(dir).filter(
				(name) =>
					!/^(range-sample\.bin|upload-stream\.bin)$/.test(name),
			);
			expect(leftovers).toEqual([]);
		} finally {
			vi.unstubAllEnvs();
			vi.stubEnv("UPLOAD_DRIVER", "local");
			vi.stubEnv("BETTER_AUTH_SECRET", "test-upload-token-secret");
		}
	});
});

describe("uploads local driver 直传 PUT（COM-3 令牌绑定 key）", () => {
	const tokenScope = `${testScope}/media`;

	const putWithToken = async (
		key: string,
		token: string | null | undefined,
	): Promise<Response> => {
		const router = await routerP();
		const query = token ? `?t=${token}` : "";
		return router.request(`/uploads/file/${bucket}/${key}${query}`, {
			method: "PUT",
			headers: { "Content-Type": "application/octet-stream" },
			body: new ReadableStream<Uint8Array>({
				start(controller) {
					controller.enqueue(new Uint8Array([1, 2, 3]));
					controller.close();
				},
			}) as ReadableStream,
			duplex: "half",
		} as RequestInit);
	};

	it("无令牌 → 403，且不落盘", async () => {
		const key = `${tokenScope}/no-token.bin`;
		const res = await putWithToken(key, undefined);
		expect(res.status).toBe(403);
		expect(existsSync(path.join(uploadRoot, bucket, key))).toBe(false);
	});

	it("为另一个 key 签发的令牌 → 403，且不落盘", async () => {
		const key = `${tokenScope}/wrong-token.bin`;
		const foreignToken = signUploadToken(
			bucket,
			`${tokenScope}/other.bin`,
			"user-1",
		);
		const res = await putWithToken(key, foreignToken);
		expect(res.status).toBe(403);
		expect(existsSync(path.join(uploadRoot, bucket, key))).toBe(false);
	});

	it("令牌绑定 bucket：为其他桶签发的令牌 → 403", async () => {
		const key = `${tokenScope}/wrong-bucket.bin`;
		// 同一个用户签发，让「桶不匹配」成为被拒的唯一原因
		const foreignToken = signUploadToken("not-a-bucket", key, "user-1");
		const res = await putWithToken(key, foreignToken);
		expect(res.status).toBe(403);
		expect(existsSync(path.join(uploadRoot, bucket, key))).toBe(false);
	});

	// 会话用户与令牌里的用户都取具体值且互不相同：路由若把用户写死成 user-1，
	// 这条会以 200 暴露出来
	it("令牌绑定用户：为其他用户签发的令牌 → 403，且不落盘", async () => {
		authState.userId = "user-2";
		try {
			const key = `${tokenScope}/other-user.bin`;
			const foreignToken = signUploadToken(bucket, key, "user-1");
			const res = await putWithToken(key, foreignToken);
			expect(res.status).toBe(403);
			expect(existsSync(path.join(uploadRoot, bucket, key))).toBe(false);
		} finally {
			authState.userId = "user-1";
		}
	});

	it("令牌会过期：有效期 10 分钟，超时签发的令牌 → 403，且不落盘", async () => {
		const key = `${tokenScope}/expired.bin`;
		const expiredToken = signUploadToken(
			bucket,
			key,
			"user-1",
			Date.now() - 11 * 60 * 1000,
		);
		const res = await putWithToken(key, expiredToken);
		expect(res.status).toBe(403);
		expect(existsSync(path.join(uploadRoot, bucket, key))).toBe(false);
	});

	// 分配链不跑敏感词黑名单（黑名单只针对历史上的客户端自报路径）：id 恰好含
	// "key" 的用户必须能走完 申请 → PUT → 公开回读 全链路，而不是分配成功后
	// PUT 400 / 回读 404
	it("id 含黑名单子串（user-key-1）：分配 → 带令牌 PUT 200 → 公开回读 200 字节一致", async () => {
		authState.userId = "user-key-1";
		try {
			const router = await routerP();
			const alloc = await router.request(
				"/uploads/signed-upload-url?purpose=avatar&contentType=image%2Fpng",
				{ method: "POST" },
			);
			expect(alloc.status, "含敏感词子串的 id 应能分配").toBe(200);
			const allocation = (await alloc.json()) as {
				signedUrl: string;
				publicUrl: string;
				path: string;
			};
			// avatar key 以 userId 为前缀，恰好含黑名单子串 "key"；落点在桶根
			//（avatar 模板无目录），afterAll 按登记清理
			expect(allocation.path.startsWith("user-key-1-")).toBe(true);
			allocatedKeys.push(allocation.path);

			const bytes = Buffer.from("sensitive-id-object-bytes");
			// 本文件裸挂 uploadsRouter（basePath /uploads）：分配地址带 /api 前缀，
			// 请求前剥掉（完整应用里由 API 入口补挂 /api）
			const putPath = allocation.signedUrl.replace(/^\/api/, "");
			const put = await router.request(putPath, {
				method: "PUT",
				headers: { "Content-Type": "image/png" },
				body: new ReadableStream<Uint8Array>({
					start(controller) {
						controller.enqueue(new Uint8Array(bytes));
						controller.close();
					},
				}) as ReadableStream,
				duplex: "half",
			} as RequestInit);
			expect(put.status, "PUT 到分配地址应 200").toBe(200);
			expect(
				readFileSync(
					path.join(uploadRoot, bucket, allocation.path),
				).equals(bytes),
			).toBe(true);

			const readback = await router.request(
				allocation.publicUrl.replace(/^\/api/, ""),
			);
			expect(readback.status, "公开回读应 200").toBe(200);
			expect(
				Buffer.from(await readback.arrayBuffer()).equals(bytes),
			).toBe(true);
		} finally {
			authState.userId = "user-1";
		}
	});
});

describe("审查跟进：空文件 / 临时文件 / 空请求体", () => {
	const emptyPath = `${testScope}/media/empty.bin`;

	beforeAll(() => {
		writeFileSync(
			path.join(scopeDir, "media", "empty.bin"),
			Buffer.alloc(0),
		);
		writeFileSync(
			path.join(
				scopeDir,
				"media",
				"uploading.mp4.4242.1700000000000.part",
			),
			Buffer.from("partial upload in progress"),
		);
	});

	it("零字节文件：无 Range → 200 Content-Length 0；任意 Range → 416", async () => {
		const router = await routerP();
		const url = `/uploads/file/${bucket}/${emptyPath}`;
		const full = await router.request(url);
		expect(full.status).toBe(200);
		expect(full.headers.get("Content-Length")).toBe("0");
		expect((await full.arrayBuffer()).byteLength).toBe(0);
		for (const range of ["bytes=-5", "bytes=0-", "bytes=0-0"]) {
			const res = await router.request(url, {
				headers: { Range: range },
			});
			expect(res.status, range).toBe(416);
			expect(res.headers.get("Content-Range"), range).toBe("bytes */0");
		}
	});

	it("上传中的临时文件（*.part）不可被公开回读", async () => {
		const router = await routerP();
		const res = await router.request(
			`/uploads/file/${bucket}/${testScope}/media/uploading.mp4.4242.1700000000000.part`,
		);
		expect(res.status).toBe(404);
	});

	it("PUT 无请求体 → 400，文案区别于路径非法", async () => {
		const router = await routerP();
		const emptyBodyPath = `${testScope}/media/empty-body.bin`;
		const res = await router.request(
			`/uploads/file/${bucket}/${emptyBodyPath}?t=${signUploadToken(bucket, emptyBodyPath, "user-1")}`,
			{
				method: "PUT",
				headers: { "Content-Type": "application/octet-stream" },
			},
		);
		expect(res.status).toBe(400);
		// 裸子路由没有全局 errorHandler，HTTPException 以文本落盘；完整应用里是 JSON
		expect(await res.text()).toMatch(/request body|请求体/);
	});
});

describe("审查跟进：MAX_FILE_SIZE 解析", () => {
	it("非法 / 空 / 非正数回退默认 500MB，合法数字原样生效", async () => {
		const { parseMaxUploadFileSize, DEFAULT_MAX_UPLOAD_FILE_SIZE } =
			await import("../uploads");
		expect(parseMaxUploadFileSize("abc")).toBe(
			DEFAULT_MAX_UPLOAD_FILE_SIZE,
		);
		expect(parseMaxUploadFileSize("")).toBe(DEFAULT_MAX_UPLOAD_FILE_SIZE);
		expect(parseMaxUploadFileSize("-1")).toBe(DEFAULT_MAX_UPLOAD_FILE_SIZE);
		expect(parseMaxUploadFileSize(undefined)).toBe(
			DEFAULT_MAX_UPLOAD_FILE_SIZE,
		);
		expect(parseMaxUploadFileSize("2048")).toBe(2048);
		expect(DEFAULT_MAX_UPLOAD_FILE_SIZE).toBe(500 * 1024 * 1024);
	});
});
