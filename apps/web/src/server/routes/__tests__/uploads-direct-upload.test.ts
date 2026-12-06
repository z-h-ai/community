import { randomUUID } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import path from "node:path";
import { config } from "@community/config";
import { afterAll, describe, expect, it, vi } from "vitest";

/**
 * COM-3：direct-upload 改为按用途分配服务端 key。
 *
 * 此前 form 接受 bucket/path（客户端自报 key）：知道已有对象的公开地址即可原
 * 地覆盖别人文件。本文件锁定：合法用途 → 200 且字节落在服务端分配的 key 下；
 * form 里携带 path/bucket → 400，且该 key 上既有对象的字节原样保留（覆盖攻击
 * 失效）；既有校验（缺文件/空文件/超限/非法 contentType）依旧 400。
 *
 * 走真实 local driver（fs 落盘到 .data/uploads/<bucket>/，gitignore 内），只
 * mock db（路由模块导入链）与 authMiddleware。分配的 key 不在 __tests__ 目录
 * 下，逐个登记并在 afterAll 清理。
 */

// UPLOAD_DRIVER / MAX_FILE_SIZE 在路由模块加载时读取：测前 stub（统一用小上限，
// 便于覆盖超限用例）。process.env 赋 undefined 会落成字符串 "undefined"，所以
// 统一走 stubEnv，测后 unstubAllEnvs 恢复（stub 前不存在的 key 会被真正删掉）
vi.stubEnv("UPLOAD_DRIVER", "local");
vi.stubEnv("MAX_FILE_SIZE", "2048");

vi.mock("@community/lib-server/database/prisma", () => ({ db: {} }));

// S3 分支用例要断言 uploadFileToS3 的入参：storage 客户端整体 mock（local 分支
// 不经过它，不影响既有用例）
const storageMock = vi.hoisted(() => ({
	getSignedUploadUrl: vi.fn(
		async (path: string) => `https://s3.example.com/signed/${path}`,
	),
	uploadFileToS3: vi.fn(async () => undefined),
	deleteFileFromS3: vi.fn(async () => undefined),
}));

vi.mock("@community/lib-server/storage", () => storageMock);

vi.mock("../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", { id: "user-1" });
		await next();
	},
}));

const bucket = config.storage.bucketNames.public;
const testScope = `__tests__/${randomUUID()}`;
const uploadRoot = path.join(process.cwd(), ".data", "uploads");
const scopeDir = path.join(uploadRoot, bucket, testScope);

// 服务端分配的 key（public/... 等）逐个登记，afterAll 精确清理
const allocatedKeys: string[] = [];

afterAll(() => {
	for (const key of allocatedKeys) {
		try {
			unlinkSync(path.join(uploadRoot, bucket, key));
		} catch {
			// 清理尽力而为
		}
	}
	rmSync(scopeDir, { recursive: true, force: true });
	vi.unstubAllEnvs();
});

const routerP = async () => {
	const { uploadsRouter } = await import("../uploads");
	return uploadsRouter;
};

const buildForm = (options: {
	file?: File | null;
	/** null 表示不带 purpose（旧版攻击请求形态），缺省为 "image" */
	purpose?: string | null;
	contentType?: string;
	filename?: string;
	eventId?: string;
	path?: string;
	bucket?: string;
}) => {
	const form = new FormData();
	if (options.file !== null) {
		form.append(
			"file",
			options.file ?? new File([Buffer.from("png-bytes")], "a.png"),
		);
	}
	const purpose =
		options.purpose === null ? null : (options.purpose ?? "image");
	if (purpose !== null) {
		form.append("purpose", purpose);
	}
	if (options.contentType !== undefined) {
		form.append("contentType", options.contentType);
	}
	if (options.filename !== undefined) {
		form.append("filename", options.filename);
	}
	if (options.eventId !== undefined) {
		form.append("eventId", options.eventId);
	}
	if (options.path !== undefined) {
		form.append("path", options.path);
	}
	if (options.bucket !== undefined) {
		form.append("bucket", options.bucket);
	}
	return form;
};

const postForm = async (form: FormData) => {
	const router = await routerP();
	return router.request("/uploads/direct-upload", {
		method: "POST",
		body: form,
	});
};

describe("uploads direct-upload（COM-3 服务端分配 key）", () => {
	it("合法用途 → 200：字节写在分配的 key 下，path 落在用途目录", async () => {
		const content = Buffer.from("image-bytes-for-allocation");
		const response = await postForm(
			buildForm({
				file: new File([content], "shot.png", { type: "image/png" }),
				purpose: "image",
				contentType: "image/png",
			}),
		);
		expect(response.status).toBe(200);
		const body = (await response.json()) as {
			fileUrl: string;
			publicUrl: string;
			path: string;
		};

		expect(body.path).toMatch(
			/^public\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/,
		);
		expect(body.fileUrl).toBe(`/api/uploads/file/${bucket}/${body.path}`);
		expect(body.publicUrl).toBe(body.fileUrl);

		allocatedKeys.push(body.path);
		const written = readFileSync(path.join(uploadRoot, bucket, body.path));
		expect(written.equals(content)).toBe(true);
	});

	it("活动用途（submission-attachment）→ path 落在 events/<eventId>/submissions/", async () => {
		const response = await postForm(
			buildForm({
				purpose: "submission-attachment",
				contentType: "application/pdf",
				eventId: "evt-1",
			}),
		);
		expect(response.status).toBe(200);
		const body = (await response.json()) as { path: string };
		expect(body.path).toMatch(
			/^events\/evt-1\/submissions\/[0-9a-f-]{36}\.pdf$/,
		);

		allocatedKeys.push(body.path);
		expect(existsSync(path.join(uploadRoot, bucket, body.path))).toBe(true);
	});

	it("form 携带 path → 400，且该 key 上既有对象字节原样保留（覆盖攻击失效）", async () => {
		mkdirSync(scopeDir, { recursive: true });
		const victimKey = `${testScope}/victim.png`;
		const victimPath = path.join(uploadRoot, bucket, victimKey);
		const victimBytes = Buffer.from("victim-original-bytes");
		writeFileSync(victimPath, victimBytes);

		// 两条攻击请求都必须对修复前 schema（file+bucket+path 必填、未知字段被
		// 忽略）合法：缺 bucket 会被旧代码以「缺参」拒收，验不出重新接受自报
		// path 的回归。第一条是纯旧版形态（无 purpose），第二条同时带 purpose，
		// 兼容「要求 purpose 但仍听 path」的中间回归形态
		const legacyAttack = await postForm(
			buildForm({
				purpose: null,
				contentType: "image/png",
				path: victimKey,
				bucket: bucket,
			}),
		);
		expect(legacyAttack.status, "纯旧版形态攻击应 400").toBe(400);

		const hybridAttack = await postForm(
			buildForm({
				purpose: "image",
				contentType: "image/png",
				path: victimKey,
				bucket: bucket,
			}),
		);
		expect(hybridAttack.status, "带 purpose 的攻击应 400").toBe(400);

		// 攻击请求不能在 victim key 上留下任何新对象/改动
		expect(readFileSync(victimPath).equals(victimBytes)).toBe(true);
	});

	// 同样要对修复前 schema 合法（bucket + path 齐全），否则旧代码会以「缺 path」拒收
	it("form 携带 bucket → 400（桶固定 public，自报桶名不再有意义）", async () => {
		const response = await postForm(
			buildForm({
				purpose: "image",
				contentType: "image/png",
				bucket,
				path: "legacy/other-bucket.png",
			}),
		);
		expect(response.status).toBe(400);
	});

	it("活动用途缺 eventId → 400", async () => {
		const response = await postForm(
			buildForm({ purpose: "submission-attachment" }),
		);
		expect(response.status).toBe(400);
	});

	it("缺少 file → 400", async () => {
		const response = await postForm(buildForm({ file: null }));
		expect(response.status).toBe(400);
	});

	it("空文件（size=0）→ 400", async () => {
		const response = await postForm(
			buildForm({
				file: new File([Buffer.from("")], "a.png"),
				purpose: "image",
				contentType: "image/png",
			}),
		);
		expect(response.status).toBe(400);
	});

	it("超过 MAX_FILE_SIZE → 400", async () => {
		const response = await postForm(
			buildForm({
				file: new File([Buffer.alloc(4096, 1)], "big.png"),
				purpose: "image",
				contentType: "image/png",
			}),
		);
		expect(response.status).toBe(400);
	});

	it("非法 contentType → 400（分配器拒绝白名单外类型）", async () => {
		const response = await postForm(
			buildForm({
				purpose: "image",
				contentType: "application/x-unknown-type",
			}),
		);
		expect(response.status).toBe(400);
	});

	it("S3 分支：uploadFileToS3 收到分配的 path/public 桶/请求 contentType，响应由分配 key 派生", async () => {
		vi.stubEnv("UPLOAD_DRIVER", "s3");
		vi.stubEnv("S3_ENDPOINT", "https://s3.example.com");
		vi.stubEnv("S3_ACCESS_KEY_ID", "test-access-key");
		vi.stubEnv("S3_SECRET_ACCESS_KEY", "test-secret-key");
		try {
			const content = Buffer.from("s3-branch-bytes");
			const response = await postForm(
				buildForm({
					file: new File([content], "deck.pdf", {
						type: "application/pdf",
					}),
					purpose: "submission-attachment",
					eventId: "evt-s3",
					contentType: "application/pdf",
				}),
			);
			expect(response.status).toBe(200);
			const body = (await response.json()) as {
				fileUrl: string;
				publicUrl: string;
				path: string;
			};

			// key 仍是服务端分配结果（用途目录 + uuid），客户端文件名不进入 key
			expect(body.path).toMatch(
				/^events\/evt-s3\/submissions\/[0-9a-f-]{36}\.pdf$/,
			);
			expect(body.path).not.toContain("deck");

			// S3 写入参数：分配的 path、public 桶、请求声明的 contentType
			expect(storageMock.uploadFileToS3).toHaveBeenCalledTimes(1);
			const [s3Path, s3Options] = storageMock.uploadFileToS3.mock
				.calls[0] as [
				string,
				{ bucket: string; body: Buffer; contentType?: string },
			];
			expect(s3Path).toBe(body.path);
			expect(s3Options.bucket).toBe(bucket);
			expect(s3Options.contentType).toBe("application/pdf");
			expect(s3Options.body.equals(content)).toBe(true);

			// 响应 URL 由分配的 key 派生
			expect(body.publicUrl).toContain(body.path);
			expect(body.fileUrl).toBe(body.publicUrl);
		} finally {
			vi.unstubAllEnvs();
			vi.stubEnv("UPLOAD_DRIVER", "local");
			vi.stubEnv("MAX_FILE_SIZE", "2048");
			storageMock.uploadFileToS3.mockClear();
			storageMock.getSignedUploadUrl.mockClear();
			storageMock.deleteFileFromS3.mockClear();
		}
	});
});
