import {
	type APIRequestContext,
	type Page,
	expect,
	test,
} from "@playwright/test";

/**
 * G14-B/C/D · 后台（组织者）审核与配置 → 参与者前台传播 E2E（ADMIN 域）。
 *
 * 链路：组织者创建审核制活动 → 甲/乙/丙报名 PENDING → 组织者 UI 报名管理
 * 通过甲丙/拒绝乙 → 参与者端回读（甲「提交作品」入口、乙「报名未通过审核」）
 * → 甲丙提交作品 → 组织者作品管理审核通过 → 公开作品墙展示 → votingOpen
 * 闸门关/开/关三态下投票资格与 API 双闸验证。
 *
 * 权限口径（DEF-ADM-005）：报名/作品审核是活动组织侧能力（canManageEvent），
 * 平台管理员 super_admin 对他人活动无审核权 → 403。
 *
 * fixture（F0 全真实 API，不直改库）：member-1 经 POST /api/events 创建
 * requireApproval + requireProjectSubmission + submissionsEnabled、
 * votingOpen=false 的 PUBLISHED 活动；甲/乙/丙动态注册并报名。
 *
 * 运行（cwd = apps/web）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://localhost:9003 \
 *   G14_EVIDENCE_DIR=<evidence 绝对路径> \
 *   ./node_modules/.bin/playwright test admin-g14-event-review \
 *     --config=playwright.config.ts --workers=1 --retries=0
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:9003";
const EV = process.env.G14_EVIDENCE_DIR ?? "/tmp/g14-evidence";

const SUPER = {
	email: "v32-admin-super@example.com",
	password: "Test-v32-Super-Pass",
};
// 组织者用 member-3（member-1 被上一批 AD-08 封禁验证票故意 ban，保留其证据状态）
const ORGANIZER = {
	email: "v32-admin-member-3@example.com",
	password: "Test-v32-Member3-Pass",
};
const PARTICIPANT_PASSWORD = "Test-v34adm-Participant-Pass";

test.describe.configure({ mode: "serial" });
test.use({ viewport: { width: 1440, height: 900 } });

// F0 共享句柄
let eventId = "";
let organizerCookie = "";
let participantAId = "";
let participantBId = "";
let cookieA = "";
let cookieB = "";
let cookieC = "";
let submissionAId = "";
let submissionCId = "";

const STAMP = Date.now().toString(36).slice(-6);
const NAME_A = `v34adm-参与者-a-${STAMP}`;
const NAME_B = `v34adm-参与者-b-${STAMP}`;
const NAME_C = `v34adm-参与者-c-${STAMP}`;
const WORK_A = `v34adm-作品A-${STAMP}`;
const WORK_B = `v34adm-作品B-${STAMP}`;

async function sessionCookie(
	request: APIRequestContext,
	creds: { email: string; password: string },
): Promise<string> {
	const res = await request.post("/api/auth/sign-in/email", {
		data: creds,
		headers: { origin: BASE },
	});
	if (!res.ok()) {
		const errBody = await res.text();
		throw new Error(
			`sign-in failed for ${creds.email}: ${res.status()} ${errBody.slice(0, 200)}`,
		);
	}
	return res
		.headersArray()
		.filter((h) => h.name.toLowerCase() === "set-cookie")
		.map((h) => h.value.split(";")[0])
		.join("; ");
}

async function resolveUserId(
	request: APIRequestContext,
	cookie: string,
): Promise<string> {
	const session = await request.get("/api/auth/get-session", {
		headers: { cookie },
	});
	const body = (await session.json()) as { user?: { id?: string } };
	return body.user?.id ?? "";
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

/** 新注册用户首次进前台会弹「绑定手机号」层，先跳过再断言页面内容 */
async function dismissPhoneBind(page: Page) {
	const skip = page.getByRole("button", { name: "暂时跳过" });
	if (await skip.isVisible().catch(() => false)) {
		await skip.click();
		await page.waitForLoadState("networkidle");
	}
}

async function registerNewParticipant(
	request: APIRequestContext,
	tag: string,
	name: string,
): Promise<{ cookie: string; userId: string }> {
	const creds = {
		email: `v34adm-part-${tag}-${STAMP}@example.com`,
		password: PARTICIPANT_PASSWORD,
	};
	const signup = await request.post("/api/auth/sign-up/email", {
		data: { name, ...creds },
		headers: { origin: BASE },
	});
	expect(signup.status(), `sign-up ${tag} 应成功: ${signup.status()}`).toBe(
		200,
	);
	const cookie = await sessionCookie(request, creds);
	const userId = await resolveUserId(request, cookie);
	expect(userId.length).toBeGreaterThan(0);
	return { cookie, userId };
}

test("G14-F0 fixture：审核制活动创建 + 三参与者报名（PENDING）", async ({
	request,
}) => {
	organizerCookie = await sessionCookie(request, ORGANIZER);
	const now = Date.now();
	const createRes = await request.post("/api/events", {
		headers: { cookie: organizerCookie, origin: BASE },
		data: {
			title: `v34adm-G14 审核制活动-${STAMP}`,
			type: "MEETUP",
			isOnline: false,
			address: "上海市测试点",
			// 后端校验：registrationDeadline < startTime（两者均须在未来）
			startTime: new Date(now + 2 * 3600_000).toISOString(),
			endTime: new Date(now + 7 * 86400_000).toISOString(),
			registrationDeadline: new Date(now + 3600_000).toISOString(),
			richContent: "<p>G14-B/C/D 审核传播 E2E 活动说明</p>",
			requireApproval: true,
			requireProjectSubmission: true,
			submissionsEnabled: true,
			votingOpen: false,
			status: "PUBLISHED",
			tags: ["g14-e2e"],
		},
	});
	if (!createRes.ok()) {
		const errBody = await createRes.text();
		throw new Error(
			`event create failed: ${createRes.status()} ${errBody.slice(0, 300)}`,
		);
	}
	const createBody = (await createRes.json()) as Record<string, unknown>;
	const nested = (createBody.event ?? createBody.data) as
		| { id?: string }
		| undefined;
	eventId = (nested?.id ?? (createBody.id as string)) || "";
	expect(eventId.length, "创建活动应返回 id").toBeGreaterThan(0);

	const a = await registerNewParticipant(request, "a", NAME_A);
	cookieA = a.cookie;
	participantAId = a.userId;
	const b = await registerNewParticipant(request, "b", NAME_B);
	cookieB = b.cookie;
	participantBId = b.userId;
	const c = await registerNewParticipant(request, "c", NAME_C);
	cookieC = c.cookie;

	// 三人报名（requireApproval → PENDING）；状态由 B1 UI「待审核」列表回读
	for (const cookie of [cookieA, cookieB, cookieC]) {
		const reg = await request.post(`/api/events/${eventId}/register`, {
			headers: { cookie, origin: BASE },
			data: { note: "G14 报名审核传播 E2E" },
		});
		if (!reg.ok()) {
			const errBody = await reg.text();
			throw new Error(
				`register failed: ${reg.status()} ${errBody.slice(0, 300)}`,
			);
		}
	}
});

test("G14-B1 组织者报名管理：通过甲/丙、拒绝乙（UI 审核三连）", async ({
	page,
}) => {
	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage#registrations`);
	await page.waitForLoadState("networkidle");
	await expect(
		page.getByText("报名管理", { exact: false }).first(),
	).toBeVisible();

	// 状态筛选是 Select 下拉（shadcn Select）：切「待审核」
	const filter = page.getByRole("combobox").first();
	await filter.click();
	await page.getByRole("option", { name: "待审核" }).click();
	await page.waitForLoadState("networkidle");
	for (const name of [NAME_A, NAME_B, NAME_C]) {
		await expect(
			page.getByText(name, { exact: false }).first(),
		).toBeVisible();
	}
	await page.screenshot({
		path: `${EV}/desktop-1440/20-registrations-pending-3.png`,
		fullPage: true,
	});

	// PENDING 行内「通过」「拒绝」按钮直接生效（无二次确认弹窗）
	const reviewRow = async (name: string, action: "通过" | "拒绝") => {
		const row = page.locator("tr").filter({ hasText: name }).first();
		await expect(row).toBeVisible();
		await row.getByRole("button", { name: action, exact: true }).click();
		await page.waitForLoadState("networkidle");
	};
	await reviewRow(NAME_A, "通过");
	await reviewRow(NAME_B, "拒绝");
	await reviewRow(NAME_C, "通过");

	// 已知竞态（缺陷记录，G14-F 修复票处理）：fetchRegistrations 无请求守卫，
	// 审核触发的 refetch 与筛选切换并发时，迟到的旧响应覆盖新列表。
	// 此处先等「待审核」筛选下的 refetch 落定（三连后应清空），再切「已确认」。
	await expect(page.getByText("暂无报名").first()).toBeVisible({
		timeout: 15000,
	});

	// 切「已确认」回读：甲/丙在列、乙不在
	await filter.click();
	await page.getByRole("option", { name: "已确认" }).click();
	await page.waitForLoadState("networkidle");
	await expect(
		page.getByText(NAME_A, { exact: false }).first(),
	).toBeVisible();
	await expect(
		page.getByText(NAME_C, { exact: false }).first(),
	).toBeVisible();
	await expect(page.getByText(NAME_B, { exact: false })).toHaveCount(0);
	await page.screenshot({
		path: `${EV}/desktop-1440/21-registrations-after-review.png`,
		fullPage: true,
	});
});

test("G14-B2 参与者端回读：甲见「提交作品」入口、乙见「报名未通过审核」", async ({
	page,
}) => {
	// 甲：APPROVED + submissionsEnabled → 作品区「提交/修改作品」CTA（WorksSection）
	await uiLogin(page, {
		email: `v34adm-part-a-${STAMP}@example.com`,
		password: PARTICIPANT_PASSWORD,
	});
	await page.goto(`/events/${eventId}`);
	await page.waitForLoadState("networkidle");
	await dismissPhoneBind(page);
	await expect(
		page.getByRole("button", { name: "提交/修改作品" }).first(),
	).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/22-participant-a-approved.png`,
		fullPage: true,
	});

	// 乙：REJECTED → 无「提交/修改作品」入口（资格闸）。
	// G14-F3 修复后：详情页明确告知「报名未通过审核」且按钮禁用（原先显示
	// 可点的「立即报名」——点击必败死局）；重报后端同步 409（G14-F2）。
	await uiLogin(page, {
		email: `v34adm-part-b-${STAMP}@example.com`,
		password: PARTICIPANT_PASSWORD,
	});
	await page.goto(`/events/${eventId}`);
	await page.waitForLoadState("networkidle");
	await dismissPhoneBind(page);
	await expect(
		page.getByRole("button", { name: "提交/修改作品" }),
	).toHaveCount(0);
	const rejectedCta = page
		.getByRole("button", { name: "报名未通过审核" })
		.first();
	await expect(rejectedCta).toBeVisible();
	await expect(rejectedCta).toBeDisabled();
	await page.screenshot({
		path: `${EV}/desktop-1440/23-participant-b-rejected.png`,
		fullPage: true,
	});
});

test("G14-B3 越权矩阵：报名审核仅组织侧（super 也 403）", async ({
	request,
}) => {
	const superCookie = await sessionCookie(request, SUPER);
	const superTry = await request.put(
		`/api/events/${eventId}/registrations/${participantAId}`,
		{
			headers: { cookie: superCookie, origin: BASE },
			data: { status: "APPROVED", reviewNote: "越权探测" },
		},
	);
	expect(superTry.status(), "super 非组织者审核报名应 403").toBe(403);

	const bTry = await request.put(
		`/api/events/${eventId}/registrations/${participantAId}`,
		{
			headers: { cookie: cookieB, origin: BASE },
			data: { status: "APPROVED" },
		},
	);
	expect(bTry.status(), "被拒参与者审核他人报名应 403").toBe(403);

	const anon = await request.put(
		`/api/events/${eventId}/registrations/${participantAId}`,
		{ data: { status: "APPROVED" } },
	);
	// 口径记录：匿名在此返回 403（canManageEvent 对 anon 同样 false），
	// 与 G14-A 组织申请审核的匿名 401 口径不一致；低危，G14-F 统一裁决。
	expect([401, 403]).toContain(anon.status());

	// 组织者合法入口复验（甲已 APPROVED；幂等 200 或终态 400 均视为权限有效）
	const orgTry = await request.put(
		`/api/events/${eventId}/registrations/${participantAId}`,
		{
			headers: { cookie: organizerCookie, origin: BASE },
			data: { status: "APPROVED", reviewNote: "G14-B 组织者复验" },
		},
	);
	expect([200, 400]).toContain(orgTry.status());
});

test("G14-C1 投稿资格闸：甲/丙提交成功、乙（被拒报名）被拒", async ({
	request,
}) => {
	for (const [cookie, name, slot] of [
		[cookieA, WORK_A, "A"],
		[cookieC, WORK_B, "C"],
	] as const) {
		const res = await request.post(`/api/events/${eventId}/submissions`, {
			headers: { cookie, origin: BASE },
			data: { name, communityUseAuthorization: true },
		});
		if (!res.ok()) {
			const errBody = await res.text();
			throw new Error(
				`submission ${slot} failed: ${res.status()} ${errBody.slice(0, 300)}`,
			);
		}
		const body = (await res.json()) as {
			submission?: { id?: string };
			project?: { id?: string };
			id?: string;
			data?: { id?: string };
		};
		const sid =
			body.submission?.id ??
			body.project?.id ??
			body.data?.id ??
			body.id ??
			"";
		expect(sid.length, `作品 ${slot} 应返回 id`).toBeGreaterThan(0);
		if (slot === "A") submissionAId = sid;
		if (slot === "C") submissionCId = sid;
	}
	expect(submissionAId.length).toBeGreaterThan(0);
	expect(submissionCId.length).toBeGreaterThan(0);

	// 乙报名被拒 → 无投稿资格
	const bTry = await request.post(`/api/events/${eventId}/submissions`, {
		headers: { cookie: cookieB, origin: BASE },
		data: {
			name: `v34adm-被拒投稿-${STAMP}`,
			communityUseAuthorization: true,
		},
	});
	expect(bTry.ok(), "被拒报名者投稿不应成功").toBe(false);
	expect([400, 403, 404]).toContain(bTry.status());
});

test("G14-C2 组织者作品管理：审核通过两件作品（UI 审核）", async ({ page }) => {
	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage#submissions`);
	await page.waitForLoadState("networkidle");
	// 作品管理是 Table；行内含作品名 + 状态（SUBMITTED→「已提交」）+「审核」按钮
	for (const name of [WORK_A, WORK_B]) {
		await expect(
			page.getByRole("row").filter({ hasText: name }).first(),
		).toBeVisible();
	}
	await page.screenshot({
		path: `${EV}/desktop-1440/24-submissions-under-review.png`,
		fullPage: true,
	});

	// 逐件：行内「审核」→ Dialog（默认结论=已通过）→「保存审核结果」
	for (const name of [WORK_A, WORK_B]) {
		const row = page.getByRole("row").filter({ hasText: name }).first();
		await expect(row).toBeVisible();
		await row.getByRole("button", { name: "审核", exact: true }).click();
		const dialog = page.getByRole("dialog").filter({ hasText: "审核作品" });
		await expect(dialog).toBeVisible();
		await page.screenshot({
			path: `${EV}/desktop-1440/24-review-dialog.png`,
		});
		await dialog.getByRole("button", { name: "保存审核结果" }).click();
		await expect(page.getByText("已通过该作品").first()).toBeVisible({
			timeout: 10000,
		});
		await page.waitForLoadState("networkidle");
	}

	await page.screenshot({
		path: `${EV}/desktop-1440/25-submissions-approved.png`,
		fullPage: true,
	});
});

test("G14-C3 作品墙公开可见（审核通过作品展示）", async ({ page }) => {
	await page.goto(`/events/${eventId}/submissions`);
	await page.waitForLoadState("networkidle");
	await expect(
		page.getByText(WORK_A, { exact: false }).first(),
	).toBeVisible();
	await expect(
		page.getByText(WORK_B, { exact: false }).first(),
	).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/26-submissions-gallery.png`,
		fullPage: true,
	});
});

test("G14-D1 投票窗口关：API 拒投 + 前台按钮「投票已结束」禁用", async ({
	page,
	request,
}) => {
	const voteTry = await request.post(
		`/api/submissions/${submissionCId}/vote`,
		{ headers: { cookie: cookieA, origin: BASE } },
	);
	expect(voteTry.ok(), "votingOpen=false 时投票 API 不应成功").toBe(false);
	expect([400, 403, 404]).toContain(voteTry.status());

	await uiLogin(page, {
		email: `v34adm-part-a-${STAMP}@example.com`,
		password: PARTICIPANT_PASSWORD,
	});
	await page.goto(`/events/${eventId}/submissions`);
	await page.waitForLoadState("networkidle");
	await dismissPhoneBind(page);
	// G14-F4 修复后文案：votingOpen=false 含「从未开启/已关闭」两态，
	// 中性文案「投票暂未开放」（原「投票已结束」）
	const closedBtn = page
		.getByRole("button", { name: "投票暂未开放" })
		.first();
	await expect(closedBtn).toBeVisible();
	await expect(closedBtn).toBeDisabled();
	await page.screenshot({
		path: `${EV}/desktop-1440/27-gallery-voting-closed.png`,
		fullPage: true,
	});
});

test("G14-D2 组织者概览 tab 开启投票窗口（闸门 Switch）", async ({ page }) => {
	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage`);
	await page.waitForLoadState("networkidle");
	const gateRow = page
		.locator("div.flex.items-center.justify-between")
		.filter({ hasText: "投票窗口" });
	await expect(gateRow.first()).toBeVisible();
	const sw = gateRow.first().getByRole("switch");
	await page.screenshot({
		path: `${EV}/desktop-1440/28-gates-before-voting-open.png`,
		fullPage: true,
	});
	await sw.click();
	await expect(page.getByText("闸门状态已更新").first()).toBeVisible({
		timeout: 10000,
	});
	await expect(sw).toHaveAttribute("data-state", "checked");
	await page.screenshot({
		path: `${EV}/desktop-1440/29-gates-voting-opened.png`,
		fullPage: true,
	});
});

test("G14-D3 投票窗口开：甲/丙互投成功、乙资格闸被拒", async ({ request }) => {
	const voteA = await request.post(`/api/submissions/${submissionCId}/vote`, {
		headers: { cookie: cookieA, origin: BASE },
	});
	if (!voteA.ok()) {
		const errBody = await voteA.text();
		throw new Error(
			`vote A→C failed: ${voteA.status()} ${errBody.slice(0, 300)}`,
		);
	}
	const voteC = await request.post(`/api/submissions/${submissionAId}/vote`, {
		headers: { cookie: cookieC, origin: BASE },
	});
	expect(voteC.ok(), "丙投甲作品应成功").toBe(true);

	// 乙报名被拒 → 即使投票窗口开也无投票资格
	const voteB = await request.post(`/api/submissions/${submissionAId}/vote`, {
		headers: { cookie: cookieB, origin: BASE },
	});
	expect(voteB.ok(), "被拒报名者投票不应成功").toBe(false);
	expect([400, 403, 404]).toContain(voteB.status());
});

test("G14-D4 关闭投票窗口：再投被拒 + 闸门状态回读", async ({
	page,
	request,
}) => {
	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage`);
	await page.waitForLoadState("networkidle");
	const gateRow = page
		.locator("div.flex.items-center.justify-between")
		.filter({ hasText: "投票窗口" });
	const sw = gateRow.first().getByRole("switch");
	await expect(sw).toHaveAttribute("data-state", "checked");
	await sw.click();
	await expect(page.getByText("闸门状态已更新").first()).toBeVisible({
		timeout: 10000,
	});
	await expect(sw).toHaveAttribute("data-state", "unchecked");
	await page.screenshot({
		path: `${EV}/desktop-1440/31-gates-voting-closed-again.png`,
		fullPage: true,
	});

	// 窗口已关：甲重复投票 → 拒绝（窗口闸）
	const reVote = await request.post(
		`/api/submissions/${submissionCId}/vote`,
		{ headers: { cookie: cookieA, origin: BASE } },
	);
	expect(reVote.ok(), "投票窗口关闭后再投不应成功").toBe(false);
});
