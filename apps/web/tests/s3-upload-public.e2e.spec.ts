import { rm } from "node:fs/promises";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { DeleteObjectsCommand, S3Client } from "@aws-sdk/client-s3";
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
 * 造数自包含：beforeAll 登录（dev-auth mock）→ 按用途申请上传位置（key 由
 * 服务端分配）并上传确定性 PNG → posts/projects 创建接口写入 publicUrl；
 * afterAll 清理实体 + 按上传记录的对象 key 精确清理存储对象（local 删
 * .data/uploads 文件，s3 走 DeleteObject，只删自己分配到的 key，禁桶级清理）。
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

// config.storage.bucketNames.public：对象 key 由服务端分配后，桶不再由请求决定，
// 两种 driver 都取实例的配置。测试进程读不到实例的 env，用 E2E_UPLOAD_BUCKET 对齐
// （与 showcase-fixture 同一约定），其次 NEXT_PUBLIC_BUCKET_NAME，最后是默认桶名
const FALLBACK_BUCKET = "hackweek-public-1303088253";
const BUCKET =
	process.env.E2E_UPLOAD_BUCKET?.trim() ||
	process.env.NEXT_PUBLIC_BUCKET_NAME?.trim() ||
	FALLBACK_BUCKET;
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

// 断言页面中 src 含指定对象 key 的 <img> 全部完成解码（naturalWidth>0 = 图片
// GET 200）。key 由服务端分配（uuid + 扩展名），按文件名部分匹配：local 形态是
// 同源相对路径；s3 形态经 next/image 优化器时 currentSrc 为
// /_next/image?url=<编码后的绝对 URL>，uuid 与扩展名不含转义字符，同样命中
const assertUploadedImagesLoaded = async (
	page: Page,
	objectPath: string,
	expectCount = 1,
) => {
	await page.waitForLoadState("networkidle");
	const fileName = objectPath.split("/").pop() ?? objectPath;
	const imgs = await page.evaluate((needle) => {
		return Array.from(document.querySelectorAll("img"))
			.filter((im) => (im.currentSrc || im.src || "").includes(needle))
			.map((im) => ({
				src: im.currentSrc || im.src,
				nw: im.naturalWidth,
			}));
	}, fileName);
	expect(
		imgs.length,
		`页面应至少展示 ${expectCount} 张 ${fileName}`,
	).toBeGreaterThanOrEqual(expectCount);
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
	let postUrl = "";
	let projUrl = "";
	// 服务端分配的对象 key（purpose image → public/ 目录），用于 og:image
	// needle 断言与 afterAll 精确清理（不再自报带前缀的 path）
	let postPath = "";
	let projPath = "";
	const allocatedKeys: string[] = [];

	test.beforeAll(async ({ playwright }) => {
		const request = await playwright.request.newContext();
		const loginRes = await login(request);
		cookieHeader = loginRes
			.headersArray()
			.filter((h) => h.name.toLowerCase() === "set-cookie")
			.map((h) => h.value.split(";")[0])
			.join("; ");

		// 上传 2 张确定性 PNG（按用途申请上传位置，key 服务端分配 → 按 driver 分支直传）
		const upload = async (filename: string, body: Buffer) => {
			const signed = await request.post(
				`${BASE}/api/uploads/signed-upload-url`,
				{
					params: {
						purpose: "image",
						contentType: "image/png",
						filename,
					},
					headers: { cookie: cookieHeader },
				},
			);
			expect(
				signed.ok(),
				`signed-upload-url 应成功: ${filename}`,
			).toBeTruthy();
			const { signedUrl, publicUrl, path } = (await signed.json()) as {
				signedUrl: string;
				publicUrl: string;
				path: string;
			};
			allocatedKeys.push(path);
			expect(
				path.startsWith("public/"),
				`image 用途分配的 key 应在 public/ 下: ${path}`,
			).toBe(true);

			if (DRIVER === "s3") {
				// 真实 S3 形态：signedUrl 为对象存储绝对 URL（SigV4 查询参数），
				// publicUrl 为公开桶根 + 对象 key 的绝对 URL（buildPublicUrl 首选
				// 候选 NEXT_PUBLIC_S3_ENDPOINT）
				expect(
					S3_PUBLIC_BASE,
					"s3 driver 需要 NEXT_PUBLIC_S3_ENDPOINT 注入公开桶根",
				).toBeTruthy();
				expect(
					signedUrl.startsWith(`${S3_PUBLIC_BASE}/${path}`),
					`signedUrl 应为桶内对象的 MinIO 绝对 URL: ${signedUrl}`,
				).toBe(true);
				expect(
					new URL(signedUrl).searchParams.has("X-Amz-Signature"),
					"signedUrl 应带 SigV4 签名参数",
				).toBe(true);
				expect(publicUrl).toBe(`${S3_PUBLIC_BASE}/${path}`);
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
				return { url: publicUrl, path };
			}

			// local driver 形态：publicUrl 是同源回读路径；signedUrl 在它后面带
			// 与这一个 key 绑定的令牌（COM-3），没有令牌的同源 PUT 会被 403
			expect(publicUrl.startsWith(`/api/uploads/file/${BUCKET}/`)).toBe(
				true,
			);
			expect(publicUrl.includes("?"), "publicUrl 不应带查询串").toBe(
				false,
			);
			expect(
				signedUrl.startsWith(`${publicUrl}?t=`),
				`signedUrl 应为 publicUrl + 令牌: ${signedUrl}`,
			).toBe(true);
			const put = await request.put(`${BASE}${signedUrl}`, {
				headers: { cookie: cookieHeader, "content-type": "image/png" },
				data: body,
			});
			expect(put.ok(), `PUT 直传应成功: ${signedUrl}`).toBeTruthy();
			// 游客态同源 GET 200 回读
			const readback = await request.get(`${BASE}${publicUrl}`);
			expect(readback.ok(), "publicUrl 游客态回读应 200").toBeTruthy();
			return { url: publicUrl, path };
		};

		const postUploaded = await upload(
			`${PREFIX}post-a.png`,
			makePng(200, 80, 60),
		);
		postUrl = postUploaded.url;
		postPath = postUploaded.path;
		const projUploaded = await upload(
			`${PREFIX}proj-b.png`,
			makePng(60, 120, 200),
		);
		projUrl = projUploaded.url;
		projPath = projUploaded.path;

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
			// s3 driver：按本 spec 上传记录的对象 key 批量 DeleteObject（只删
			// 自己分配到的 key，禁桶级清理）；客户端配置与 storage 侧同源（env 注入）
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
			const keys = allocatedKeys.filter((key): key is string =>
				Boolean(key),
			);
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

		// local driver：只删本 spec 上传记录的对象 key（key 含 /，落盘按目录嵌套）
		const bucketDir = path.join(process.cwd(), ".data", "uploads", BUCKET);
		for (const key of allocatedKeys) {
			await rm(path.join(bucketDir, key), { force: true });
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
			await assertUploadedImagesLoaded(detail, postPath);
			await detail.close();

			// 列表页缩略图同验
			const list = await ctx.newPage();
			const listRes = await list.goto("/posts", {
				waitUntil: "networkidle",
			});
			expect(listRes?.status(), "帖子列表页应 200").toBe(200);
			await assertUploadedImagesLoaded(list, postPath);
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
				await assertUploadedImagesLoaded(page, projPath);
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
			// needle 取服务端分配的对象 key：local 相对路径与 s3 绝对 URL 均包含
			const pages: Array<[string, string, string, boolean?]> = [
				[`/posts/${postId}`, postPath, "帖子详情"],
				[`/projects/${projectShortId}`, projPath, "项目详情"],
				// 旧数据形态：站内静态相对路径同样应拼成绝对 URL（非存储绝对 URL
				// 旧数据）。这条依赖环境里的种子活动 demo-ev-lab，仓库内没有它的造数
				// 脚本；缺失时显式记为跳过，不把「环境没有这条旧数据」算成产品失败
				["/events/demo-ev-lab", "images/events/", "活动详情", true],
			];
			for (const [route, needle, name, needsSeed] of pages) {
				if (needsSeed) {
					const probe = await request.get(`${BASE}${route}`);
					if (probe.status() === 404) {
						test.info().annotations.push({
							type: "skip",
							description: `${route} 在本环境不存在（缺少种子数据）：旧数据形态的 og:image 断言未执行`,
						});
						continue;
					}
				}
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

	// Skill event-e2e 第 5 节四环补齐：写入环 direct-upload 路径 + 创建/保存环
	// 落库一致断言 + 回读环三形态（完整路径/COS 绝对/裸 path）出口行为
	test("场景4：S3 mock 四环验收（direct-upload 写入 + 落库一致 + 回读三形态）", async ({
		playwright,
	}) => {
		const request = await playwright.request.newContext();
		const extraPosts: string[] = [];
		try {
			await login(request);

			// ── 写入环：direct-upload multipart（表单组件走这条；按用途申请，
			// key 服务端分配）──
			const directBody = makePng(10, 200, 90);
			const direct = await request.post(
				`${BASE}/api/uploads/direct-upload`,
				{
					headers: { cookie: cookieHeader },
					multipart: {
						file: {
							name: `${PREFIX}direct-c.png`,
							mimeType: "image/png",
							buffer: directBody,
						},
						purpose: "image",
						contentType: "image/png",
						filename: `${PREFIX}direct-c.png`,
					},
				},
			);
			expect(direct.ok(), "direct-upload 应 200").toBeTruthy();
			const { fileUrl, publicUrl, path } = (await direct.json()) as {
				fileUrl: string;
				publicUrl: string;
				path: string;
			};
			expect(fileUrl).toBe(publicUrl);
			expect(
				path.startsWith("public/"),
				`direct-upload 分配的 key 应在 public/ 下: ${path}`,
			).toBe(true);
			expect(
				fileUrl.includes(path),
				`direct-upload 应返回完整回读路径（含分配 key）: ${fileUrl}`,
			).toBe(true);
			// 回读字节一致性（cmp 语义；s3 driver 的 publicUrl 为绝对地址，直读）
			const readback = await request.get(
				publicUrl.startsWith("/") ? `${BASE}${publicUrl}` : publicUrl,
			);
			expect(
				readback.ok(),
				"direct-upload publicUrl 回读应 200",
			).toBeTruthy();
			const readBuf = Buffer.from(await readback.body());
			expect(
				readBuf.equals(directBody),
				"回读字节应与上传一致",
			).toBeTruthy();

			// ── 创建环 + 保存环：带图 payload 创建实体，API 回读（=DB 内容）
			// 与上传返回一致，且形态为完整回读路径（无 COS 拼接串）──
			const createRes = await request.post(`${BASE}/api/posts`, {
				headers: { cookie: cookieHeader },
				data: {
					title: `${PREFIX}帖子C-direct写入四环`,
					content: `${PREFIX}direct-upload 写入环验收`,
					images: [publicUrl],
					channel: "SHOWCASE",
				},
			});
			expect(createRes.ok(), "direct 图帖子创建应成功").toBeTruthy();
			const created = (await createRes.json()) as { id: string };
			extraPosts.push(created.id);
			const refetch = await request.get(
				`${BASE}/api/posts/${created.id}`,
			);
			expect(refetch.ok(), "帖子 API 回读应 200").toBeTruthy();
			expect(
				((await refetch.json()) as { images: string[] }).images[0],
				"落库 images 应与上传返回 publicUrl 一致",
			).toBe(publicUrl);
			const projectRefetch = await request.get(
				`${BASE}/api/projects/${projectInternalId}`,
			);
			expect(
				(
					(await projectRefetch.json()) as {
						project?: { screenshots?: string[] };
					}
				).project?.screenshots?.[0],
				"项目落库 screenshots 应与上传返回一致",
			).toBe(projUrl);

			// ── 回读环三形态：出口（og:image / <img src>）对三种落库形态的行为 ──
			// 形态1 完整路径 /api/uploads/...：场景1-3 已验（直通展示+metadataBase 拼绝对）
			// 形态2 COS 绝对 URL 旧数据：外域 URL 原样透传（og:image 输出原绝对 URL，出口不重写外域）
			const cosUrl = `https://mock-cos-external.example.com/${BUCKET}/${PREFIX}cos-old.png`;
			const cosPost = await request.post(`${BASE}/api/posts`, {
				headers: { cookie: cookieHeader },
				data: {
					title: `${PREFIX}帖子D-COS绝对形态`,
					content: `${PREFIX}COS 绝对 URL 形态出口行为`,
					images: [cosUrl],
					channel: "SHOWCASE",
				},
			});
			expect(cosPost.ok()).toBeTruthy();
			const cosId = ((await cosPost.json()) as { id: string }).id;
			extraPosts.push(cosId);
			const cosHtml = await (
				await request.get(`${BASE}/posts/${cosId}`)
			).text();
			const cosOg = Array.from(
				cosHtml.matchAll(
					/<meta property="og:image" content="([^"]*)"/g,
				),
			).map((m) => m[1]);
			expect(
				cosOg,
				`COS 外域 URL 应原样透传: ${JSON.stringify(cosOg)}`,
			).toContain(cosUrl);

			// 形态3 裸 path：出口直通（不归一），og:image=metadataBase 拼裸 path。
			// 本域真实落库无此形态（posts 全空、projects 全站内静态路径），登记理论边界：
			// 若未来出现裸 path 落库需出口接 toLocalDisplayUrl 归一。
			const barePath = `${PREFIX}bare.png`;
			const barePost = await request.post(`${BASE}/api/posts`, {
				headers: { cookie: cookieHeader },
				data: {
					title: `${PREFIX}帖子E-裸path形态`,
					content: `${PREFIX}裸 path 形态出口行为`,
					images: [barePath],
					channel: "SHOWCASE",
				},
			});
			expect(barePost.ok()).toBeTruthy();
			const bareId = ((await barePost.json()) as { id: string }).id;
			extraPosts.push(bareId);
			const bareHtml = await (
				await request.get(`${BASE}/posts/${bareId}`)
			).text();
			const bareOg = Array.from(
				bareHtml.matchAll(
					/<meta property="og:image" content="([^"]*)"/g,
				),
			).map((m) => m[1]);
			expect(
				bareOg,
				`裸 path 应直通（metadataBase 拼站点根）: ${JSON.stringify(bareOg)}`,
			).toContain(`${BASE}/${barePath}`);
		} finally {
			// 场景4 自清理：三条形态 post DELETE（文件由 afterAll 前缀清扫兜底）
			for (const id of extraPosts) {
				await request.delete(`${BASE}/api/posts/${id}`, {
					headers: { cookie: cookieHeader },
				});
			}
			await request.dispose();
		}
	});
});
