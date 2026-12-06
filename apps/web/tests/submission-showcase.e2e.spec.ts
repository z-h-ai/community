import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { type Browser, type Page, expect, test } from "@playwright/test";
import {
	BUCKET,
	type Box,
	type Creds,
	DEMO_HOST,
	EV,
	STAMP,
	type SubmissionRecord,
	absoluteUrl,
	call,
	classifyPixel,
	createSubmission,
	createVotingEvent,
	findSubmissionByName,
	listSubmissions,
	pngFirstPixel,
	register,
	sessionCookie,
	signUp,
	snapshotLikePng,
	solidPng,
	uiLogin,
	upload,
} from "./helpers/showcase-fixture";

/**
 * 活动作品「投屏展示 + 网页快照」端到端验收（真实后端 + 数据库 + 上传通道）。
 *
 * 覆盖：
 * - 投屏页：1920×1080 设计稿等比缩放，多分辨率下版式一致、无滚动；二维码截图
 *   可解码且指向投票页；链接入口常驻可点；媒体切换与加载失败回退；键盘翻页；
 *   竖屏布局；
 * - 作品详情页：大屏与手机布局、链接入口、投屏模式入口；
 * - 提交表单：不支持截取的环境只显示上传入口；粘贴截图；编辑态移除快照；
 * - 组织者：作品管理页重截/移除快照；
 * - 安全：非 http/https 的作品链接不渲染成入口。
 *
 * 「一键截取」需要不同的浏览器启动参数，单独放在
 * submission-showcase-capture.e2e.spec.ts。只在显式注入 E2E_BASE_URL 时运行。
 * 运行（cwd = apps/web，复用已启动的实例）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://127.0.0.1:8997 \
 *   SHOWCASE_EVIDENCE_DIR=/tmp/showcase-evidence \
 *   ./node_modules/.bin/playwright test submission-showcase \
 *     --config=playwright.config.ts --workers=1 --retries=0
 */

test.skip(
	!process.env.E2E_BASE_URL,
	"本验收需要真实后端与数据库：请注入 E2E_BASE_URL 后运行",
);

const QR_DECODE = path.join(__dirname, "helpers", "qr-decode.py");
const DEMO_A = `https://${DEMO_HOST}/work-a`;
const DEMO_B = `https://${DEMO_HOST}/work-b`;
const DEMO_E = `https://${DEMO_HOST}/work-e`;
const UNSAFE_URL = "javascript:alert(1)";
const LONG_TAGLINE =
	"一句话介绍同样写得很长很长很长很长很长很长很长很长很长很长很长很长很长很长很长很长很长很长";

const LANDSCAPE = [
	{ name: "1280x720", width: 1280, height: 720 },
	{ name: "1920x1080", width: 1920, height: 1080 },
	{ name: "2560x1440", width: 2560, height: 1440 },
	{ name: "3840x2160", width: 3840, height: 2160 },
	{ name: "1024x768", width: 1024, height: 768 },
	{ name: "3440x1440", width: 3440, height: 1440 },
	// 手机横屏：全站底部导航条从这个宽度起出现
	{ name: "844x390", width: 844, height: 390 },
];

const PORTRAIT = [
	{ name: "390x844", width: 390, height: 844 },
	{ name: "1080x1920", width: 1080, height: 1920 },
];

const NAME_A = "作品A 一个名字特别长特别长的星际任务调度与编排协作平台网页应用";
const NAME_B = `作品B-${STAMP}`;
const NAME_C = `作品C-${STAMP}`;
const NAME_D = `作品D-${STAMP}`;
const NAME_E = `作品E-${STAMP}`;
const NAME_U1 = `作品U1 上传快照-${STAMP}`;
const NAME_U1P = `作品U1P 粘贴快照-${STAMP}`;

const state = {
	eventId: "",
	organizer: null as Creds | null,
	organizerCookie: "",
	participantA: null as Creds | null,
	participantACookie: "",
	participantBCookie: "",
	submissionAId: "",
	submissionBId: "",
	submissionDId: "",
	submissionEId: "",
	submissionU1Id: "",
	/** 服务端对 javascript: 链接的投稿返回的状态码（0 = 还没试） */
	unsafeLinkStatus: 0,
};

/** 让浏览器现录一小段 mp4（附件「视频」用，不依赖外部素材） */
async function recordSampleVideo(browser: Browser): Promise<Buffer> {
	const context = await browser.newContext();
	const bytes = await context.newPage().then((page) =>
		page.evaluate(async () => {
			const canvas = document.createElement("canvas");
			canvas.width = 320;
			canvas.height = 180;
			const drawing = canvas.getContext("2d");
			if (!drawing) throw new Error("canvas 2d 不可用");
			const recorder = new MediaRecorder(canvas.captureStream(5), {
				mimeType: "video/mp4",
			});
			const chunks: Blob[] = [];
			recorder.ondataavailable = (event) => {
				if (event.data.size > 0) chunks.push(event.data);
			};
			const stopped = new Promise<void>((resolve) => {
				recorder.onstop = () => resolve();
			});
			recorder.start();
			for (let frame = 0; frame < 12; frame++) {
				drawing.fillStyle = frame % 2 === 0 ? "#c026d3" : "#7c3aed";
				drawing.fillRect(0, 0, 320, 180);
				await new Promise((resolve) => setTimeout(resolve, 100));
			}
			recorder.stop();
			await stopped;
			const blob = new Blob(chunks, { type: "video/mp4" });
			return Array.from(new Uint8Array(await blob.arrayBuffer()));
		}),
	);
	await context.close();
	return Buffer.from(bytes);
}

test.describe
	.serial("投屏展示与网页快照", () => {
		test.beforeAll(async ({ request, browser }) => {
			mkdirSync(EV, { recursive: true });
			const organizer = await signUp(request, "org", "投屏验收组织者");
			const participantA = await signUp(
				request,
				"pa",
				"投屏验收提交者甲",
			);
			const participantB = await signUp(
				request,
				"pb",
				"投屏验收参与者乙",
			);
			const organizerCookie = await sessionCookie(request, organizer);
			const participantACookie = await sessionCookie(
				request,
				participantA,
			);
			const participantBCookie = await sessionCookie(
				request,
				participantB,
			);
			const eventId = await createVotingEvent(
				request,
				organizerCookie,
				`投屏验收黑客松-${STAMP}`,
			);
			await register(request, participantACookie, eventId, "甲");
			await register(request, participantBCookie, eventId, "乙");

			// 素材：快照（像网页）、封面（橙 / 蓝）、仅快照作品（品红）、演示视频。
			// 全部按用途申请上传位置（key 由服务端分配在活动附件目录）
			const uploadOptions = {
				purpose: "submission-attachment",
				eventId,
			} as const;
			const coverABuffer = solidPng([234, 88, 12]);
			const coverBBuffer = solidPng([37, 99, 235]);
			const videoABuffer = await recordSampleVideo(browser);
			const { url: snapshotA } = await upload(
				request,
				participantACookie,
				snapshotLikePng(),
				{
					...uploadOptions,
					contentType: "image/png",
					filename: `snapshot-a-${STAMP}.png`,
				},
			);
			const { url: coverA } = await upload(
				request,
				participantACookie,
				coverABuffer,
				{
					...uploadOptions,
					contentType: "image/png",
					filename: `cover-a-${STAMP}.png`,
				},
			);
			const { url: videoA } = await upload(
				request,
				participantACookie,
				videoABuffer,
				{
					...uploadOptions,
					contentType: "video/mp4",
					filename: `demo-a-${STAMP}.mp4`,
				},
			);
			const { url: coverB } = await upload(
				request,
				participantBCookie,
				coverBBuffer,
				{
					...uploadOptions,
					contentType: "image/png",
					filename: `cover-b-${STAMP}.png`,
				},
			);
			const { url: snapshotD } = await upload(
				request,
				participantBCookie,
				solidPng([192, 38, 211], 1280),
				{
					...uploadOptions,
					contentType: "image/png",
					filename: `snapshot-d-${STAMP}.png`,
				},
			);

			// 投屏页按投稿时间正序播放（最早投稿的在第一位），所以 A 最先创建
			// 作品 A：快照 + 封面 + 视频，长标题、长一句话介绍（投屏第一位）
			state.submissionAId = await createSubmission(
				request,
				participantACookie,
				eventId,
				{
					name: NAME_A,
					tagline: LONG_TAGLINE,
					description:
						"<p>亮点一：离线可用，断网也能继续编排任务。亮点二：一键导出周报。亮点三：多人实时协作。</p>",
					demoUrl: DEMO_A,
					pageSnapshot: {
						url: snapshotA,
						capturedAt: new Date().toISOString(),
						width: 1280,
						height: 720,
						source: "upload",
					},
					attachments: [
						{
							fileName: "cover-a.png",
							fileUrl: coverA,
							fileType: "image",
							mimeType: "image/png",
							fileSize: coverABuffer.length,
							order: 0,
						},
						{
							fileName: "demo-a.mp4",
							fileUrl: videoA,
							fileType: "video",
							mimeType: "video/mp4",
							fileSize: videoABuffer.length,
							order: 1,
						},
					],
				},
			);
			// 作品 B：只有封面，没有快照（单媒体、无切换）
			state.submissionBId = await createSubmission(
				request,
				participantBCookie,
				eventId,
				{
					name: NAME_B,
					demoUrl: DEMO_B,
					attachments: [
						{
							fileName: "cover-b.png",
							fileUrl: coverB,
							fileType: "image",
							mimeType: "image/png",
							fileSize: coverBBuffer.length,
							order: 0,
						},
					],
				},
			);
			// 作品 C：非 http/https 链接。服务端是否收下单独记录；页面一律不渲染入口
			const unsafe = await call(
				request,
				"POST",
				`/api/events/${eventId}/submissions`,
				participantBCookie,
				{
					name: NAME_C,
					communityUseAuthorization: true,
					demoUrl: UNSAFE_URL,
				},
			);
			state.unsafeLinkStatus = unsafe.status;
			// 作品 D：只有快照（用于加载失败回退）
			state.submissionDId = await createSubmission(
				request,
				participantBCookie,
				eventId,
				{
					name: NAME_D,
					pageSnapshot: {
						url: snapshotD,
						capturedAt: new Date().toISOString(),
						width: 1280,
						height: 1280,
						source: "upload",
					},
				},
			);
			// 作品 E：只有链接、没有任何素材（投屏页显示可点的占位卡片）
			state.submissionEId = await createSubmission(
				request,
				participantBCookie,
				eventId,
				{ name: NAME_E, demoUrl: DEMO_E },
			);
			state.organizer = organizer;
			state.organizerCookie = organizerCookie;
			state.participantA = participantA;
			state.participantACookie = participantACookie;
			state.participantBCookie = participantBCookie;
			state.eventId = eventId;
		});

		test("F0 造数核对：投屏顺序第一位是 A 且快照已落库，B 没有快照", async ({
			request,
		}) => {
			// 与投屏页取数同口径：按投稿时间正序
			const ordered = await call<{
				data: { submissions: SubmissionRecord[] };
			}>(
				request,
				"GET",
				`/api/events/${state.eventId}/submissions?sort=createdAt&order=asc`,
				state.organizerCookie,
			);
			expect(ordered.status).toBe(200);
			const submissions = ordered.body.data.submissions;
			expect(submissions.length).toBeGreaterThanOrEqual(4);
			expect(submissions[0].id).toBe(state.submissionAId);
			expect(submissions[0].pageSnapshot).toMatchObject({
				source: "upload",
				width: 1280,
				height: 720,
			});
			const submissionB = submissions.find(
				(submission) => submission.id === state.submissionBId,
			);
			expect(submissionB?.pageSnapshot).toBeNull();
		});

		test.describe("投屏页", () => {
			const signatures = new Map<
				string,
				Record<string, number[] | null>
			>();

			const slidesPath = () =>
				`/events/${state.eventId}/submissions/slides`;

			async function gotoSlides(page: Page) {
				await page.goto(slidesPath());
				await expect(
					page.locator("[data-testid=slide-qr]"),
				).toBeVisible({
					timeout: 30000,
				});
				await page.waitForLoadState("networkidle");
			}

			interface SlideLayout {
				innerWidth: number;
				innerHeight: number;
				scrollWidth: number;
				scrollHeight: number;
				canvas: Box | null;
				portrait: Box | null;
				qr: Box | null;
				open: Box | null;
				title: Box | null;
				titleFontSize: number;
				qrHref: string | null;
				openHref: string | null;
				openTarget: string | null;
				openRel: string | null;
			}

			const readLayout = (page: Page) =>
				page.evaluate<SlideLayout>(() => {
					const rect = (element: Element | null): Box | null => {
						if (!element) return null;
						const box = element.getBoundingClientRect();
						return {
							x: box.x,
							y: box.y,
							width: box.width,
							height: box.height,
						};
					};
					const qr = document.querySelector("[data-testid=slide-qr]");
					const open = document.querySelector(
						"a[aria-label='打开作品页面']",
					);
					const title = document.querySelector(
						"[data-slide-canvas] h1",
					);
					return {
						innerWidth: window.innerWidth,
						innerHeight: window.innerHeight,
						scrollWidth: document.documentElement.scrollWidth,
						scrollHeight: document.documentElement.scrollHeight,
						canvas: rect(
							document.querySelector("[data-slide-canvas]"),
						),
						portrait: rect(
							document.querySelector("[data-slide-portrait]"),
						),
						qr: rect(qr),
						open: rect(open),
						title: rect(title),
						titleFontSize: title
							? Number.parseFloat(
									getComputedStyle(title).fontSize,
								)
							: 0,
						qrHref: qr?.getAttribute("href") ?? null,
						openHref: open?.getAttribute("href") ?? null,
						openTarget: open?.getAttribute("target") ?? null,
						openRel: open?.getAttribute("rel") ?? null,
					};
				});

			/** 取投屏主画面中心的颜色类别（判断当前显示的是哪份素材） */
			async function mediaCenterColor(page: Page): Promise<string> {
				const images = page.locator("[data-slide-canvas] figure img");
				let largest: Box | null = null;
				for (
					let index = 0, count = await images.count();
					index < count;
					index++
				) {
					const image = images.nth(index);
					if (!(await image.isVisible())) continue;
					const box = await image.boundingBox();
					if (
						box &&
						(!largest ||
							box.width * box.height >
								largest.width * largest.height)
					) {
						largest = box;
					}
				}
				if (!largest) throw new Error("投屏画面里没有可见的图片");
				const pixel = await page.screenshot({
					clip: {
						x: Math.round(largest.x + largest.width / 2),
						y: Math.round(largest.y + largest.height / 2),
						width: 1,
						height: 1,
					},
				});
				return classifyPixel(pngFirstPixel(pixel));
			}

			/** 用键盘向右翻，直到画面上出现指定作品名 */
			async function slideTo(page: Page, name: string) {
				const title = page.locator("[data-slide-canvas] h1");
				for (let step = 0; step < 10; step++) {
					if (((await title.textContent()) ?? "").includes(name))
						return;
					await page.keyboard.press("ArrowRight");
					await page.waitForTimeout(250);
				}
				throw new Error(`向右翻页后仍未到达「${name}」`);
			}

			/** 返回中心点实际命中的不是自己（被别的层盖住或不在视口内）的控件 */
			async function coveredControls(page: Page, selectors: string[]) {
				return page.evaluate((list) => {
					return list.filter((selector) => {
						const element = document.querySelector(selector);
						if (!element) return selector;
						const box = element.getBoundingClientRect();
						const hit = document.elementFromPoint(
							box.x + box.width / 2,
							box.y + box.height / 2,
						);
						return (
							!hit || !(element === hit || element.contains(hit))
						);
					});
				}, selectors);
			}

			function collectConsoleErrors(page: Page): string[] {
				const errors: string[] = [];
				page.on("console", (message) => {
					if (message.type() === "error") errors.push(message.text());
				});
				page.on("pageerror", (error) => errors.push(error.message));
				return errors;
			}

			for (const viewport of LANDSCAPE) {
				test(`横屏 ${viewport.name}：16:9 画布铺满、无滚动、入口与二维码常驻`, async ({
					page,
				}) => {
					test.setTimeout(120_000);
					const consoleErrors = collectConsoleErrors(page);
					await page.setViewportSize({
						width: viewport.width,
						height: viewport.height,
					});
					await gotoSlides(page);
					const layout = await readLayout(page);

					// 横屏只渲染画布，不渲染竖屏布局
					expect(layout.portrait, "横屏不应渲染竖屏布局").toBeNull();
					const canvas = layout.canvas;
					expect(canvas, "应渲染横屏画布").not.toBeNull();
					if (!canvas) return;

					// 画布 16:9，落在视口内，并铺满视口短边
					expect(
						Math.abs(canvas.width / canvas.height - 16 / 9),
						"画布比例应为 16:9",
					).toBeLessThan(0.02);
					expect(canvas.x).toBeGreaterThanOrEqual(-1);
					expect(canvas.y).toBeGreaterThanOrEqual(-1);
					expect(canvas.x + canvas.width).toBeLessThanOrEqual(
						layout.innerWidth + 1,
					);
					expect(canvas.y + canvas.height).toBeLessThanOrEqual(
						layout.innerHeight + 1,
					);
					const fill = Math.max(
						canvas.width / layout.innerWidth,
						canvas.height / layout.innerHeight,
					);
					expect(fill, "画布应铺满视口短边").toBeGreaterThan(0.98);

					// 投影页不允许滚动：实际试着滚一下，页面不应移动（手机宽度下
					// 被盖住的布局内容比视口高，看内容高度会误判）
					const scrolled = await page.evaluate(() => {
						window.scrollTo(0, 200);
						window.scrollTo(200, 0);
						return { x: window.scrollX, y: window.scrollY };
					});
					expect(scrolled, "投屏页不应可以滚动").toEqual({
						x: 0,
						y: 0,
					});

					// 入口与二维码都在画布内、有尺寸
					for (const [label, box] of [
						["打开作品页面入口", layout.open],
						["二维码", layout.qr],
					] as const) {
						expect(box, `${label} 应渲染`).not.toBeNull();
						const target = box as Box;
						expect(target.width, `${label} 宽度`).toBeGreaterThan(
							0,
						);
						expect(target.height, `${label} 高度`).toBeGreaterThan(
							0,
						);
						expect(
							target.x,
							`${label} 左边界`,
						).toBeGreaterThanOrEqual(canvas.x - 1);
						expect(
							target.y,
							`${label} 上边界`,
						).toBeGreaterThanOrEqual(canvas.y - 1);
						expect(
							target.x + target.width,
							`${label} 右边界`,
						).toBeLessThanOrEqual(canvas.x + canvas.width + 1);
						expect(
							target.y + target.height,
							`${label} 下边界`,
						).toBeLessThanOrEqual(canvas.y + canvas.height + 1);
					}
					// 设计稿：1080p 下二维码边长约为画面高度的 30%
					expect(
						(layout.qr as Box).height,
						"二维码边长",
					).toBeGreaterThanOrEqual(canvas.height * 0.25);

					// 标题单行、不撑破版面
					expect(
						(layout.title as Box | null)?.height ?? 0,
					).toBeLessThanOrEqual(layout.titleFontSize * 1.5);

					// 入口与二维码指向正确的地址，并在新标签打开
					expect(layout.openHref).toBe(DEMO_A);
					expect(layout.openTarget).toBe("_blank");
					expect(layout.openRel ?? "").toContain("noopener");
					expect(layout.qrHref).toContain(
						`/events/${state.eventId}/submissions/${state.submissionAId}/vote`,
					);

					// 控件不能被别的层盖住（只看几何位置查不出来）
					expect(
						await coveredControls(page, [
							'button[aria-label="下一个作品"]',
							'a[aria-label="打开作品页面"]',
						]),
						"被遮挡的控件",
					).toEqual([]);

					// 记录相对画布的归一化位置，供「各分辨率版式一致」比对
					const relative = (box: Box | null) =>
						box
							? [
									(box.x - canvas.x) / canvas.width,
									(box.y - canvas.y) / canvas.height,
									box.width / canvas.width,
									box.height / canvas.height,
								]
							: null;
					signatures.set(viewport.name, {
						qr: relative(layout.qr),
						open: relative(layout.open),
						title: relative(layout.title),
					});

					expect(
						consoleErrors.filter((text) => /hydrat/i.test(text)),
						"不应有 hydration 报错",
					).toEqual([]);
					await page.screenshot({
						path: path.join(EV, `slides-${viewport.name}-A.png`),
					});
				});
			}

			test("各分辨率版式一致：相对 1920×1080 基准的偏差小于 2.5%", () => {
				const baseline = signatures.get("1920x1080");
				expect(baseline, "应已有 1920×1080 的版式记录").toBeTruthy();
				if (!baseline) return;
				for (const [name, signature] of signatures) {
					for (const key of ["qr", "open", "title"] as const) {
						const expected = baseline[key];
						const actual = signature[key];
						expect(actual, `${name} ${key}`).not.toBeNull();
						for (let axis = 0; axis < 4; axis++) {
							expect(
								Math.abs(
									(actual as number[])[axis] -
										(expected as number[])[axis],
								),
								`${name} ${key} 第 ${axis + 1} 个归一化坐标`,
							).toBeLessThan(0.025);
						}
					}
				}
			});

			test("1920×1080 下二维码截图可解码，指向 A 的投票页，缩小一半仍可识别", async ({
				page,
				request,
			}) => {
				await page.setViewportSize({ width: 1920, height: 1080 });
				await gotoSlides(page);
				const qr = page.locator("[data-testid=slide-qr]");
				const href = (await qr.getAttribute("href")) ?? "";
				const file = path.join(EV, "qr-1920x1080.png");
				await qr.screenshot({ path: file });

				let decoded = "";
				try {
					// 第二个缩放比例模拟手机离屏幕更远的情形
					const output = execFileSync(
						"python3",
						[QR_DECODE, file, "1", "0.5"],
						{
							encoding: "utf8",
						},
					).trim();
					decoded = output.split("\n").pop() ?? "";
				} catch (error) {
					const status = (error as { status?: number | null }).status;
					test.skip(
						true,
						`本机无法解码二维码（需要 python3 与 opencv，退出码 ${status}）`,
					);
					return;
				}
				expect(decoded).toBe(href);

				// 匿名打开二维码地址：已登录 200，未登录跳登录页
				const response = await request.get(href, { maxRedirects: 0 });
				expect([200, 307]).toContain(response.status());
				if (response.status() === 307) {
					expect(response.headers().location ?? "").toContain(
						"/auth/login",
					);
				}
			});

			test("链接入口：按钮与画面都在新标签打开作品页", async ({
				page,
				context,
			}) => {
				await context.route(`https://${DEMO_HOST}/**`, (route) =>
					route.fulfill({
						status: 200,
						contentType: "text/html",
						body: "<!doctype html><title>demo work</title><h1>作品页面</h1>",
					}),
				);
				await page.setViewportSize({ width: 1920, height: 1080 });
				await gotoSlides(page);
				const link = page.locator("a[aria-label='打开作品页面']");
				await expect(link).toBeVisible();

				const expectPopup = async (action: () => Promise<void>) => {
					const [popup] = await Promise.all([
						context.waitForEvent("page"),
						action(),
					]);
					await popup.waitForLoadState("domcontentloaded");
					expect(popup.url()).toBe(DEMO_A);
					expect(await popup.title()).toBe("demo work");
					await popup.close();
				};

				// 常驻按钮：不悬停也能看到并点击
				await expectPopup(() => link.click());
				// 快照画面本身可点（点在画面中下部，避开角落的按钮）
				const media = page
					.locator("[data-slide-canvas] figure img")
					.first();
				const box = await media.boundingBox();
				if (!box) throw new Error("投屏画面不可见");
				await expectPopup(() =>
					page.mouse.click(
						box.x + box.width * 0.4,
						box.y + box.height * 0.6,
					),
				);
			});

			test("媒体切换：网页快照 → 封面 → 视频；快照失效时回退、不出破图", async ({
				page,
				request,
			}) => {
				await page.setViewportSize({ width: 1920, height: 1080 });
				await gotoSlides(page);
				const snapshotButton = page.getByRole("button", {
					name: "网页快照",
					exact: true,
				});
				const coverButton = page.getByRole("button", {
					name: "封面",
					exact: true,
				});
				const videoButton = page.getByRole("button", {
					name: "视频",
					exact: true,
				});

				// 默认显示网页快照
				await expect(snapshotButton).toHaveAttribute(
					"aria-pressed",
					"true",
				);
				expect(await mediaCenterColor(page), "默认显示网页快照").toBe(
					"light",
				);
				await coverButton.click();
				await expect(coverButton).toHaveAttribute(
					"aria-pressed",
					"true",
				);
				expect(await mediaCenterColor(page), "切到封面").toBe("orange");
				// 封面 + 演示视频是黑客松最常见的组合：视频必须能在投屏上切出来
				await videoButton.click();
				await expect(videoButton).toHaveAttribute(
					"aria-pressed",
					"true",
				);
				await expect(
					page.locator("[data-slide-canvas] figure video"),
				).toBeVisible();

				// 作品 D 的快照地址改成不存在的文件
				const broken = await call(
					request,
					"PATCH",
					`/api/submissions/${state.submissionDId}`,
					state.organizerCookie,
					{
						pageSnapshot: {
							url: `/api/uploads/file/${BUCKET}/e2e/missing-${STAMP}.png`,
							capturedAt: new Date().toISOString(),
							source: "upload",
						},
					},
				);
				expect(
					broken.status,
					JSON.stringify(broken.body).slice(0, 200),
				).toBe(200);
				await gotoSlides(page);
				await slideTo(page, NAME_D);
				await expect(
					page.locator("[data-slide-canvas] figure img"),
					"失效的快照不应渲染成破图",
				).toHaveCount(0);
				await expect(page.getByText("暂无演示素材")).toBeVisible();
				await page.screenshot({
					path: path.join(EV, "slides-1920x1080-D-broken.png"),
				});
			});

			test("只有链接、没有素材的作品：占位卡片整张可点，按钮悬停时点击层也不失效", async ({
				page,
				context,
			}) => {
				await context.route(`https://${DEMO_HOST}/**`, (route) =>
					route.fulfill({
						status: 200,
						contentType: "text/html",
						body: "<!doctype html><title>demo work e</title>",
					}),
				);
				await page.setViewportSize({ width: 1920, height: 1080 });
				await gotoSlides(page);
				await slideTo(page, NAME_E);
				await expect(page.getByText("暂无截图或封面")).toBeVisible();

				// 点击层靠锚点的 ::after 铺满整张卡片；锚点自身一旦带 filter /
				// backdrop-filter / transform，点击层就缩回只剩按钮
				const button = page.locator(
					"[data-slide-canvas] figure a[aria-label='打开作品页面']",
				);
				await button.hover();
				const effects = await button.evaluate((element) => {
					const style = getComputedStyle(element);
					return [
						style.filter,
						style.backdropFilter,
						style.transform,
					];
				});
				expect(effects, "悬停时锚点不应带滤镜/变换").toEqual([
					"none",
					"none",
					"none",
				]);

				const figure = page.locator("[data-slide-canvas] figure");
				const box = await figure.boundingBox();
				if (!box) throw new Error("占位卡片不可见");
				const [popup] = await Promise.all([
					context.waitForEvent("page"),
					page.mouse.click(
						box.x + box.width * 0.5,
						box.y + box.height * 0.75,
					),
				]);
				await popup.waitForLoadState("domcontentloaded");
				expect(popup.url()).toBe(DEMO_E);
				await popup.close();
			});

			test("键盘翻页：→ / PageDown 下一个，← / PageUp 上一个，页面不滚动；全屏可切换", async ({
				page,
			}) => {
				await page.setViewportSize({ width: 1920, height: 1080 });
				await gotoSlides(page);
				const title = page.locator("[data-slide-canvas] h1");
				await expect(title).toHaveText(NAME_A);
				// 第一页没有上一页
				await expect(
					page.getByRole("button", { name: "上一个作品" }),
				).toBeDisabled();

				await page.keyboard.press("ArrowRight");
				await expect(title).not.toHaveText(NAME_A);
				const second = (await title.textContent()) ?? "";
				await page.keyboard.press("ArrowLeft");
				await expect(title).toHaveText(NAME_A);
				// 翻页笔发出的按键
				await page.keyboard.press("PageDown");
				await expect(title).toHaveText(second);
				await page.keyboard.press("PageUp");
				await expect(title).toHaveText(NAME_A);
				expect(
					await page.evaluate(() => ({
						x: window.scrollX,
						y: window.scrollY,
					})),
					"翻页不应带动页面滚动",
				).toEqual({ x: 0, y: 0 });

				await page.getByRole("button", { name: "进入全屏" }).click();
				await expect(
					page.getByRole("button", { name: "退出全屏" }),
				).toBeVisible();

				// 路演现场的真实路径：全屏下点开作品页（新标签）再回到投屏页，
				// 仍是全屏，翻页笔还能用
				const context = page.context();
				await context.route(`https://${DEMO_HOST}/**`, (route) =>
					route.fulfill({
						status: 200,
						contentType: "text/html",
						body: "<!doctype html><title>demo work</title>",
					}),
				);
				const [popup] = await Promise.all([
					context.waitForEvent("page"),
					page.locator("a[aria-label='打开作品页面']").click(),
				]);
				await popup.waitForLoadState("domcontentloaded");
				await popup.close();
				await expect(
					page.getByRole("button", { name: "退出全屏" }),
				).toBeVisible();
				await page.keyboard.press("PageDown");
				await expect(title).not.toHaveText(NAME_A);
				await page.keyboard.press("PageUp");
				await expect(title).toHaveText(NAME_A);

				// 焦点停在「下一个」按钮上时：空格只激活按钮自身一次（不会连翻两页），
				// 方向键与翻页笔照常生效
				await page.getByRole("button", { name: "下一个作品" }).click();
				const afterClick = (await title.textContent()) ?? "";
				await page.keyboard.press(" ");
				const afterSpace = (await title.textContent()) ?? "";
				expect(afterSpace, "空格应前进一步").not.toBe(afterClick);
				await page.keyboard.press("ArrowLeft");
				await expect(title, "空格只应前进一步").toHaveText(afterClick);
				await page.keyboard.press("PageDown");
				await expect(title).toHaveText(afterSpace ?? "");
			});

			for (const viewport of PORTRAIT) {
				test(`竖屏 ${viewport.name}：纵向布局、投票与打开作品按钮、底部翻页`, async ({
					page,
				}) => {
					const consoleErrors = collectConsoleErrors(page);
					await page.setViewportSize({
						width: viewport.width,
						height: viewport.height,
					});
					await page.goto(slidesPath());
					const portrait = page.locator("[data-slide-portrait]");
					await expect(portrait).toBeVisible({ timeout: 30000 });
					await page.waitForLoadState("networkidle");

					await expect(
						page.locator("[data-slide-canvas]"),
					).toHaveCount(0);
					const vote = page.getByRole("link", {
						name: "为这个作品投票",
					});
					await expect(vote).toBeVisible();
					await expect(vote).toHaveAttribute(
						"href",
						new RegExp(
							`/events/${state.eventId}/submissions/${state.submissionAId}/vote$`,
						),
					);
					// 手机上扫不了自己的屏幕：竖屏不放二维码
					await expect(
						page.getByRole("button", { name: "复制投票链接" }),
					).toBeVisible();
					await expect(
						page.locator("[data-testid=slide-qr]"),
					).toHaveCount(0);
					// 画面右上的入口与操作区的按钮各一个，这里看操作区那个
					const open = page
						.locator(
							"[data-slide-portrait] a[aria-label='打开作品页面']",
						)
						.last();
					await expect(open).toBeVisible();
					await expect(open).toHaveAttribute("href", DEMO_A);

					const overflow = await page.evaluate(
						() =>
							document.documentElement.scrollWidth -
							window.innerWidth,
					);
					expect(
						overflow,
						"竖屏不应出现横向滚动",
					).toBeLessThanOrEqual(1);
					// 翻页控件固定在底部
					const next = await page
						.getByRole("button", { name: "下一个作品" })
						.boundingBox();
					if (!next) throw new Error("底部「下一个作品」不可见");
					expect(next.y + next.height).toBeLessThanOrEqual(
						viewport.height + 1,
					);
					expect(next.y).toBeGreaterThanOrEqual(
						viewport.height * 0.8,
					);
					// 手机上全站底部导航条曾盖住这里的翻页按钮
					expect(
						await coveredControls(page, [
							'button[aria-label="下一个作品"]',
							'a[aria-label="为这个作品投票"]',
						]),
						"被遮挡的控件",
					).toEqual([]);

					expect(
						consoleErrors.filter((text) => /hydrat/i.test(text)),
						"竖屏首帧不应有 hydration 报错",
					).toEqual([]);
					await page.screenshot({
						path: path.join(
							EV,
							`slides-${viewport.name}-portrait.png`,
						),
					});
				});
			}
		});

		test.describe("作品详情页", () => {
			const detailPath = (id: string) =>
				`/events/${state.eventId}/submissions/${id}`;

			const DETAIL_VIEWPORTS = [
				{ name: "1280x720", width: 1280, height: 720 },
				{ name: "1920x1080", width: 1920, height: 1080 },
				{ name: "2560x1440", width: 2560, height: 1440 },
			];

			// 各视口下标题字号，用来比对「字号随视口宽度放大」
			const titleFontSizes = new Map<string, number>();

			for (const viewport of DETAIL_VIEWPORTS) {
				test(`大屏 ${viewport.name}：铺满视口、左媒体右信息、链接入口常驻`, async ({
					page,
				}) => {
					test.setTimeout(120_000);
					const consoleErrors = collectDetailConsoleErrors(page);
					await page.setViewportSize({
						width: viewport.width,
						height: viewport.height,
					});
					await page.goto(detailPath(state.submissionAId));
					await expect(
						page.locator("[data-detail-root]"),
					).toBeVisible({
						timeout: 30000,
					});
					await page.waitForLoadState("networkidle");

					const layout = await page.evaluate(() => {
						const rect = (selector: string) => {
							const element = document.querySelector(selector);
							if (!element) return null;
							const box = element.getBoundingClientRect();
							return {
								x: box.x,
								y: box.y,
								width: box.width,
								height: box.height,
							};
						};
						const title = document.querySelector(
							"[data-detail-info] h1",
						);
						return {
							innerWidth: window.innerWidth,
							innerHeight: window.innerHeight,
							scrollWidth: document.documentElement.scrollWidth,
							scrollHeight: document.documentElement.scrollHeight,
							root: rect("[data-detail-root]"),
							media: rect("[data-detail-media]"),
							info: rect("[data-detail-info]"),
							open: rect("a[aria-label='打开作品页面']"),
							titleFontSize: title
								? Number.parseFloat(
										getComputedStyle(title).fontSize,
									)
								: 0,
						};
					});

					// 页面整体不滚动，左右两栏填满视口
					expect(layout.scrollWidth).toBeLessThanOrEqual(
						layout.innerWidth + 1,
					);
					expect(layout.scrollHeight).toBeLessThanOrEqual(
						layout.innerHeight + 1,
					);
					expect(layout.root?.width ?? 0).toBeGreaterThanOrEqual(
						layout.innerWidth - 1,
					);
					expect(layout.media, "媒体列应渲染").not.toBeNull();
					expect(layout.info, "信息列应渲染").not.toBeNull();
					expect((layout.media as Box).x).toBeLessThan(
						(layout.info as Box).x,
					);
					expect(
						(layout.media as Box).y + (layout.media as Box).height,
					).toBeLessThanOrEqual(layout.innerHeight + 1);

					// 链接入口常驻可点、指向作品页并在新标签打开
					const link = page.locator("a[aria-label='打开作品页面']");
					await expect(link).toBeVisible();
					await expect(link).toHaveAttribute("href", DEMO_A);
					await expect(link).toHaveAttribute("target", "_blank");
					await expect(link).toHaveAttribute("rel", /noopener/);

					// 既有的「来源项目 / 来源活动」入口必须保留（QA 合同依赖）
					await expect(
						page.getByTestId("community-origin-project"),
					).toHaveAttribute("href", /^\/projects\//);
					await expect(
						page.getByTestId("community-origin-event"),
					).toHaveAttribute("href", /^\/events\//);

					expect(layout.titleFontSize).toBeGreaterThan(0);
					titleFontSizes.set(viewport.name, layout.titleFontSize);
					expect(
						consoleErrors.filter((text) => /hydrat/i.test(text)),
						"不应有 hydration 报错",
					).toEqual([]);
					await page.screenshot({
						path: path.join(EV, `detail-${viewport.name}-A.png`),
					});
				});
			}

			test("详情页字号随视口宽度等比放大", () => {
				const at1080p = titleFontSizes.get("1920x1080");
				const at720p = titleFontSizes.get("1280x720");
				const at1440p = titleFontSizes.get("2560x1440");
				expect(at1080p).toBeTruthy();
				if (!at1080p || !at720p || !at1440p) return;
				// 1280/1920 = 0.667，2560/1920 = 1.333
				expect(Math.abs(at720p / at1080p - 2 / 3)).toBeLessThan(0.04);
				expect(Math.abs(at1440p / at1080p - 4 / 3)).toBeLessThan(0.07);
			});

			test("手机 390×844：媒体在最前、投屏模式入口可用、链接入口常驻", async ({
				page,
			}) => {
				await page.setViewportSize({ width: 390, height: 844 });
				await page.goto(detailPath(state.submissionAId));
				await expect(page.locator("[data-detail-root]")).toBeVisible({
					timeout: 30000,
				});
				await page.waitForLoadState("networkidle");

				const mediaY = (
					await page.locator("[data-detail-media]").boundingBox()
				)?.y;
				const infoY = (
					await page.locator("[data-detail-info]").boundingBox()
				)?.y;
				expect(mediaY).toBeDefined();
				expect(infoY).toBeDefined();
				expect(mediaY as number, "媒体应排在作品信息之前").toBeLessThan(
					infoY as number,
				);

				const slidesLink = page.getByLabel("投屏模式");
				await expect(slidesLink).toBeVisible();
				await expect(slidesLink).toHaveAttribute(
					"href",
					/\/submissions\/slides/,
				);

				const link = page.locator("a[aria-label='打开作品页面']");
				await expect(link).toBeVisible();
				await expect(link).toHaveAttribute("href", DEMO_A);

				const overflow = await page.evaluate(
					() =>
						document.documentElement.scrollWidth -
						window.innerWidth,
				);
				expect(overflow, "手机不应出现横向滚动").toBeLessThanOrEqual(1);
				await page.screenshot({
					path: path.join(EV, "detail-390x844-A.png"),
					fullPage: true,
				});
			});

			test("链接入口：图片类画面可点，视频不跳转", async ({
				page,
				context,
			}) => {
				await context.route(`https://${DEMO_HOST}/**`, (route) =>
					route.fulfill({
						status: 200,
						contentType: "text/html",
						body: "<!doctype html><title>demo work b</title><h1>作品页面</h1>",
					}),
				);
				await page.setViewportSize({ width: 1920, height: 1080 });

				// B 的主媒体是封面图：点画面本身打开作品页
				await page.goto(detailPath(state.submissionBId));
				await expect(page.locator("[data-detail-root]")).toBeVisible({
					timeout: 30000,
				});
				const media = page.locator("[data-detail-media] img").first();
				const box = await media.boundingBox();
				if (!box) throw new Error("详情页主媒体不可见");
				const [popup] = await Promise.all([
					context.waitForEvent("page"),
					page.mouse.click(
						box.x + box.width / 2,
						box.y + box.height / 2,
					),
				]);
				await popup.waitForLoadState("domcontentloaded");
				expect(popup.url()).toBe(DEMO_B);
				await popup.close();

				// A 的主媒体是视频：点画面不跳转（避免误触离开）
				await page.goto(detailPath(state.submissionAId));
				await expect(page.locator("[data-detail-root]")).toBeVisible({
					timeout: 30000,
				});
				const video = page.locator("[data-detail-media] video").first();
				const videoBox = await video.boundingBox();
				if (!videoBox) throw new Error("详情页视频不可见");
				let opened = false;
				context.on("page", () => {
					opened = true;
				});
				await page.mouse.click(
					videoBox.x + videoBox.width / 2,
					videoBox.y + videoBox.height / 2,
				);
				await page.waitForTimeout(800);
				expect(opened, "视频不应绑定点击跳转").toBe(false);
			});

			function collectDetailConsoleErrors(page: Page): string[] {
				const errors: string[] = [];
				page.on("console", (message) => {
					if (message.type() === "error") errors.push(message.text());
				});
				page.on("pageerror", (error) => errors.push(error.message));
				return errors;
			}
		});

		test.describe("提交表单与组织者", () => {
			const newFormPath = () =>
				`/events/${state.eventId}/submissions/new`;

			/** 模拟没有屏幕共享接口的环境（iOS Safari、微信内置浏览器） */
			const withoutScreenCapture = (page: Page) =>
				page.addInitScript(() => {
					Object.defineProperty(Navigator.prototype, "mediaDevices", {
						configurable: true,
						get: () => undefined,
					});
				});

			async function openNewForm(
				page: Page,
				name: string,
				demoUrl: string,
			) {
				await page.goto(newFormPath());
				const submit = page.getByRole("button", { name: "提交作品" });
				await expect(submit).toBeVisible({ timeout: 30000 });
				// 表单是服务端渲染的，比水合早：水合前填的值会被受控输入重置
				// （WebKit / iPhone 模拟下开发模式水合明显更慢），等水合完成再填
				await page.waitForLoadState("networkidle");
				await page.getByLabel("作品名称").fill(name);
				await expect(page.getByLabel("作品名称")).toHaveValue(name);
				await page.getByLabel("项目链接").fill(demoUrl);
				return submit;
			}

			test("不支持截取的环境：只显示上传入口，上传的截图随作品保存", async ({
				page,
				request,
			}) => {
				await withoutScreenCapture(page);
				await uiLogin(page, state.participantA as Creds);
				const demoUrl = `https://${DEMO_HOST}/u1`;
				const submit = await openNewForm(page, NAME_U1, demoUrl);
				await expect(
					page.getByRole("button", { name: "一键截取页面快照" }),
				).toHaveCount(0);

				const input = page.locator(
					"input[data-testid=page-snapshot-input]",
				);
				await expect(input).toBeAttached();
				// 非图片文件被拒并说明原因
				await input.setInputFiles({
					name: "notes.txt",
					mimeType: "text/plain",
					buffer: Buffer.from("not an image"),
				});
				await expect(page.getByText("请上传图片文件")).toBeVisible();
				await expect(page.getByRole("dialog")).toHaveCount(0);

				// 合法图片先预览确认，确认后才成为快照
				await input.setInputFiles({
					name: "page.png",
					mimeType: "image/png",
					buffer: snapshotLikePng(),
				});
				const dialog = page.getByRole("dialog");
				await expect(dialog.getByText("使用这张快照？")).toBeVisible();
				await expect(dialog.getByAltText("快照预览")).toBeVisible();
				await dialog
					.getByRole("button", { name: "使用这张快照" })
					.click();
				const card = page.locator("[data-testid=page-snapshot-card]");
				await expect(card).toBeVisible();
				await expect(card).toContainText("上传于");

				await submit.click();
				await page.waitForURL(`/events/${state.eventId}/submissions`, {
					timeout: 30000,
				});

				const created = await findSubmissionByName(
					request,
					state.organizerCookie,
					state.eventId,
					NAME_U1,
				);
				state.submissionU1Id = created.id;
				expect(created.demoUrl).toBe(demoUrl);
				const snapshot = created.pageSnapshot;
				expect(snapshot, "快照应随作品保存").not.toBeNull();
				if (!snapshot) return;
				expect(snapshot.source).toBe("upload");
				expect(snapshot.capturedAt).toBeTruthy();
				expect(String(snapshot.url)).toContain("/page-snapshot/");
				const response = await request.get(absoluteUrl(snapshot.url));
				expect(response.status(), "快照应能公开访问").toBe(200);
				expect(response.headers()["content-type"] ?? "").toContain(
					"image/",
				);
			});

			test("在快照区域粘贴系统截图：识别为快照并进入确认", async ({
				page,
			}) => {
				await withoutScreenCapture(page);
				await uiLogin(page, state.participantA as Creds);
				await openNewForm(page, NAME_U1P, `https://${DEMO_HOST}/u1p`);

				// 焦点落在快照区域后粘贴（点击区域会直接打开文件选择框，故用聚焦）
				await page
					.getByRole("button", { name: "上传、拖拽或粘贴截图" })
					.focus();
				await page.evaluate(
					(base64) => {
						const bytes = Uint8Array.from(atob(base64), (char) =>
							char.charCodeAt(0),
						);
						const file = new File([bytes], "pasted.png", {
							type: "image/png",
						});
						const dataTransfer = new DataTransfer();
						dataTransfer.items.add(file);
						const target = document.activeElement ?? document.body;
						target.dispatchEvent(
							new ClipboardEvent("paste", {
								clipboardData: dataTransfer,
								bubbles: true,
								cancelable: true,
							}),
						);
					},
					solidPng([20, 160, 90]).toString("base64"),
				);

				const dialog = page.getByRole("dialog");
				await expect(dialog.getByText("使用这张快照？")).toBeVisible();
				await dialog.getByRole("button", { name: "重新选择" }).click();
				// 「重新选择」打开系统文件选择框；在无头环境里直接选文件继续
				await page
					.locator("input[data-testid=page-snapshot-input]")
					.setInputFiles({
						name: "replaced.png",
						mimeType: "image/png",
						buffer: snapshotLikePng(),
					});
				await dialog
					.getByRole("button", { name: "使用这张快照" })
					.click();
				await expect(
					page.locator("[data-testid=page-snapshot-card]"),
				).toBeVisible();
			});

			test("编辑作品：显示已有快照，移除后保存即删除", async ({
				page,
				request,
			}) => {
				await withoutScreenCapture(page);
				await uiLogin(page, state.participantA as Creds);
				await page.goto(
					`/events/${state.eventId}/submissions/${state.submissionU1Id}/edit`,
				);
				const card = page.locator("[data-testid=page-snapshot-card]");
				await expect(card).toBeVisible({ timeout: 30000 });
				await expect(card).toContainText("上传于");
				await card.getByRole("button", { name: "移除" }).click();
				await expect(card).toHaveCount(0);

				await page.getByRole("button", { name: "保存修改" }).click();
				await page.waitForURL(`/events/${state.eventId}/submissions`, {
					timeout: 30000,
				});
				const updated = await findSubmissionByName(
					request,
					state.organizerCookie,
					state.eventId,
					NAME_U1,
				);
				expect(updated.pageSnapshot, "移除后快照应删除").toBeNull();
			});

			test("组织者在作品管理页重截与移除快照", async ({
				page,
				request,
			}) => {
				// 先把 B 审核通过：组织者重截/移除快照不得把作品打回待审
				const reviewed = await call(
					request,
					"PUT",
					`/api/submissions/${state.submissionBId}/review`,
					state.organizerCookie,
					{ status: "APPROVED" },
				);
				expect(
					reviewed.status,
					`审核通过: ${JSON.stringify(reviewed.body).slice(0, 200)}`,
				).toBe(200);

				await uiLogin(page, state.organizer as Creds);
				await page.goto(`/events/${state.eventId}/manage#submissions`);
				// 桌面是表格行，手机（iPhone 模拟）是卡片：按「离作品名最近、且含
				// 网页快照按钮的容器」定位，两种版式都适用；两套版式同时在 DOM 里，
				// 只取当前可见的那一个
				const snapshotAction = page
					.locator(
						`xpath=//*[text()[contains(., '${NAME_B}')]]/ancestor::*[.//button[normalize-space()='网页快照']][1]//button[normalize-space()='网页快照']`,
					)
					.filter({ visible: true })
					.first();
				await expect(snapshotAction).toBeVisible({ timeout: 30000 });

				// 组织者给作品 B 换一张快照：上传新画面并确认
				await snapshotAction.click();
				const dialog = page.getByRole("dialog", { name: "网页快照" });
				await expect(dialog).toBeVisible();
				await dialog
					.locator("input[data-testid=page-snapshot-input]")
					.setInputFiles({
						name: "by-organizer.png",
						mimeType: "image/png",
						buffer: solidPng([120, 60, 20], 900),
					});
				await page
					.getByRole("dialog")
					.filter({ hasText: "使用这张快照？" })
					.getByRole("button", { name: "使用这张快照" })
					.click();
				await expect(page.getByText("网页快照已更新")).toBeVisible();
				const replaced = await listSubmissions(
					request,
					state.organizerCookie,
					state.eventId,
				);
				const submissionB = replaced.find(
					(submission) => submission.id === state.submissionBId,
				);
				expect(submissionB?.pageSnapshot).toMatchObject({
					source: "upload",
				});
				expect(submissionB?.status, "重截快照不得改变审核状态").toBe(
					"APPROVED",
				);

				// 再打开：显示缩略图，可移除
				await snapshotAction.click();
				await expect(
					page
						.getByRole("dialog", { name: "网页快照" })
						.locator("[data-testid=page-snapshot-card]"),
				).toBeVisible();
				await page
					.getByRole("dialog", { name: "网页快照" })
					// 快照卡片本身也是 role=button（可聚焦、可拖拽），名字里含「移除」，要精确匹配
					.getByRole("button", { name: "移除", exact: true })
					.click();
				// 组织者移除是不可恢复的操作，需要二次确认
				await page.getByRole("button", { name: "确认移除" }).click();
				await expect(page.getByText("网页快照已移除")).toBeVisible();
				const removed = await listSubmissions(
					request,
					state.organizerCookie,
					state.eventId,
				);
				expect(
					removed.find(
						(submission) => submission.id === state.submissionBId,
					)?.pageSnapshot ?? null,
				).toBeNull();
				expect(
					removed.find(
						(submission) => submission.id === state.submissionBId,
					)?.status,
					"移除快照不得改变审核状态",
				).toBe("APPROVED");
			});
		});

		test("非 http/https 的作品链接：服务端拒收，或页面不渲染成入口", async ({
			page,
			request,
		}) => {
			expect(
				state.unsafeLinkStatus,
				"带 javascript: 链接的投稿应有明确结果",
			).toBeGreaterThan(0);
			if (state.unsafeLinkStatus >= 400) {
				// 服务端直接拒收危险协议，同样满足要求
				return;
			}
			const unsafe = await listSubmissions(
				request,
				state.organizerCookie,
				state.eventId,
			);
			const submissionC = unsafe.find(
				(submission) => submission.name === NAME_C,
			);
			expect(submissionC, "应能查到带危险链接的作品").toBeTruthy();
			if (!submissionC) return;
			expect(submissionC.id).not.toBe("");
			expect(submissionC.demoUrl).toBe(UNSAFE_URL);

			await page.setViewportSize({ width: 1920, height: 1080 });
			await page.goto(
				`/events/${state.eventId}/submissions/${submissionC.id}`,
			);
			await expect(page.locator("[data-detail-root]")).toBeVisible({
				timeout: 30000,
			});
			await expect(
				page.locator("a[aria-label='打开作品页面']"),
			).toHaveCount(0);
			expect(
				await page.locator("a[href^='javascript:']").count(),
				"页面上不应有 javascript: 链接",
			).toBe(0);

			await page.goto(`/events/${state.eventId}/submissions/slides`);
			await expect(page.locator("[data-testid=slide-qr]")).toBeVisible({
				timeout: 30000,
			});
			for (let step = 0; step < 10; step++) {
				if (
					(
						(await page
							.locator("[data-slide-canvas] h1")
							.textContent()) ?? ""
					).includes(NAME_C)
				) {
					break;
				}
				await page.keyboard.press("ArrowRight");
				await page.waitForTimeout(250);
			}
			await expect(page.locator("[data-slide-canvas] h1")).toContainText(
				NAME_C,
			);
			await expect(
				page.locator("a[aria-label='打开作品页面']"),
			).toHaveCount(0);
			expect(await page.locator("a[href^='javascript:']").count()).toBe(
				0,
			);
		});
	});
