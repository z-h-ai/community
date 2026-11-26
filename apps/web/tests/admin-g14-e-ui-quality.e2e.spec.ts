import {
	type APIRequestContext,
	type Page,
	expect,
	test,
} from "@playwright/test";

/**
 * G14-E · 后台 UI 质量巡检（UI-BOUNDARIES V01–V04，ADMIN 域）。
 *
 * 对象：审批中心、活动管理（概览/报名管理/作品管理 tab）——G14 审核链路的
 * 全部后台界面。每页 1440x900 + 390x844 双视口：
 * - V04 响应式（硬断言）：document.scrollWidth 不超过 clientWidth
 * - V01 文本与框：叶子文本元素横向截断检测（记录，人工评估设计性截断）
 * - V03 触控：移动端带文字按钮命中区 <44px 记录（44px 建议值为判据）
 * - V02 对齐：概览双卡顶点 y 差 ≤2px（同组网格）
 *
 * 产出：截图 + geometry JSON 落 G14_EVIDENCE_DIR；缺陷计入 G14 缺陷清单。
 *
 * 运行（cwd = apps/web）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://localhost:9003 \
 *   G14_EVIDENCE_DIR=<evidence 绝对路径> \
 *   ./node_modules/.bin/playwright test admin-g14-e-ui-quality \
 *     --config=playwright.config.ts --workers=1 --retries=0
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:9003";
const EV = process.env.G14_EVIDENCE_DIR ?? "/tmp/g14-evidence";

const SUPER = {
	email: "v32-admin-super@example.com",
	password: "Test-v32-Super-Pass",
};
const ORGANIZER = {
	email: "v32-admin-member-3@example.com",
	password: "Test-v32-Member3-Pass",
};

interface UiProbe {
	overflowX: number;
	truncatedTexts: Array<{
		tag: string;
		text: string;
		sw: number;
		cw: number;
	}>;
	smallTargets: Array<{ text: string; w: number; h: number }>;
}

async function uiLogin(page: Page, creds: { email: string; password: string }) {
	await page.goto("/auth/login/email");
	const emailInput = page.getByRole("textbox", { name: "邮箱" });
	await emailInput.waitFor({ state: "visible", timeout: 30000 });
	await emailInput.fill(creds.email);
	await page.getByRole("textbox", { name: "密码" }).fill(creds.password);
	await page
		.getByRole("button", { name: /登录|log ?in|sign ?in/i })
		.first()
		.click();
	await page.waitForLoadState("networkidle");
}

/** V01/V03/V04 几何探针：只读测量，不改页面 */
async function probeUi(page: Page): Promise<UiProbe> {
	return page.evaluate(() => {
		const doc = document.documentElement;
		const overflowX = doc.scrollWidth - doc.clientWidth;
		const truncatedTexts: UiProbe["truncatedTexts"] = [];
		const seen = new Set<Element>();
		for (const el of Array.from(
			document.querySelectorAll(
				"p, span, a, button, h1, h2, h3, h4, td, th, label",
			),
		)) {
			if (seen.has(el) || el.children.length > 0) continue;
			const txt = (el.textContent || "").trim();
			if (!txt) continue;
			const cs = getComputedStyle(el);
			if (cs.display === "none" || cs.visibility === "hidden") continue;
			const rect = el.getBoundingClientRect();
			if (rect.width === 0) continue;
			if (
				el.scrollWidth > el.clientWidth + 2 &&
				cs.overflow !== "visible" &&
				cs.textOverflow === "ellipsis"
			) {
				seen.add(el);
				truncatedTexts.push({
					tag: el.tagName.toLowerCase(),
					text: txt.slice(0, 24),
					sw: el.scrollWidth,
					cw: el.clientWidth,
				});
			}
		}
		const smallTargets: UiProbe["smallTargets"] = [];
		for (const el of Array.from(
			document.querySelectorAll("button, a[href]"),
		)) {
			const cs = getComputedStyle(el);
			if (cs.display === "none" || cs.visibility === "hidden") continue;
			const rect = el.getBoundingClientRect();
			if (rect.width === 0 || rect.height === 0) continue;
			const txt = (el.textContent || "").trim();
			if (!txt) continue; // 图标按钮另行人工评估
			if (rect.height < 44 || rect.width < 44) {
				smallTargets.push({
					text: txt.slice(0, 16),
					w: Math.round(rect.width),
					h: Math.round(rect.height),
				});
			}
		}
		return {
			overflowX,
			truncatedTexts: truncatedTexts.slice(0, 12),
			smallTargets: smallTargets.slice(0, 20),
		};
	});
}

/** 最新 G14 fixture 活动（有 3 报名 + 2 作品，真实数据） */
async function latestG14EventId(request: APIRequestContext): Promise<string> {
	const res = await request.post("/api/auth/sign-in/email", {
		data: ORGANIZER,
		headers: { origin: BASE },
	});
	const cookie = res
		.headersArray()
		.filter((h) => h.name.toLowerCase() === "set-cookie")
		.map((h) => h.value.split(";")[0])
		.join("; ");
	// 管理列表 API 分页取第一页，按标题前缀过滤
	const list = await request.get("/api/events?limit=50&page=1", {
		headers: { cookie },
	});
	const body = (await list.json()) as {
		data?: { events?: Array<{ id: string; title: string }> };
		events?: Array<{ id: string; title: string }>;
	};
	const events = body.data?.events ?? body.events ?? [];
	// 列表按 createdAt 升序，取最后一个匹配项（最新的 v34adm fixture）
	const found = [...events]
		.filter((e) => e.title.startsWith("v34adm-G14"))
		.pop();
	if (!found)
		throw new Error(
			`未找到 v34adm-G14 fixture 活动；list status=${list.status()} titles=${JSON.stringify(events.map((e) => e.title))}`,
		);
	return found.id;
}

const PAGES: Array<{
	key: string;
	name: string;
	hash?: string;
	login: { email: string; password: string };
	prepare: (page: Page) => Promise<void>;
}> = [
	{
		key: "applications-center",
		name: "组织申请审批中心",
		login: SUPER,
		prepare: async (page) => {
			// 审批中心挂载在 /admin/applications（/admin/organizations/applications
			// 会落入 organizations/[id] 动态段渲染空壳组织详情）
			await page.goto("/admin/applications");
			await page.waitForLoadState("networkidle");
		},
	},
	{
		key: "manage-overview",
		name: "活动管理·概览（投稿与投票闸门卡）",
		login: ORGANIZER,
		prepare: async (page) => {
			await page.goto(`/events/${process.env.G14_EVENT_ID}/manage`);
			await page.waitForLoadState("networkidle");
		},
	},
	{
		key: "manage-registrations",
		name: "活动管理·报名管理",
		login: ORGANIZER,
		prepare: async (page) => {
			await page.goto(
				`/events/${process.env.G14_EVENT_ID}/manage#registrations`,
			);
			await page.waitForLoadState("networkidle");
		},
	},
	{
		key: "manage-submissions",
		name: "活动管理·作品管理",
		login: ORGANIZER,
		prepare: async (page) => {
			await page.goto(
				`/events/${process.env.G14_EVENT_ID}/manage#submissions`,
			);
			await page.waitForLoadState("networkidle");
		},
	},
];

test.describe.configure({ mode: "serial" });

let eventId = "";

test("G14-E0 定位 fixture 活动", async ({ request }) => {
	eventId = await latestG14EventId(request);
	process.env.G14_EVENT_ID = eventId;
	expect(eventId.length).toBeGreaterThan(0);
});

for (const target of PAGES) {
	test(`G14-E 桌面 1440 巡检：${target.name}`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await uiLogin(page, target.login);
		await target.prepare(page);
		await page.waitForTimeout(600);
		await page.screenshot({
			path: `${EV}/desktop-1440/${target.key}.png`,
			fullPage: true,
		});
		const probe = await probeUi(page);
		// V04 硬断言：无横向溢出
		expect(
			probe.overflowX,
			`V04 桌面横向溢出 ${probe.overflowX}px`,
		).toBeLessThanOrEqual(0);
		console.log(
			`[E-desktop][${target.key}] overflowX=${probe.overflowX} truncated=${JSON.stringify(probe.truncatedTexts)}`,
		);
	});

	test(`G14-E 移动 390 巡检：${target.name}`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await uiLogin(page, target.login);
		await target.prepare(page);
		await page.waitForTimeout(600);
		await page.screenshot({
			path: `${EV}/mobile-390/${target.key}.png`,
			fullPage: true,
		});
		const probe = await probeUi(page);
		// V04 硬断言：无横向溢出（局部表格滚动区除外，390 视口下表格应已转卡片）
		expect(
			probe.overflowX,
			`V04 移动横向溢出 ${probe.overflowX}px`,
		).toBeLessThanOrEqual(0);
		console.log(
			`[E-mobile][${target.key}] overflowX=${probe.overflowX} truncated=${JSON.stringify(probe.truncatedTexts)} smallTargets=${JSON.stringify(probe.smallTargets)}`,
		);
	});
}

test("G14-E-V02 概览双卡同组顶点对齐（误差≤2px）", async ({ page }) => {
	await page.setViewportSize({ width: 1440, height: 900 });
	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage`);
	await page.waitForLoadState("networkidle");
	// 概览 grid 两列：活动详情卡 与 报名问题卡 顶点 y 应一致
	const detailTop = await page
		.getByText("活动详情", { exact: false })
		.first()
		.evaluate(
			(el) =>
				el.closest("div[class*=rounded]")?.getBoundingClientRect()
					.top ?? -1,
		);
	const questionsTop = await page
		.getByText("报名问题", { exact: false })
		.first()
		.evaluate(
			(el) =>
				el.closest("div[class*=rounded]")?.getBoundingClientRect()
					.top ?? -1,
		);
	expect(detailTop).toBeGreaterThan(0);
	expect(questionsTop).toBeGreaterThan(0);
	expect(
		Math.abs(detailTop - questionsTop),
		`V02 双卡顶点差 ${Math.abs(detailTop - questionsTop)}px`,
	).toBeLessThanOrEqual(2);
});
