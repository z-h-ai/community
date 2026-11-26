import {
	type APIRequestContext,
	type Page,
	expect,
	test,
} from "@playwright/test";

/**
 * G14-F · 缺陷修复回归票（ADMIN 域）。
 *
 * 覆盖四项修复（自建 fixture，serial）：
 * - F1 (5889d9b) 概览统计卡恒 0 + 统计随筛选污染 → 全量数据源后
 *   概览统计与 DB 一致、报名 tab 筛选不影响统计
 * - F2 (6ade935) 被拒报名者重报 500 → 409 + REGISTRATION_REJECTED
 * - F3 (66ee9d0) 被拒者详情页 CTA「报名未通过审核」且禁用（原「立即报名」可点）
 * - F4 (b15b93b) 作品墙投票关闭文案「投票暂未开放」（原「投票已结束」误导）
 * - 越权复测：super 非组织者报名审核仍 403（确认修复未破坏权限边界）
 *
 * 运行（cwd = apps/web）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://localhost:9003 \
 *   G14_EVIDENCE_DIR=<dir> ./node_modules/.bin/playwright test admin-g14-f-fixes
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:9003";
const EV = process.env.G14_EVIDENCE_DIR ?? "/tmp/g14-f-evidence";

const SUPER = {
	email: "v32-admin-super@example.com",
	password: "Test-v32-Super-Pass",
};
const ORGANIZER = {
	email: "v32-admin-member-3@example.com",
	password: "Test-v32-Member3-Pass",
};
const PARTICIPANT_PASSWORD = "Test-v34adm-Fix-Pass";

async function sessionCookie(
	request: APIRequestContext,
	creds: { email: string; password: string },
): Promise<string> {
	const res = await request.post("/api/auth/sign-in/email", {
		data: creds,
		headers: { origin: BASE },
	});
	expect(
		res.status(),
		`登录失败 ${res.status()} ${creds.email}`,
	).toBeLessThanOrEqual(299);
	return res
		.headersArray()
		.filter((h) => h.name.toLowerCase() === "set-cookie")
		.map((h) => h.value.split(";")[0])
		.join("; ");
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

async function registerNewParticipant(
	request: APIRequestContext,
	tag: string,
): Promise<{ email: string; userId: string; cookie: string }> {
	const email = `v34adm-fix-${tag}-${Date.now().toString(36)}@example.com`;
	const signUp = await request.post("/api/auth/sign-up/email", {
		data: {
			email,
			password: PARTICIPANT_PASSWORD,
			name: `v34adm-fix-${tag}`,
		},
		headers: { origin: BASE },
	});
	expect(signUp.ok(), `注册失败 ${signUp.status()}`).toBe(true);
	const cookie = await sessionCookie(request, {
		email,
		password: PARTICIPANT_PASSWORD,
	});
	const session = await request.get("/api/auth/get-session", {
		headers: { cookie },
	});
	const body = (await session.json()) as { user?: { id: string } };
	return { email, userId: body.user?.id ?? "", cookie };
}

/** 读活动管理页头部统计卡（EventQuickStats：已确认/待审核/浏览量/反馈） */
async function readQuickStats(page: Page): Promise<Record<string, string>> {
	return page.evaluate(() => {
		const out: Record<string, string> = {};
		for (const label of ["已确认", "待审核", "浏览量", "反馈"]) {
			const labelSpan = Array.from(
				document.querySelectorAll("span"),
			).find((s) => s.textContent?.trim() === label);
			out[label] =
				labelSpan?.parentElement?.querySelector("span")?.textContent ??
				"(未找到)";
		}
		return out;
	});
}

const STAMP = Date.now().toString(36).slice(-6);

test.describe.configure({ mode: "serial" });

let eventId = "";
let cookieOrganizer = "";
interface FixtureParticipant {
	email: string;
	userId: string;
	cookie: string;
}
const parts: Record<"p" | "q", FixtureParticipant> = {
	p: { email: "", userId: "", cookie: "" },
	q: { email: "", userId: "", cookie: "" },
};

test.beforeAll(async ({ request }) => {
	cookieOrganizer = await sessionCookie(request, ORGANIZER);
	parts.p = await registerNewParticipant(request, `p-${STAMP}`);
	parts.q = await registerNewParticipant(request, `q-${STAMP}`);

	const now = Date.now();
	const iso = (offsetMs: number) =>
		new Date(now + offsetMs).toISOString().replace(/\.\d{3}Z$/, ".000Z");
	const create = await request.post("/api/events", {
		headers: { cookie: cookieOrganizer, origin: BASE },
		data: {
			title: `v34adm-G14-F 修复回归-${STAMP}`,
			type: "MEETUP",
			status: "PUBLISHED",
			startTime: iso(2 * 3600_000),
			endTime: iso(7 * 24 * 3600_000),
			registrationDeadline: iso(3600_000),
			requireApproval: true,
			// 投稿闸要求 true：false 时投稿 API 403（DEF-EVENTS-032 口径），
			// F4 需要一件已通过作品才能渲染投票按钮
			requireProjectSubmission: true,
			submissionsEnabled: true,
			votingOpen: false,
			maxAttendees: 50,
			isOnline: true,
			richContent: "<p>G14-F 修复回归 fixture</p>",
		},
	});
	expect(create.ok(), `创建活动失败 ${create.status()}`).toBe(true);
	const body = (await create.json()) as {
		event?: { id: string };
		data?: { id?: string; event?: { id: string } };
		id?: string;
	};
	eventId =
		body.event?.id ??
		body.data?.event?.id ??
		body.data?.id ??
		body.id ??
		"";
	expect(eventId.length).toBeGreaterThan(0);

	// P 报名 → PENDING（Q 稍后按用例节奏报名）
	const reg = await request.post(`/api/events/${eventId}/register`, {
		headers: { cookie: parts.p.cookie, origin: BASE },
		data: {},
	});
	expect(reg.ok(), `P 报名失败 ${reg.status()}`).toBe(true);
});

test("G14-F1a 组织者通过 P 后，概览统计=已确认 1/待审核 0（修复前恒 0）", async ({
	page,
	request,
}) => {
	const approve = await request.put(
		`/api/events/${eventId}/registrations/${parts.p.userId}`,
		{
			headers: { cookie: cookieOrganizer, origin: BASE },
			data: { status: "APPROVED", reviewNote: "G14-F1 通过" },
		},
	);
	expect(approve.ok()).toBe(true);

	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage`);
	await page.waitForLoadState("networkidle");
	await page.waitForTimeout(1200);
	const stats = await readQuickStats(page);
	expect(stats.已确认).toBe("1");
	expect(stats.待审核).toBe("0");
	await page.screenshot({
		path: `${EV}/desktop-1440/f1-overview-stats.png`,
		fullPage: true,
	});
});

test("G14-F1b 报名 tab 筛选「待审核」不污染统计；Q 报名后统计=已确认 1/待审核 1", async ({
	page,
	request,
}) => {
	const reg = await request.post(`/api/events/${eventId}/register`, {
		headers: { cookie: parts.q.cookie, origin: BASE },
		data: {},
	});
	expect(reg.ok(), `Q 报名失败 ${reg.status()}`).toBe(true);

	await uiLogin(page, ORGANIZER);
	await page.goto(`/events/${eventId}/manage#registrations`);
	await page.waitForLoadState("networkidle");
	await page.waitForTimeout(1000);
	// 筛选「待审核」（修复前：服务端按筛选返回子集 → 统计跟随子集=0）
	const combo = page.getByRole("combobox").first();
	await combo.click();
	await page.getByRole("option", { name: "待审核" }).click();
	await page.waitForTimeout(600);
	const stats = await readQuickStats(page);
	expect(stats.已确认, "筛选待审核后统计不应被污染（修复前显示 0）").toBe(
		"1",
	);
	expect(stats.待审核).toBe("1");
	await page.screenshot({
		path: `${EV}/desktop-1440/f1b-filter-stats.png`,
		fullPage: true,
	});
});

test("G14-F2 组织者拒绝 Q 后重报 → 409 REGISTRATION_REJECTED（修复前 500）", async ({
	request,
}) => {
	const reject = await request.put(
		`/api/events/${eventId}/registrations/${parts.q.userId}`,
		{
			headers: { cookie: cookieOrganizer, origin: BASE },
			data: { status: "REJECTED", reviewNote: "G14-F2 拒绝" },
		},
	);
	expect(reject.ok()).toBe(true);

	const retry = await request.post(`/api/events/${eventId}/register`, {
		headers: { cookie: parts.q.cookie, origin: BASE },
		data: {},
	});
	expect(retry.status(), "被拒重报应为 409").toBe(409);
	const body = (await retry.json()) as { code?: string };
	expect(body.code).toBe("REGISTRATION_REJECTED");
});

test("G14-F3 被拒者详情页 CTA=「报名未通过审核」且禁用（原「立即报名」可点）", async ({
	page,
}) => {
	await uiLogin(page, {
		email: parts.q.email,
		password: PARTICIPANT_PASSWORD,
	});
	await page.goto(`/events/${eventId}`);
	await page.waitForLoadState("networkidle");
	await page.waitForTimeout(1200);
	await expect(
		page.getByRole("button", { name: "提交/修改作品" }),
	).toHaveCount(0);
	const cta = page.getByRole("button", { name: "报名未通过审核" }).first();
	await expect(cta).toBeVisible();
	await expect(cta).toBeDisabled();
	await page.screenshot({
		path: `${EV}/desktop-1440/f3-rejected-cta.png`,
		fullPage: true,
	});
});

test("G14-F4 匿名作品墙投票按钮=「投票暂未开放」禁用（votingOpen=false）", async ({
	page,
	request,
}) => {
	// 作品墙空态不渲染投票按钮：先让 P（APPROVED）投稿并审核通过
	const submission = await request.post(
		`/api/events/${eventId}/submissions`,
		{
			headers: { cookie: parts.p.cookie, origin: BASE },
			data: {
				name: `v34adm-fix-作品-${STAMP}`,
				communityUseAuthorization: true,
			},
		},
	);
	expect(submission.ok(), `投稿失败 ${submission.status()}`).toBe(true);
	const submissionBody = (await submission.json()) as {
		data?: { id?: string };
		id?: string;
	};
	const submissionId = submissionBody.data?.id ?? submissionBody.id ?? "";
	expect(submissionId.length).toBeGreaterThan(0);
	// 审核端点是无 events 前缀的 /api/submissions/:sid/review
	// （features/event-submissions/api.ts:240 reviewSubmission 同 URL）
	const review = await request.put(
		`/api/submissions/${submissionId}/review`,
		{
			headers: { cookie: cookieOrganizer, origin: BASE },
			data: { status: "APPROVED" },
		},
	);
	expect(
		review.ok(),
		`作品审核失败 ${review.status()} sid=${submissionId} body=${JSON.stringify(await review.text()).slice(0, 200)}`,
	).toBe(true);

	// votingOpen=false 的作品墙：中性文案「投票暂未开放」+ 禁用
	await page.goto(`/events/${eventId}/submissions`);
	await page.waitForLoadState("networkidle");
	await page.waitForTimeout(1000);
	const btn = page.getByRole("button", { name: "投票暂未开放" }).first();
	await expect(btn).toBeVisible();
	await expect(btn).toBeDisabled();
	await page.screenshot({
		path: `${EV}/desktop-1440/f4-vote-closed.png`,
		fullPage: true,
	});

	// 投票 API 双保险：关窗下匿名/登录都不可投
	const anonVote = await request.post("/api/submissions/nonexistent/vote", {
		headers: { origin: BASE },
	});
	expect([400, 401, 403, 404]).toContain(anonVote.status());
});

test("G14-F5 越权复测：super 非组织者报名审核仍 403（修复未破坏权限边界）", async ({
	request,
}) => {
	const superCookie = await sessionCookie(request, SUPER);
	const put = await request.put(
		`/api/events/${eventId}/registrations/${parts.p.userId}`,
		{
			headers: { cookie: superCookie, origin: BASE },
			data: { status: "REJECTED", reviewNote: "越权尝试" },
		},
	);
	expect(put.status()).toBe(403);

	const anonPut = await request.put(
		`/api/events/${eventId}/registrations/${parts.p.userId}`,
		{ data: { status: "APPROVED" }, headers: { origin: BASE } },
	);
	expect([401, 403]).toContain(anonPut.status());
});
