import { rm } from "node:fs/promises";
import path from "node:path";
import { deflateSync } from "node:zlib";
import { type Page, expect, test } from "@playwright/test";

/**
 * T-PUBLIC-E2E-S3-01 · S3 mock（local driver）上传端对端测试 · PUBLIC 域消费侧
 *
 * PUBLIC 域无上传入口（帖子/项目图借 ACCOUNT 组件），本域测消费侧闭环：
 * mock 新形态 URL（/api/uploads/file/<bucket>/<path> 相对路径）在公开页的
 * 展示回读与 og:image 拼接。
 *
 * 造数自包含：beforeAll 登录（dev-auth mock）→ 上传确定性 PNG →
 * posts/projects 创建接口写入相对 publicUrl；afterAll 全量清理。
 * 运行：pnpm e2e -- tests/s3-upload-public.e2e.spec.ts
 * （baseURL 取 E2E_BASE_URL env，默认 http://localhost:8999；独立端口跑法：
 *   PORT=8974 pnpm exec next dev -p 8974 & E2E_BASE_URL=http://localhost:8974 pnpm exec playwright test tests/s3-upload-public.e2e.spec.ts）
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:8999";
// config.storage.bucketNames.public（packages/config 禁改红线，此处复述值）
const BUCKET = "hackweek-public-1303088253";
const PREFIX = "v32s3-pub-";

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

// 断言页面中 src 含前缀的 <img> 全部完成解码（naturalWidth>0 = 同源 GET 200）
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

test.describe("S3 mock（local driver）PUBLIC 域消费侧闭环", () => {
	let postId = "";
	let projectShortId = "";
	let projectNumericId = "";
	let projectInternalId = "";
	let cookieHeader = "";
	let postUrl = "";
	let projUrl = "";

	test.beforeAll(async ({ playwright }) => {
		const request = await playwright.request.newContext();
		const loginRes = await login(request);
		cookieHeader = loginRes
			.headersArray()
			.filter((h) => h.name.toLowerCase() === "set-cookie")
			.map((h) => h.value.split(";")[0])
			.join("; ");

		// 上传 2 张确定性 PNG（signed-upload-url → local driver PUT 直传）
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

		const postUrlLocal = await upload(
			`${PREFIX}post-a.png`,
			makePng(200, 80, 60),
		);
		postUrl = postUrlLocal;
		const projUrlLocal = await upload(
			`${PREFIX}proj-b.png`,
			makePng(60, 120, 200),
		);
		projUrl = projUrlLocal;

		// 帖子创建接口写入 images[]
		const postRes = await request.post(`${BASE}/api/posts`, {
			headers: { cookie: cookieHeader },
			data: {
				title: `${PREFIX}帖子A-S3mock相对URL回读`,
				content: `${PREFIX}帖子正文：验证 local driver mock 相对 publicUrl 在公开页回读展示与 og:image 拼接。`,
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
				title: `${PREFIX}项目B-S3mock截图回读`,
				subtitle: `${PREFIX}验证 local driver mock 相对 publicUrl 在项目详情回读展示`,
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
		// 清理：DELETE 实体 + .data/uploads 对应文件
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
		// 只删本 spec 的 v32s3-pub- 前缀文件，不动 bucket 下他人文件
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

			// 详情页 images <img> naturalWidth>0（相对 URL 同源 GET 200）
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

	test("场景3：og:image 相对 URL 经 metadataBase 拼成绝对 URL（posts/projects/events 详情，游客态+登录态）", async ({
		playwright,
	}) => {
		const request = await playwright.request.newContext();
		try {
			await login(request);
			const pages: Array<[string, string, string]> = [
				[`/posts/${postId}`, `${PREFIX}post-a.png`, "帖子详情"],
				[
					`/projects/${projectShortId}`,
					`${PREFIX}proj-b.png`,
					"项目详情",
				],
				// 旧数据形态：站内静态相对路径同样应拼成绝对 URL（非 COS 绝对 URL 旧数据）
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

	// Skill event-e2e 第 5 节四环补齐：写入环 direct-upload 路径 + 创建/保存环
	// 落库一致断言 + 回读环三形态（完整路径/COS 绝对/裸 path）出口行为
	test("场景4：S3 mock 四环验收（direct-upload 写入 + 落库一致 + 回读三形态）", async ({
		playwright,
	}) => {
		const request = await playwright.request.newContext();
		const extraPosts: string[] = [];
		try {
			await login(request);

			// ── 写入环：direct-upload multipart（表单组件走这条）──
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
						bucket: BUCKET,
						path: `${PREFIX}direct-c.png`,
						contentType: "image/png",
					},
				},
			);
			expect(direct.ok(), "direct-upload 应 200").toBeTruthy();
			const { fileUrl, publicUrl } = (await direct.json()) as {
				fileUrl: string;
				publicUrl: string;
			};
			expect(fileUrl).toBe(publicUrl);
			expect(
				fileUrl.startsWith(`/api/uploads/file/${BUCKET}/${PREFIX}`),
				`direct-upload 应返回完整回读路径: ${fileUrl}`,
			).toBe(true);
			// 回读字节一致性（cmp 语义）
			const readback = await request.get(`${BASE}${publicUrl}`);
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
