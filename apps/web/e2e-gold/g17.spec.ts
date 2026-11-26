/**
 * G17 · 首页跨域入口与普通点赞（core-cases.json G17 · PUBLIC 域）
 *
 * - TC-G17-01：访客首页跨域入口（桌面+移动）：活动卡导航 → 活动详情；
 *   作品墙卡 href 语义；移动 390×844 水平溢出巡检（V04）+ 底部 TabBar。
 * - TC-G17-02：普通点赞（project like，独立于作品投票数据）：
 *   匿名 401 → 真实 UI 点击 200 落行 likeCount+1 → 刷新持久 → 重复 409
 *   （API 复核）→ 撤销恢复 → project_vote 全程零写入。
 *
 * 证据：evidence/RUN-20261124-B4FINAL/PUBLIC/G17/<sha>/<device>/
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { type Page, expect, test } from "@playwright/test";
import {
	DESKTOP,
	MOBILE,
	NetRecorder,
	apiLogin,
	apiSignup,
	db,
	dbRows,
	expectApi,
	loginViaUI,
} from "./helpers";

const DESK = "desktop" as const;
const MOB = "mobile" as const;
type Device = "desktop" | "mobile";

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8995";
const EVID_ROOT =
	"/Users/haizhao/project/haizhao/COMMUNITY-PRODUCT-MAP/evidence/" +
	(process.env.E2E_EVID_RUN ?? "RUN-20261124-B4FINAL");
const SHA = process.env.E2E_SHA ?? "8455f750ebe88c448c5fc18e29fb2036ebcb8420";

function caseDir(domain: string, caseId: string): string {
	// 纯 API 用例无 shot() 调用也直接 writeFileSync notes.json，目录需幂等创建
	const dir = path.join(EVID_ROOT, domain, caseId, SHA);
	mkdirSync(dir, { recursive: true });
	return dir;
}

async function shot(
	page: Page,
	domain: string,
	caseId: string,
	step: string,
	device: Device,
	fullPage = false,
) {
	const dir = path.join(caseDir(domain, caseId), device);
	mkdirSync(dir, { recursive: true });
	await page.screenshot({
		path: path.join(dir, `${step}.png`),
		fullPage,
	});
	return `${domain}/${caseId}/${SHA}/${device}/${step}.png`;
}

// ---------- 账号（g17- 前缀） ----------

const G17 = {
	a: {
		email: "g17-a@example.com",
		password: "Gold17A-2026Pass!",
		name: "黄金十七参与者A",
	},
	b: {
		email: "g17-b@example.com",
		password: "Gold17B-2026Pass!",
		name: "黄金十七参与者B",
	},
} as const;

function uidOf(key: keyof typeof G17): string {
	const rows = dbRows(
		`SELECT id FROM "user" WHERE email = '${G17[key].email}';`,
	);
	if (!rows[0]) throw new Error(`user ${key} not found`);
	return rows[0][0];
}

async function ensureReady(request: any, key: keyof typeof G17) {
	const exists =
		db(`SELECT count(*) FROM "user" WHERE email = '${G17[key].email}';`) ===
		"1";
	if (!exists) {
		const st = await apiSignup(request, G17[key]);
		if (st !== 200 && st !== 422) {
			throw new Error(`[FIXTURE-API] signup ${key} HTTP ${st}`);
		}
	}
	await apiLogin(request, G17[key]);
}

// ---------- fixture：project（真实 POST /api/projects） ----------

const PROJECT_TITLE = "G17 点赞链被测作品";

interface G17Project {
	id: string;
	shortId: string | null;
}

async function ensureProject(request: any): Promise<G17Project> {
	const rows = dbRows(
		`SELECT id, "shortId" FROM "project" WHERE title = '${PROJECT_TITLE}' ORDER BY "createdAt" DESC LIMIT 1;`,
	);
	if (rows[0]) {
		return { id: rows[0][0], shortId: rows[0][1] || null };
	}
	// 关键字段齐 → calculateProjectCompletion 判 isComplete=true（可被点赞前置）。
	// screenshots 为任意字符串即可：图片内容审核默认关闭（isImageModerationDisabled 默认 true）。
	const res = await request.post(`${BASE}/api/projects`, {
		headers: { Origin: BASE },
		data: {
			title: PROJECT_TITLE,
			subtitle: "G17 普通点赞链 fixture 作品一句话简介",
			description:
				"<p>G17 点赞链被测作品：验证普通点赞独立于作品投票数据的 fixture 描述。</p>",
			url: "https://example.com/g17-fixture-demo",
			screenshots: ["/g17-fixture/cover.svg"],
			projectTags: ["g17-fixture"],
			stage: "COMPLETED",
			milestones: [],
			featured: false,
		},
	});
	if (!res.ok()) {
		throw new Error(
			`[FIXTURE-API] 建作品失败 HTTP ${res.status()}: ${await res.text()}`,
		);
	}
	const body = await res.json();
	const proj = body?.data ?? body;
	const row = dbRows(
		`SELECT id, "shortId" FROM "project" WHERE title = '${PROJECT_TITLE}' ORDER BY "createdAt" DESC LIMIT 1;`,
	);
	if (!row[0]) throw new Error("[FIXTURE-API] 建作品后 DB 查无行");
	return { id: row[0][0], shortId: row[0][1] || null };
}

function likeRowOf(projectId: string, userId: string): string {
	return db(
		`SELECT count(*) FROM "project_like" WHERE "projectId" = '${projectId}' AND "userId" = '${userId}';`,
	);
}

function likeCountOf(projectId: string): number {
	return Number(
		db(`SELECT "likeCount" FROM "project" WHERE id = '${projectId}';`),
	);
}

function voteCountOf(projectId: string): number {
	return Number(
		db(
			`SELECT count(*) FROM "project_vote" WHERE "projectId" = '${projectId}';`,
		),
	);
}

// ---------- TC-G17-01 · 首页跨域入口（访客 · 桌面+移动） ----------

test.describe("G17 首页跨域入口与普通点赞", () => {
	test("TC-G17-01 · 首页活动卡导航（桌面+移动）与作品墙语义", async ({
		page,
		browser,
	}) => {
		test.setTimeout(240000);
		const domain = "PUBLIC";
		const caseId = "G17-01";
		const notes: Record<string, unknown> = {};

		// ---- 访客桌面首页：真实 SSR 读取路径 ----
		await page.setViewportSize(DESKTOP);
		await page.goto(`${BASE}/`);
		await page.waitForSelector("text=近期活动", { timeout: 30000 });

		// 活动卡跨域入口：存在 → 点击 → 活动详情
		const eventCards = page.locator('a[href^="/events/"]');
		const cardCount = await eventCards.count();
		expect(cardCount).toBeGreaterThanOrEqual(1);
		const firstHref = await eventCards.first().getAttribute("href");
		notes["firstEventCardHref"] = firstHref;
		await shot(page, domain, caseId, "01-home-desktop", DESK, true);

		await eventCards.first().click();
		await page.waitForURL(/\/events\/[^/]+/, { timeout: 30000 });
		const detailUrl = page.url();
		notes["navigatedTo"] = detailUrl;
		// 详情页真实渲染（H1 标题 + 报名区锚点）
		await expect(page.locator("h1").first()).toContainText(/\S/, {
			timeout: 30000,
		});
		await shot(page, domain, caseId, "02-event-detail-from-home", DESK);

		// ---- 作品墙卡语义（渲染则断言 submission 详情链接；记录式） ----
		const wallVisible = await page
			.locator("text=作品墙")
			.first()
			.isVisible()
			.catch(() => false);
		notes["wallOnEventPage"] = wallVisible;
		await page.goBack({ waitUntil: "domcontentloaded" });
		await page.waitForSelector("text=近期活动", { timeout: 30000 });
		const wallCards = page.locator('a[href*="/submissions/"]');
		const wallCount = await wallCards.count();
		if (wallCount > 0) {
			const wallHref = await wallCards.first().getAttribute("href");
			expect(wallHref).toMatch(/^\/events\/[^/]+\/submissions\/[^/]+$/);
			notes["wallCardHref"] = wallHref;
		} else {
			notes["wallCardHref"] = {
				skipped: "本数据态下作品墙无卡",
				note: "墙卡只在候选活动有合规作品时渲染",
			};
		}
		await shot(page, domain, caseId, "03-home-wall", DESK);

		// ---- 访客移动首页：390×844 + V04 水平溢出巡检 + 底部 TabBar ----
		const mctx = await browser.newContext({
			isMobile: true,
			hasTouch: true,
			viewport: MOBILE,
		});
		const mp = await mctx.newPage();
		await mp.goto(`${BASE}/`);
		await mp.waitForSelector("text=近期活动", { timeout: 30000 });
		await mp.waitForTimeout(600);
		const overflow = await mp.evaluate(() => ({
			scrollWidth: document.documentElement.scrollWidth,
			clientWidth: document.documentElement.clientWidth,
		}));
		expect(overflow.scrollWidth).toBeLessThanOrEqual(
			overflow.clientWidth + 2,
		);
		notes["mobileOverflow"] = overflow;
		await shot(mp, domain, caseId, "04-home-mobile", MOB);

		// 移动活动卡导航复测
		await mp.locator('a[href^="/events/"]').first().click();
		await mp.waitForURL(/\/events\/[^/]+/, { timeout: 30000 });
		notes["mobileNavigatedTo"] = mp.url();
		await shot(mp, domain, caseId, "05-event-detail-mobile", MOB, true);

		await mctx.close();
		writeFileSync(
			path.join(caseDir(domain, caseId), "notes.json"),
			JSON.stringify(notes, null, 2),
		);
	});

	// ---------- TC-G17-02 · 普通点赞链（独立于作品投票数据） ----------

	test("TC-G17-02 · project 点赞（匿名401/UI点赞/刷新持久/重复409/撤销/投票独立）", async ({
		page,
		request,
		browser,
	}) => {
		test.setTimeout(300000);
		const domain = "PUBLIC";
		const caseId = "G17-02";
		const notes: Record<string, unknown> = {};

		await ensureReady(request, "a");
		await ensureReady(request, "b");
		const proj = await ensureProject(request);
		notes["project"] = proj;

		// 前置自愈：清掉此前失败轮次残留赞（真实 DELETE 端点）
		for (const key of ["a", "b"] as const) {
			if (likeRowOf(proj.id, uidOf(key)) !== "0") {
				await apiLogin(request, G17[key]);
				await request.delete(`${BASE}/api/projects/${proj.id}/like`, {
					headers: { Origin: BASE },
				});
			}
		}
		// 前置自愈：likeCount 对齐真实行数
		const baseCount = likeCountOf(proj.id);
		notes["likeCountAtStart"] = baseCount;

		// ---- 匿名点赞 → 401（独立 context，无 cookie） ----
		const anon = await browser.newContext();
		const anonStatus = await anon.request.post(
			`${BASE}/api/projects/${proj.id}/like`,
			{ headers: { Origin: BASE }, data: {} },
		);
		expect(anonStatus.status()).toBe(401);
		notes["anonLike"] = 401;
		await anon.close();

		// ---- UI 点赞：a 登录 → 详情页 → 点击 → POST 200 + likeCount+1 ----
		await apiLogin(request, G17.a);
		// request cookie 与 page 浏览器上下文不共享（G9 同坑）：UI 点击前必须真实 UI 登录，
		// 否则匿名点赞被踢到登录页、POST /like 从未发出
		await loginViaUI(page, G17.a);
		const detailPath = `/projects/${proj.shortId || proj.id}`;
		await page.setViewportSize(DESKTOP);
		await page.goto(`${BASE}${detailPath}`);
		await page.waitForLoadState("domcontentloaded");

		// 详情页点赞按钮：HeartIcon + 计数文本（无 aria-label，按计数文本定位）
		const likeBtn = page
			.locator("button")
			.filter({ hasText: /^\s*\d+\s*$/ })
			.first();
		await likeBtn.waitFor({ state: "visible", timeout: 30000 });
		const beforeText = (await likeBtn.innerText()).trim();
		await shot(page, domain, caseId, "01-detail-before-like", DESK);

		const rec = new NetRecorder();
		rec.attach(page);
		await likeBtn.click();
		// 详情页 ProjectActions 传 projectId={project.id}：前端点赞 fetch 统一发
		// CUID（路由 id/shortId 双匹配是后端宽容），断言对准实际请求路径
		await expectApi(
			page,
			rec,
			`/api/projects/${proj.id}/like`,
			200,
			"POST",
		);
		await expect(likeBtn).toHaveText(String(Number(beforeText) + 1), {
			timeout: 15000,
		});
		await shot(page, domain, caseId, "02-detail-liked", DESK);

		// DB 实证：project_like 落行 + likeCount+1
		expect(likeRowOf(proj.id, uidOf("a"))).toBe("1");
		expect(likeCountOf(proj.id)).toBe(baseCount + 1);
		notes["afterLike"] = { rows: 1, likeCount: likeCountOf(proj.id) };

		// 刷新：点赞持久
		await page.reload({ waitUntil: "domcontentloaded" });
		const likeBtn2 = page
			.locator("button")
			.filter({ hasText: /^\s*\d+\s*$/ })
			.first();
		await likeBtn2.waitFor({ state: "visible", timeout: 30000 });
		await expect(likeBtn2).toHaveText(String(Number(beforeText) + 1));
		await shot(page, domain, caseId, "03-liked-after-reload", DESK);

		// ---- API 复核：重复点赞 → 409 Already liked ----
		const dup = await request.post(`${BASE}/api/projects/${proj.id}/like`, {
			headers: { Origin: BASE },
			data: {},
		});
		expect(dup.status()).toBe(409);
		notes["dupLike"] = { status: 409, body: await dup.json() };

		// ---- b 点赞 → 行=2 ----
		await apiLogin(request, G17.b);
		const bLike = await request.post(
			`${BASE}/api/projects/${proj.id}/like`,
			{ headers: { Origin: BASE }, data: {} },
		);
		expect(bLike.status()).toBe(200);
		expect(likeRowOf(proj.id, uidOf("b"))).toBe("1");
		expect(likeCountOf(proj.id)).toBe(baseCount + 2);
		notes["afterBLike"] = { rows: 2, likeCount: likeCountOf(proj.id) };

		// ---- 不存在作品 → 404 ----
		const nf = await request.post(
			`${BASE}/api/projects/nonexistent-g17-id/like`,
			{ headers: { Origin: BASE }, data: {} },
		);
		expect(nf.status()).toBe(404);
		notes["notFound"] = 404;

		// ---- UI 撤销 → 计数复原 ----
		await page.getByRole("button", { name: /.*/ }).first(); // 保持 page 活跃
		await page.goto(`${BASE}${detailPath}`, {
			waitUntil: "domcontentloaded",
		});
		const likeBtn3 = page
			.locator("button")
			.filter({ hasText: /^\s*\d+\s*$/ })
			.first();
		await likeBtn3.waitFor({ state: "visible", timeout: 30000 });
		const recU = new NetRecorder();
		recU.attach(page);
		// reload 后需等 hydration 完成，否则 click 时 React onClick 未挂载、不发请求
		await page.waitForLoadState("networkidle");
		await likeBtn3.click(); // a 已赞 → 撤销（前端统一发 CUID，同 POST 断言口径）
		await expectApi(
			page,
			recU,
			`/api/projects/${proj.id}/like`,
			200,
			"DELETE",
		);
		await expect(likeBtn3).toHaveText(String(Number(beforeText) + 1), {
			timeout: 15000,
		});
		await shot(page, domain, caseId, "04-detail-unliked", DESK);

		// 撤销后 DB：a 行删、b 行留、likeCount 对齐
		expect(likeRowOf(proj.id, uidOf("a"))).toBe("0");
		expect(likeRowOf(proj.id, uidOf("b"))).toBe("1");
		expect(likeCountOf(proj.id)).toBe(baseCount + 1);
		notes["afterUnlike"] = {
			aRow: 0,
			bRow: 1,
			likeCount: likeCountOf(proj.id),
		};

		// ---- 独立性终检：普通点赞全程未触碰作品投票数据 ----
		expect(voteCountOf(proj.id)).toBe(0);
		notes["projectVoteRows"] = 0;

		// 清理 b 残留赞（保持 fixture 干净，供重跑）
		await request.delete(`${BASE}/api/projects/${proj.id}/like`, {
			headers: { Origin: BASE },
		});

		writeFileSync(
			path.join(caseDir(domain, caseId), "notes.json"),
			JSON.stringify(notes, null, 2),
		);
	});
});
