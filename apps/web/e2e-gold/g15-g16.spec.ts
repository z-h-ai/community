/**
 * G15/G16 · 移动三 Tab 互斥与资料编辑回显（core-cases.json G15/G16）
 *
 * - TC-G15-01：移动 390×844 底部 TabBar 三 Tab 互斥（SHELL-NAV-01a 红线）：
 *   「首页」仅在站首页亮起；栏目页高亮由顶部 MobileCategoryNav 承接，底部
 *   不再承载栏目高亮；任一时刻 aria-current="page" 至多 1 个；/events 页
 *   V04 水平溢出巡检。
 * - TC-G16-01：资料编辑回显（/me/edit → 「完善档案」弹窗 → bio 编辑 →
 *   POST /api/profile/update → reload 回显 → DB 终读）。头像 S3 上传链路
 *   （POST /uploads/signed-upload-url → S3 PUT → 回写）本轮未覆盖，
 *   notes 记 BLOCKED（部分覆盖引用 ACCOUNT-008 B3 证据）。
 *
 * 证据：evidence/RUN-20261124-B4FINAL/{PUBLIC/G15, ACCOUNT/G16}/<sha>/<device>/
 */
import { writeFileSync } from "node:fs";
import path from "node:path";
import { type Page, expect, test } from "@playwright/test";
import {
	DESKTOP,
	MOBILE,
	NetRecorder,
	apiSignup,
	db,
	dbRows,
	expectApi,
	loginViaUI,
} from "./helpers";

const DESK = "desktop" as const;
const MOB = "mobile" as const;

const BASE = process.env.E2E_BASE_URL ?? "http://127.0.0.1:8995";
const EVID_ROOT =
	"/Users/haizhao/project/haizhao/COMMUNITY-PRODUCT-MAP/evidence/" +
	(process.env.E2E_EVID_RUN ?? "RUN-20261124-B4FINAL");
const SHA = process.env.E2E_SHA ?? "8455f750ebe88c448c5fc18e29fb2036ebcb8420";

function caseDir(domain: string, caseId: string): string {
	return path.join(EVID_ROOT, domain, caseId, SHA);
}

async function shot(
	page: Page,
	domain: string,
	caseId: string,
	step: string,
	device: "desktop" | "mobile",
	fullPage = false,
) {
	const dir = path.join(caseDir(domain, caseId), device);
	await page.screenshot({ path: path.join(dir, `${step}.png`), fullPage });
	return `${domain}/${caseId}/${SHA}/${device}/${step}.png`;
}

// ---------- G15 · 移动三 Tab 互斥（访客态：首页/活动/登录） ----------

test("TC-G15-01 · 移动 TabBar 三 Tab 互斥（SHELL-NAV-01a）+ /events 溢出巡检", async ({
	page,
	browser,
}) => {
	test.setTimeout(240000);
	const domain = "PUBLIC";
	const caseId = "G15";
	const notes: Record<string, unknown> = {};

	const mctx = await browser.newContext({
		isMobile: true,
		hasTouch: true,
		viewport: MOBILE,
	});
	const mp = await mctx.newPage();

	// TabBar 语义（TabBar.tsx）：nav[aria-label=社区]（i18n tab_nav.groupCommunity），
	// 选中 tab aria-current="page"；访客 tabs = 首页(/)/活动(/events)/登录(/auth/login)。
	// TopBar 桌面 nav 同 aria-label（两者都常驻 DOM、移动视口靠 CSS 互斥），
	// 按 TabBar 特有 fixed.bottom-0 类区分
	const tabBar = mp.locator('nav[aria-label="社区"].fixed.bottom-0');
	const homeTab = tabBar.locator('a[href="/"]').first();
	const eventsTab = tabBar.locator('a[href="/events"]').first();

	// ---- 站首页：仅「首页」亮 ----
	await mp.goto(`${BASE}/`);
	await mp.waitForSelector("text=近期活动", { timeout: 30000 });
	await tabBar.waitFor({ state: "visible", timeout: 30000 });
	await expect(homeTab).toHaveAttribute("aria-current", "page");
	expect(await tabBar.locator('a[aria-current="page"]').count()).toBe(1);
	notes["homeActive"] = "首页 tab aria-current=page，计数=1";
	await shot(mp, domain, caseId, "01-mobile-home", MOB);

	// ---- 点「活动」→ /events：「活动」亮、首页灭，计数仍=1（互斥核心） ----
	await eventsTab.click();
	await mp.waitForURL(/\/events\/?$/, { timeout: 30000 });
	await expect(eventsTab).toHaveAttribute("aria-current", "page");
	const homeAttr = await homeTab.getAttribute("aria-current");
	expect(homeAttr).toBeNull();
	expect(await tabBar.locator('a[aria-current="page"]').count()).toBe(1);
	notes["eventsActive"] = {
		url: mp.url(),
		assert: "活动亮 + 首页灭 + aria-current 计数=1",
	};

	// V04 水平溢出巡检（栏目页）
	await mp.waitForTimeout(600);
	const overflow = await mp.evaluate(() => ({
		scrollWidth: document.documentElement.scrollWidth,
		clientWidth: document.documentElement.clientWidth,
	}));
	expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth + 2);
	notes["eventsOverflow"] = overflow;
	await shot(mp, domain, caseId, "02-mobile-events", MOB, true);

	// ---- 点「首页」→ 回 /：「首页」复亮 ----
	await homeTab.click();
	await mp.waitForURL(
		new RegExp(`${BASE.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/?$`),
		{
			timeout: 30000,
		},
	);
	await expect(homeTab).toHaveAttribute("aria-current", "page");
	expect(await tabBar.locator('a[aria-current="page"]').count()).toBe(1);
	notes["backHome"] = "首页复亮，互斥保持";

	notes["shellNav01a"] =
		"三 Tab 互斥：任一时刻 aria-current=page 恰 1 个；首页特判仅站首页亮（TabBar.tsx isTabActive）";
	await mctx.close();

	writeFileSync(
		path.join(caseDir(domain, caseId), "notes.json"),
		JSON.stringify(notes, null, 2),
	);
});

// ---------- G16 · 资料编辑回显（ACCOUNT 域） ----------

const G16 = {
	email: "g16-user@example.com",
	password: "Gold16User-2026Pass!",
	name: "黄金十六资料用户",
} as const;

test("TC-G16-01 · 资料编辑回显（完善档案弹窗 → bio → 保存 → reload 回显 → DB 终读）", async ({
	page,
	request,
}) => {
	test.setTimeout(300000);
	const domain = "ACCOUNT";
	const caseId = "G16";
	const notes: Record<string, unknown> = {};

	// fixture：独立账号（apiSignup 幂等，422=已存在）
	const st = await apiSignup(request, G16);
	if (st !== 200 && st !== 422) {
		throw new Error(`[FIXTURE-API] signup g16 HTTP ${st}`);
	}
	const uid = dbRows(
		`SELECT id FROM "user" WHERE email = '${G16.email}';`,
	)[0][0];

	// 自愈：残留 bio 清为空（真实 UI 覆盖写即可，无需 DELETE）
	const bioStamp = `G16 自动化 bio ${Date.now()}`;

	// ---- UI：登录 → /me/edit → 完善档案弹窗 ----
	await loginViaUI(page, G16);
	await page.goto(`${BASE}/me/edit`);
	// 「核心档案」文本有空态歧义（「核心档案信息待完善」），
	// 以 ProfileEditForm 的 section 锚点 #role-info 为准
	await page.waitForSelector("#role-info", { timeout: 30000 });
	await page.setViewportSize(DESKTOP);
	await shot(page, domain, caseId, "01-profile-edit-before", DESK);

	// #role-info 内按钮唯一，:visible 过滤避免与其他 section 变体串扰。
	// 按钮文案随档案态变化：空态「完善档案」/ 已填「编辑档案」（ProfileCorePreview 两分支）
	await page
		.locator("#role-info button:visible")
		.filter({ hasText: /完善档案|编辑档案/ })
		.first()
		.click({ timeout: 30000 });
	const dialog = page.getByRole("dialog");
	await dialog.waitFor({ state: "visible", timeout: 30000 });

	// bio textarea（ProfileCoreDialog placeholder 前缀匹配）。
	// userRoleString 为 zod min(1) 必填（新账号为空）——不填则 zodResolver
	// 静默拦截、POST 从未发出（ProfileEditForm 注释同款坑）
	const roleBox = dialog.locator('input[placeholder*="前端工程师"]').first();
	await roleBox.fill("G16 测试角色");
	const bioBox = dialog.locator("textarea").first();
	await bioBox.fill(bioStamp);
	notes["bioFilled"] = bioStamp;
	await shot(page, domain, caseId, "02-dialog-bio-filled", DESK);

	// ---- 保存：POST /api/profile/update 200 ----
	const rec = new NetRecorder();
	rec.attach(page);
	await dialog.locator('button[type="submit"]', { hasText: "保存" }).click();
	await expectApi(page, rec, "/api/profile/update", 200, "POST");
	// 保存成功 → 弹窗关闭（handleSave success → onOpenChange(false)）
	await dialog.waitFor({ state: "hidden", timeout: 30000 });
	notes["saved"] = "POST /api/profile/update 200，弹窗关闭";

	// ---- reload 回显：预览区出现新 bio ----
	await page.reload({ waitUntil: "domcontentloaded" });
	await page.waitForSelector("#role-info", { timeout: 30000 });
	await expect(page.locator("text=" + bioStamp).first()).toBeVisible({
		timeout: 30000,
	});
	notes["echoAfterReload"] = true;
	await shot(page, domain, caseId, "03-profile-after-reload", DESK, true);

	// ---- DB 终读：user.bio 一致 ----
	const dbBio = db(`SELECT bio FROM "user" WHERE id = '${uid}';`);
	expect(dbBio).toBe(bioStamp);
	notes["dbBio"] = dbBio;

	// 头像 S3 上传链路本轮未覆盖：signed-upload-url → S3 PUT → 回写三段链
	notes["avatarUploadBlocked"] =
		"BLOCKED：头像 S3 上传链路（POST /api/uploads/signed-upload-url → S3 PUT → profile 回写）本轮未搭；部分覆盖引用 ACCOUNT-008 B3 证据（HEIC 拒绝路径）";

	writeFileSync(
		path.join(caseDir(domain, caseId), "notes.json"),
		JSON.stringify(notes, null, 2),
	);
});
