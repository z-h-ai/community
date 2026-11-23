import { rm } from "node:fs/promises";
import path from "node:path";
import { deflateSync } from "node:zlib";
import {
	DeleteObjectsCommand,
	ListObjectsV2Command,
	S3Client,
} from "@aws-sdk/client-s3";
import { type Page, expect, test } from "@playwright/test";

/**
 * T-PUBLIC-E2E-S3-01 + T-SHELL-S3LIVE-01 · 上传消费侧端对端测试（双 driver 自适应）
 *
 * PUBLIC 域无上传入口（帖子/项目图借 ACCOUNT 组件），本域测消费侧闭环：
 * 上传产出的 publicUrl 在公开页的展示回读与 og:image 拼接。driver 判定复刻
 * src/server/storage/local-storage.ts 的 resolveUploadDriver 语义，两种形态
 * 的上传/回读分支：
 * - local（dev fallback）：signedUrl=publicUrl=同源相对路径
 *   /api/uploads/file/<bucket>/<path>，PUT 带站点会话写本地盘；
 * - s3：signedUrl 为对象存储 SigV4 绝对 URL（PUT 直打、不带站点会话），
 *   publicUrl 为公开桶根绝对 URL，匿名 GET 即回读。
 *
 * 造数自包含：beforeAll 登录（dev-auth mock）→ 上传确定性 PNG →
 * posts/projects 创建接口写入 publicUrl；afterAll 清理实体 + 按前缀清理
 * 存储对象（local 删 .data/uploads 文件，s3 走 DeleteObject，仅删本 spec
 * 前缀对象，禁桶级清理）。
 * 运行（复用外部实例，不起新 dev 进程，避免 .next/dev 锁争用）：
 *   E2E_BASE_URL=http://localhost:8985 pnpm exec playwright test \
 *     tests/s3-upload-public.e2e.spec.ts \
 *     --config=tests/playwright.standalone.config.ts --workers=1
 * driver 形态由实例进程 env 决定：UPLOAD_DRIVER=s3 + MinIO 跑 s3 分支，
 * UPLOAD_DRIVER=local（并回置 NEXT_PUBLIC_BUCKET_NAME 为本地 allowlist 桶）
 * 跑 local 分支。
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8999";

// driver 判定复刻 local-storage.ts 的 resolveUploadDriver 语义：UPLOAD_DRIVER
// 显式优先（=s3 时 env 缺失仍走 S3 分支的 503 守卫，不静默降级）；未设时按
// S3 env 齐缺自动判定
const S3_REQUIRED_ENV_KEYS = [
	"S3_ENDPOINT",
	"S3_ACCESS_KEY_ID",
	"S3_SECRET_ACCESS_KEY",
] as const;

type UploadDriver = "local" | "s3";

const resolveUploadDriver = (): UploadDriver => {
	const explicit = process.env.UPLOAD_DRIVER?.trim().toLowerCase();
	if (explicit === "local" || explicit === "s3") {
		return explicit;
	}
	for (const key of S3_REQUIRED_ENV_KEYS) {
		const value = process.env[key];
		if (!value || value.trim().length === 0) {
			return "local";
		}
	}
	return "s3";
};

const DRIVER = resolveUploadDriver();

// config.storage.bucketNames.public（packages/config 禁改红线，此处复述值）。
// s3 driver 下 allowlist 随 NEXT_PUBLIC_BUCKET_NAME 注入的测试桶派生，取同源
// 值；local driver 保持原硬编码（COS 桶）
const FALLBACK_BUCKET = "hackweek-public-1303088253";
const BUCKET =
	DRIVER === "s3"
		? process.env.NEXT_PUBLIC_BUCKET_NAME?.trim() || FALLBACK_BUCKET
		: FALLBACK_BUCKET;
const PREFIX = "v32s3-pub-";

// s3 driver 的公开桶根（path-style 形态须含桶路径），与 uploads 路由
// buildPublicUrl 的首选候选 config.storage.endpoints.public 同源
const S3_PUBLIC_BASE =
	DRIVER === "s3"
		? process.env.NEXT_PUBLIC_S3_ENDPOINT?.trim().replace(/\/+$/, "")
		: undefined;

const login = async (request: import("@playwright/test").APIRequestContext) => {
	const res = await request.post(`${BASE}/api/dev-auth/wechat-mock/login`, {
		data: { nickname: `${PREFIX}tester` },
	});
	if (!res.ok()) {
		throw new Error(`dev-auth 登录失败（仅 dev 可用）: ${res.status()}`);
	}
	return res;
};

// 确定性 PNG 生成（无依赖：node 内置 zlib 手写 IHDR/IDAT/IEND，固定 RGB 纯色块）
const makePng = (r: number, g: number, b: number, size = 96): Buffer => {
	const crcTable = (() => {
		const t = new Uint32Array(256);
		for (let n = 0; n < 256; n++) {
			let c = n;
			for (let k = 0; k < 8; k++)
				c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
			t[n] = c >>> 0;
		}
		return t;
	})();
	const crc32 = (buf: Buffer) => {
		let c = 0xffffffff;
		for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
		return (c ^ 0xffffffff) >>> 0;
	};
	const chunk = (type: string, data: Buffer) => {
		const len = Buffer.alloc(4);
		len.writeUInt32BE(data.length);
		const body = Buffer.concat([Buffer.from(type), data]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(body));
		return Buffer.concat([len, body, crc]);
	};
	const ihdr = Buffer.alloc(13);
	ihdr.writeUInt32BE(size, 0);
	ihdr.writeUInt32BE(size, 4);
	ihdr[8] = 8; // bit depth
	ihdr[9] = 2; // color type RGB
	const row = Buffer.concat([
		Buffer.from([0]),
		Buffer.alloc(size * 3).fill(Buffer.from([r, g, b])),
	]);
	const idat = deflateSync(
		Buffer.concat(Array.from({ length: size }, () => row)),
	);
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk("IHDR", ihdr),
		chunk("IDAT", idat),
		chunk("IEND", Buffer.alloc(0)),
	]);
};

// 断言页面中 src 含前缀的 <img> 全部完成解码（naturalWidth>0 = 图片 GET 200；
// s3 形态经 next/image 优化器时 currentSrc 为 /_next/image?url=<编码后的
// 绝对 URL>，文件名不含转义字符，前缀过滤同样命中）
const assertPrefixedImagesLoaded = async (page: Page, expectCount = 1) => {
	await page.waitForLoadState("networkidle");
	const imgs = await page.evaluate((prefix) => {
		return Array.from(document.querySelectorAll("img"))
			.filter((im) => (im.currentSrc || im.src || "").includes(prefix))
			.map((im) => ({
				src: im.currentSrc || im.src,
				nw: im.naturalWidth,
			}));
	}, PREFIX);
	expect(imgs.length).toBeGreaterThanOrEqual(expectCount);
	for (const img of imgs) {
		expect(img.nw, `图片应加载成功: ${img.src}`).toBeGreaterThan(0);
	}
};

test.describe("上传消费侧闭环（local/s3 双 driver 自适应）", () => {
	let postId = "";
	let projectShortId = "";
	let projectNumericId = "";
	let projectInternalId = "";
	let cookieHeader = "";

	test.beforeAll(async ({ playwright }) => {
		const request = await playwright.request.newContext();
		const loginRes = await login(request);
		cookieHeader = loginRes
			.headersArray()
			.filter((h) => h.name.toLowerCase() === "set-cookie")
			.map((h) => h.value.split(";")[0])
			.join("; ");

		// 上传 2 张确定性 PNG（signed-upload-url → 按 driver 分支直传）
		const upload = async (filePath: string, body: Buffer) => {
			const signed = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: {
						bucket: BUCKET,
						path: filePath,
						contentType: "image/png",
					},
					headers: { cookie: cookieHeader },
				},
			);
			expect(
				signed.ok(),
				`signed-upload-url 应成功: ${filePath}`,
			).toBeTruthy();
			const { signedUrl, publicUrl } = (await signed.json()) as {
				signedUrl: string;
				publicUrl: string;
			};

			if (DRIVER === "s3") {
				// 真实 S3 形态：signedUrl 为对象存储绝对 URL（SigV4 查询参数），
				// publicUrl 为公开桶根 + 对象 key 的绝对 URL（buildPublicUrl 首选
				// 候选 NEXT_PUBLIC_S3_ENDPOINT）
				expect(
					S3_PUBLIC_BASE,
					"s3 driver 需要 NEXT_PUBLIC_S3_ENDPOINT 注入公开桶根",
				).toBeTruthy();
				expect(
					signedUrl.startsWith(`${S3_PUBLIC_BASE}/${filePath}`),
					`signedUrl 应为桶内对象的 MinIO 绝对 URL: ${signedUrl}`,
				).toBe(true);
				expect(
					new URL(signedUrl).searchParams.has("X-Amz-Signature"),
					"signedUrl 应带 SigV4 签名参数",
				).toBe(true);
				expect(publicUrl).toBe(`${S3_PUBLIC_BASE}/${filePath}`);
				// PUT 直打对象存储（签名 URL 自带鉴权，不带站点 cookie）
				const put = await request.put(signedUrl, {
					headers: { "content-type": "image/png" },
					data: body,
				});
				expect(
					put.ok(),
					`PUT 直传对象存储应成功: ${put.status()} ${signedUrl}`,
				).toBeTruthy();
				// 游客态匿名 GET：200 + content-type + 字节一致
				const readback = await request.get(publicUrl);
				expect(
					readback.ok(),
					`publicUrl 匿名回读应 200: ${readback.status()} ${publicUrl}`,
				).toBeTruthy();
				expect(readback.headers()["content-type"]).toContain(
					"image/png",
				);
				expect(
					(await readback.body()).equals(body),
					"匿名回读字节应与上传一致",
				).toBe(true);
				return publicUrl;
			}

			// local driver mock 形态：signedUrl=publicUrl=同源相对路径
			expect(signedUrl).toBe(publicUrl);
			expect(signedUrl.startsWith(`/api/uploads/file/${BUCKET}/`)).toBe(
				true,
			);
			const put = await request.put(`${BASE}${signedUrl}`, {
				headers: { cookie: cookieHeader, "content-type": "image/png" },
				data: body,
			});
			expect(put.ok(), `PUT 直传应成功: ${signedUrl}`).toBeTruthy();
			// 游客态同源 GET 200 回读
			const readback = await request.get(`${BASE}${publicUrl}`);
			expect(readback.ok(), "publicUrl 游客态回读应 200").toBeTruthy();
			return publicUrl;
		};

		const postUrl = await upload(
			`${PREFIX}post-a.png`,
			makePng(200, 80, 60),
		);
		const projUrl = await upload(
			`${PREFIX}proj-b.png`,
			makePng(60, 120, 200),
		);

		// 帖子创建接口写入 images[]
		const postRes = await request.post(`${BASE}/api/posts`, {
			headers: { cookie: cookieHeader },
			data: {
				title: `${PREFIX}帖子A-上传URL回读`,
				content: `${PREFIX}帖子正文：验证上传 publicUrl（${DRIVER} driver）在公开页回读展示与 og:image 拼接。`,
				images: [postUrl],
				channel: "SHOWCASE",
			},
		});
		expect(postRes.ok(), "帖子创建应成功").toBeTruthy();
		postId = ((await postRes.json()) as { id: string }).id;

		// 项目创建接口写入 screenshots[]
		const projRes = await request.post(`${BASE}/api/projects`, {
			headers: { cookie: cookieHeader },
			data: {
				title: `${PREFIX}项目B-上传截图回读`,
				subtitle: `${PREFIX}验证上传 publicUrl（${DRIVER} driver）在项目详情回读展示`,
				description: `${PREFIX}项目B描述`,
				stage: "DEVELOPMENT",
				screenshots: [projUrl],
			},
		});
		expect(projRes.ok(), "项目创建应成功").toBeTruthy();
		const project = (
			(await projRes.json()) as {
				project: { id: string; shortId: string };
			}
		).project;
		projectInternalId = project.id;
		projectShortId = project.shortId;
		// 数字主键形态的项目详情路由用 id，shortId 供双标识校验
		projectNumericId = project.id;

		await request.dispose();
	});

	test.afterAll(async ({ playwright }) => {
		// 清理：DELETE 实体 + 按 driver 清理存储对象
		const request = await playwright.request.newContext();
		try {
			await login(request);
			if (postId) {
				await request.delete(`${BASE}/api/posts/${postId}`, {
					headers: { cookie: cookieHeader },
				});
			}
			if (projectInternalId) {
				await request.delete(
					`${BASE}/api/projects/${projectInternalId}`,
					{
						headers: { cookie: cookieHeader },
					},
				);
			}
		} finally {
			await request.dispose();
		}

		if (DRIVER === "s3") {
			// s3 driver：List 本 spec 前缀 → 批量 DeleteObject（仅前缀内对象，
			// 禁桶级清理）；客户端配置与 storage 侧同源（env 注入）
			const endpoint = process.env.S3_ENDPOINT;
			const accessKeyId = process.env.S3_ACCESS_KEY_ID;
			const secretAccessKey = process.env.S3_SECRET_ACCESS_KEY;
			if (!endpoint || !accessKeyId || !secretAccessKey) {
				throw new Error(
					"s3 driver 清理需要 S3_ENDPOINT/S3_ACCESS_KEY_ID/S3_SECRET_ACCESS_KEY",
				);
			}
			const s3 = new S3Client({
				region: process.env.S3_REGION?.trim() || "auto",
				endpoint,
				credentials: { accessKeyId, secretAccessKey },
				forcePathStyle:
					(process.env.S3_FORCE_PATH_STYLE ?? "true")
						.trim()
						.toLowerCase() !== "false",
			});
			const listed = await s3.send(
				new ListObjectsV2Command({ Bucket: BUCKET, Prefix: PREFIX }),
			);
			const keys = (listed.Contents ?? [])
				.map((obj) => obj.Key)
				.filter((key): key is string => Boolean(key));
			if (keys.length > 0) {
				await s3.send(
					new DeleteObjectsCommand({
						Bucket: BUCKET,
						Delete: { Objects: keys.map((Key) => ({ Key })) },
					}),
				);
			}
			return;
		}

		// local driver：只删本 spec 的 v32s3-pub- 前缀文件，不动 bucket 下他人文件
		const bucketDir = path.join(process.cwd(), ".data", "uploads", BUCKET);
		const { readdir } = await import("node:fs/promises");
		const names = await readdir(bucketDir).catch(() => []);
		for (const name of names.filter((n) => n.startsWith(PREFIX))) {
			await rm(path.join(bucketDir, name), { force: true });
		}
	});

	test("场景1：帖子图片回读展示（详情页 images + 列表页缩略图，游客态+登录态）", async ({
		browser,
	}) => {
		for (const view of ["guest", "login"]) {
			const ctx =
				view === "login"
					? await browser.newContext({
							baseURL: BASE,
							extraHTTPHeaders: { cookie: cookieHeader },
						})
					: await browser.newContext({ baseURL: BASE });

			// 详情页 images <img> naturalWidth>0（s3 为优化器拉 MinIO，local 为同源 GET）
			const detail = await ctx.newPage();
			const detailRes = await detail.goto(`/posts/${postId}`, {
				waitUntil: "networkidle",
			});
			expect(detailRes?.status(), "帖子详情页应 200").toBe(200);
			await assertPrefixedImagesLoaded(detail);
			await detail.close();

			// 列表页缩略图同验
			const list = await ctx.newPage();
			const listRes = await list.goto("/posts", {
				waitUntil: "networkidle",
			});
			expect(listRes?.status(), "帖子列表页应 200").toBe(200);
			await assertPrefixedImagesLoaded(list);
			await list.close();

			await ctx.close();
		}
	});

	test("场景2：项目截图回读展示（详情页 screenshots，游客态+登录态；shortId 双标识）", async ({
		browser,
	}) => {
		for (const view of ["guest", "login"]) {
			const ctx =
				view === "login"
					? await browser.newContext({
							baseURL: BASE,
							extraHTTPHeaders: { cookie: cookieHeader },
						})
					: await browser.newContext({ baseURL: BASE });
			// 编辑表单不在此域（ACCOUNT 域 /projects/create），本域仅验详情展示
			for (const projectId of [projectNumericId, projectShortId]) {
				const page = await ctx.newPage();
				const res = await page.goto(`/projects/${projectId}`, {
					waitUntil: "networkidle",
				});
				expect(res?.status(), `项目详情页应 200: ${projectId}`).toBe(
					200,
				);
				await assertPrefixedImagesLoaded(page);
				await page.close();
			}
			await ctx.close();
		}
	});

	test("场景3：og:image 经 metadataBase 拼成绝对 URL（posts/projects/events 详情，游客态+登录态）", async ({
		playwright,
	}) => {
		const request = await playwright.request.newContext();
		try {
			await login(request);
			// needle 仅取文件名前缀：local 相对路径与 s3 绝对 URL 均包含
			const pages: Array<[string, string, string]> = [
				[`/posts/${postId}`, `${PREFIX}post-a.png`, "帖子详情"],
				[
					`/projects/${projectShortId}`,
					`${PREFIX}proj-b.png`,
					"项目详情",
				],
				// 旧数据形态：站内静态相对路径同样应拼成绝对 URL（非存储绝对 URL 旧数据）
				["/events/demo-ev-lab", "images/events/", "活动详情"],
			];
			for (const [route, needle, name] of pages) {
				for (const view of ["guest", "login"]) {
					const res = await request.get(`${BASE}${route}`, {
						headers:
							view === "login" ? { cookie: cookieHeader } : {},
					});
					expect(res.status(), `${name} HTML 应 200`).toBe(200);
					const html = await res.text();
					// HTML head：og:image / twitter:image 必为绝对 URL 且指向目标图
					const ogImages = Array.from(
						html.matchAll(
							/<meta property="og:image" content="([^"]*)"/g,
						),
					).map((m) => m[1]);
					expect(
						ogImages.length,
						`${name} og:image 应存在`,
					).toBeGreaterThan(0);
					for (const u of ogImages) {
						expect(
							u.startsWith("http"),
							`${name} og:image 应为绝对 URL: ${u}`,
						).toBe(true);
					}
					expect(
						ogImages.some((u) => u.includes(needle)),
						`${name} og:image 应指向目标图: ${JSON.stringify(ogImages)}`,
					).toBe(true);
					const twImages = Array.from(
						html.matchAll(
							/<meta name="twitter:image" content="([^"]*)"/g,
						),
					).map((m) => m[1]);
					for (const u of twImages) {
						expect(
							u.startsWith("http"),
							`${name} twitter:image 应为绝对 URL: ${u}`,
						).toBe(true);
					}
				}
			}
		} finally {
			await request.dispose();
		}
	});
});
