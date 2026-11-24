import { expect, test } from "@playwright/test";

/**
 * G14-A · 组织申请审核传播 E2E（ADMIN 域，核心用例 core-cases.json G14 拆分）
 *
 * 链路：真实用户提交组织申请（前置：API 真实提交，见 run 记录）→
 * super_admin 后台 /admin/applications 审批（approve + reject 两分支）→
 * 副作用回读（成员页 /orgs/{slug}/members、通知中心、刷新后状态）→
 * 越权矩阵（anon/plain/operation_admin 直打 review API 拒绝）→ 移动视口。
 *
 * 运行（复用外部 9003 实例，不起 dev 进程）：
 *   E2E_SKIP_WEB_SERVER=1 E2E_BASE_URL=http://localhost:9003 \
 *   G14_EVIDENCE_DIR=<evidence 绝对路径> \
 *   pnpm exec playwright test tests/admin-g14-org-applications.e2e.spec.ts \
 *     --config=playwright.config.ts --workers=1
 *
 * 凭据为隔离库 fixture（v32-admin- 前缀，dev-seed/本轮重置维护），
 * 申请数据为真实 API 提交产物（PENDING cmwv2wr73… / cmwv2xx31…），
 * 全程不直改库冒充用户操作；DB 侧证据由 spec 外 psql 采集存档。
 */

const BASE = process.env.E2E_BASE_URL ?? "http://localhost:9003";
const EV = process.env.G14_EVIDENCE_DIR ?? "/tmp/g14-evidence";

const SUPER = {
	email: "v32-admin-super@example.com",
	password: "Test-v32-Super-Pass",
};
const PLAIN = {
	email: "v32-admin-plain-qf@example.com",
	password: "Test-v32-Plain-Pass",
};
// approve 分支申请者：A0 内动态注册新用户（approve 会成员化，固定账号不可复用）
let APPLICANT_A = {
	email: "",
	password: "",
};
// 越权矩阵探测者（operation_admin 持平台角色但无 MANAGE_ORGANIZATIONS）
const OP = {
	email: "v32-admin-admin@example.com",
	password: "Test-v32-Admin-Pass",
};
const M2 = {
	email: "v32-admin-member-2@example.com",
	password: "Test-v32-Member2-Pass",
};

// 申请人显示名（A0 内动态注册并写入，作为审核卡片与成员页断言锚点）
let APPLICANT_A_NAME = "v34adm-申请者甲"; // PENDING → approve
const APPLICANT_B_NAME = "v34adm-申请者乙"; // PENDING → reject
const ORG_NAME = "v32-admin-组织-01";
const ORG_SLUG = "v32-admin-org-01";

test.describe.configure({ mode: "serial" });

// A0 提交/回读的 PENDING 申请 id（A5 幂等复验锚点）
let approvingApplicationId = "";
let rejectingApplicationId = "";

test.use({ viewport: { width: 1440, height: 900 } });

async function uiLogin(
	page: import("@playwright/test").Page,
	creds: { email: string; password: string },
) {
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

async function sessionCookie(
	request: import("@playwright/test").APIRequestContext,
	creds: { email: string; password: string },
): Promise<string> {
	const res = await request.post("/api/auth/sign-in/email", {
		data: creds,
		// better-auth origin 校验：APIRequestContext 不自动携带 Origin，
		// 缺失时 403 MISSING_OR_NULL_ORIGIN
		headers: { origin: BASE },
	});
	if (!res.ok()) {
		const errBody = await res.text();
		throw new Error(
			`sign-in failed for ${creds.email}: ${res.status()} ${errBody.slice(0, 200)}`,
		);
	}
	const headers = res.headersArray();
	const cookies = headers
		.filter((h) => h.name.toLowerCase() === "set-cookie")
		.map((h) => h.value.split(";")[0]);
	return cookies.join("; ");
}

async function resolveUserId(
	request: import("@playwright/test").APIRequestContext,
	creds: { email: string; password: string },
): Promise<string> {
	const cookie = await sessionCookie(request, creds);
	const res = await request.get("/api/auth/get-session", {
		headers: { cookie },
	});
	const body = (await res.json()) as { user?: { id?: string } };
	return body?.user?.id ?? "";
}

test("G14-A0 前置：申请者甲/乙经真实注册+完善资料+提交组织申请", async ({
	request,
}) => {
	// 申请提交端点真实链路：注册（sign-up/email）→ 资料完善（profile/update）→
	// 成员查重 → 邀请人校验 → 内容审核 → PENDING。
	// 甲每次运行动态注册新用户（approve 会成员化，固定账号不可复用）；
	// 乙=member-2（reject 不成员化，可复用；400 重复 PENDING 时回读既有 id）。
	// 邀请人 member-1 为该组织 APPROVED 成员。全程真实 API，不直改库。
	const member1Id = "v32-admin-user-member-1";
	const stamp = Date.now().toString(36).slice(-6);
	APPLICANT_A_NAME = `v34adm-申请者甲-${stamp}`;
	const newbCreds = {
		email: `v34adm-applicant-${stamp}@example.com`,
		password: "Test-v34adm-Applicant-Pass",
	};
	APPLICANT_A = newbCreds;
	// 资料（手机号/微信号/用户名需全库唯一，按 stamp 参数化）
	const makeProfile = (suffix: string) => ({
		region: "上海市",
		gender: "FEMALE",
		phoneNumber: `1380000${suffix}`,
		wechatId: `v34adm_wx_${suffix}`,
		bio: "G14-A 组织申请审核传播 E2E 测试申请者。",
		userRoleString: "测试员",
		currentWorkOn: "G14A 测试",
		lifeStatus: "测试中",
	});

	const superCookie = await sessionCookie(request, SUPER);
	const resolveExistingPending = async (userId: string): Promise<string> => {
		const res = await request.get(
			"/api/admin/organizations/applications?status=PENDING&limit=50",
			{ headers: { cookie: superCookie } },
		);
		const body = (await res.json()) as {
			applications?: { id: string; user?: { id?: string } }[];
		};
		const hit = body.applications?.find((a) => a.user?.id === userId);
		return hit?.id ?? "";
	};

	// 甲：真实注册新用户
	const signupRes = await request.post("/api/auth/sign-up/email", {
		data: { name: APPLICANT_A_NAME, ...newbCreds },
		headers: { origin: BASE },
	});
	expect(signupRes.status()).toBe(200);
	const aCookie = await sessionCookie(request, newbCreds);
	const profileRes = await request.post("/api/profile/update", {
		headers: { cookie: aCookie },
		data: {
			username: `v34adm_a_${stamp}`,
			...makeProfile(`09${stamp}`),
		},
	});
	if (!profileRes.ok()) {
		const errBody = await profileRes.text();
		throw new Error(
			`profile A update failed: ${profileRes.status()} ${errBody.slice(0, 200)}`,
		);
	}
	const resA = await request.post("/api/organizations/applications", {
		headers: { cookie: aCookie },
		data: { organizationId: ORG_SLUG, inviterId: member1Id },
	});
	if (resA.status() === 400) {
		approvingApplicationId = await resolveExistingPending(
			await resolveUserId(request, newbCreds),
		);
	} else {
		expect(resA.status()).toBe(200);
		const bodyA = (await resA.json()) as {
			application?: { id: string; status: string };
		};
		expect(bodyA.application?.status).toBe("PENDING");
		approvingApplicationId = bodyA.application?.id ?? "";
	}
	expect(approvingApplicationId.length).toBeGreaterThan(0);

	const m2Cookie = await sessionCookie(request, M2);
	const resB = await request.post("/api/organizations/applications", {
		headers: { cookie: m2Cookie },
		data: { organizationId: ORG_SLUG, inviterId: member1Id },
	});
	if (resB.status() === 400) {
		rejectingApplicationId = await resolveExistingPending(
			await resolveUserId(request, M2),
		);
	} else {
		expect(resB.status()).toBe(200);
		const bodyB = (await resB.json()) as {
			application?: { id: string; status: string };
		};
		expect(bodyB.application?.status).toBe("PENDING");
		rejectingApplicationId = bodyB.application?.id ?? "";
	}
	expect(rejectingApplicationId.length).toBeGreaterThan(0);
});

test("G14-A1 super 后台审批通过申请者甲（弹窗确认 + toast）", async ({
	page,
}) => {
	await uiLogin(page, SUPER);
	await page.goto("/admin/applications");
	await page.waitForLoadState("networkidle");
	await expect(
		page.getByText("组织申请审批", { exact: false }).first(),
	).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/01-admin-applications-list.png`,
		fullPage: true,
	});

	// 申请者甲卡片：申请列表容器（.space-y-4）直接子卡片，仅 PENDING 卡有审核区
	// （同用户可能有历史终态记录，PENDING 卡唯一——待审核分段下取第一条）
	await page.getByRole("button", { name: "待审核" }).click();
	await page.waitForLoadState("networkidle");
	const cardA = page
		.locator("div.space-y-4 > div")
		.filter({ hasText: `申请人：${APPLICANT_A_NAME}` })
		.first();
	await expect(cardA).toBeVisible();

	await cardA
		.locator("textarea")
		.fill("G14-A E2E 审核通过：成员页/通知/审计副作用全链验证");
	await page.screenshot({
		path: `${EV}/desktop-1440/02-approve-note-filled.png`,
		fullPage: true,
	});

	await cardA.getByRole("button", { name: "通过" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(
		dialog.getByText("确认通过该组织申请？", { exact: false }),
	).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/03-approve-confirm-dialog.png`,
	});
	await dialog.getByRole("button", { name: "确认通过" }).click();
	await page
		.getByText("已通过该组织申请", { exact: false })
		.first()
		.waitFor({ state: "visible", timeout: 15000 });
	await page.screenshot({
		path: `${EV}/desktop-1440/04-approve-success-toast.png`,
		fullPage: true,
	});
});

test("G14-A2 刷新回读：申请者甲状态 APPROVED", async ({ page }) => {
	await uiLogin(page, SUPER);
	await page.goto("/admin/applications");
	await page.waitForLoadState("networkidle");
	// 默认筛选为「待审核」；切到「已通过」分段回读甲
	await page.getByRole("button", { name: "已通过" }).click();
	await page.waitForLoadState("networkidle");
	const aCard = page
		.locator("div.space-y-4 > div")
		.filter({ hasText: `申请人：${APPLICANT_A_NAME}` })
		.first();
	await expect(aCard).toBeVisible();
	await expect(aCard.getByText("已通过").first()).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/05-after-approve-reread.png`,
		fullPage: true,
	});

	// API 回读（同 super 会话页面上下文）
	const res = await page.request.get(
		"/api/admin/organizations/applications?status=APPROVED&limit=50",
	);
	expect(res.status()).toBe(200);
	const body = (await res.json()) as {
		applications?: { user?: { name?: string } }[];
	};
	const approvedNames = JSON.stringify(body);
	expect(approvedNames).toContain(APPLICANT_A_NAME);
});

test("G14-A3 super 审批驳回申请者乙 + 刷新回读 REJECTED", async ({ page }) => {
	await uiLogin(page, SUPER);
	await page.goto("/admin/applications");
	await page.waitForLoadState("networkidle");
	// 默认分段即「待审核」，乙 PENDING 卡唯一
	const cardB = page
		.locator("div.space-y-4 > div")
		.filter({ hasText: `申请人：${APPLICANT_B_NAME}` })
		.first();
	await expect(cardB).toBeVisible();
	await cardB
		.locator("textarea")
		.fill("G14-A E2E 驳回分支：通知应为申请被拒绝");
	await cardB.getByRole("button", { name: "拒绝" }).click();
	const dialog = page.getByRole("alertdialog");
	await expect(
		dialog.getByText("确认驳回该组织申请？", { exact: false }),
	).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/06-reject-confirm-dialog.png`,
	});
	await dialog.getByRole("button", { name: "确认驳回" }).click();
	await page
		.getByText("已驳回该组织申请", { exact: false })
		.first()
		.waitFor({ state: "visible", timeout: 15000 });

	await page.reload();
	await page.waitForLoadState("networkidle");
	// 切「已拒绝」分段回读乙（默认筛选为待审核，乙已终态）
	await page.getByRole("button", { name: "已拒绝" }).click();
	await page.waitForLoadState("networkidle");
	const bCard = page
		.locator("div.space-y-4 > div")
		.filter({ hasText: `申请人：${APPLICANT_B_NAME}` })
		.first();
	await expect(bCard).toBeVisible();
	await expect(bCard.getByText("已拒绝").first()).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/07-after-reject-reread.png`,
		fullPage: true,
	});
});

test("G14-A4 参与者端回读：成员页含甲、不含乙；通知中心两条结果通知", async ({
	page,
}) => {
	// 成员页（甲已入会）：用申请者甲会话访问公开组织成员页
	await uiLogin(page, APPLICANT_A);
	await page.goto(`/orgs/${ORG_SLUG}/members`);
	await page.waitForLoadState("networkidle");
	await expect(
		page.getByText(APPLICANT_A_NAME, { exact: false }).first(),
	).toBeVisible();
	// 乙被驳回，不应出现在成员列表
	await expect(
		page.getByText(APPLICANT_B_NAME, { exact: false }),
	).toHaveCount(0);
	await page.screenshot({
		path: `${EV}/desktop-1440/08-org-members-after-approve.png`,
		fullPage: true,
	});

	// 通知中心：甲收到「申请通过」（归「系统」分类；actionUrl /orgs/{slug}）
	await page.goto("/notifications");
	await page.waitForLoadState("networkidle");
	// 新注册用户有「绑定手机号」提示弹层，先跳过避免遮挡
	const skipBtn = page.getByRole("button", { name: "暂时跳过" });
	if (await skipBtn.isVisible().catch(() => false)) {
		await skipBtn.click();
	}
	await page.locator('[role="tab"]').filter({ hasText: "系统" }).click();
	await page.waitForLoadState("networkidle");
	const approvedNotif = page.getByText("申请通过", { exact: false }).first();
	await expect(approvedNotif).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/09-notifications-approved-a.png`,
		fullPage: true,
	});

	// 乙收到「申请被拒绝」（同在「系统」分类）
	await uiLogin(page, M2);
	await page.goto("/notifications");
	await page.waitForLoadState("networkidle");
	await page.locator('[role="tab"]').filter({ hasText: "系统" }).click();
	await page.waitForLoadState("networkidle");
	const rejectedNotif = page
		.getByText("申请被拒绝", { exact: false })
		.first();
	await expect(rejectedNotif).toBeVisible();
	await page.screenshot({
		path: `${EV}/desktop-1440/10-notifications-rejected-m2.png`,
		fullPage: true,
	});
});

test("G14-A5 越权矩阵：review API 拒绝 anon/plain/operation_admin", async ({
	request,
}) => {
	expect(approvingApplicationId.length).toBeGreaterThan(0);
	const REVIEW_URL = `/api/admin/organizations/applications/${approvingApplicationId}/review`;
	const payload = { action: "approve", reviewNote: "越权探测" };

	// 匿名
	const anon = await request.post(REVIEW_URL, { data: payload });
	expect(anon.status()).toBe(401);

	// plain 用户（role=user）
	const plainCookie = await sessionCookie(request, PLAIN);
	const plain = await request.post(REVIEW_URL, {
		data: payload,
		headers: { cookie: plainCookie },
	});
	expect(plain.status()).toBe(403);

	// operation_admin：MANAGE_ORGANIZATIONS 仅 super_admin 持有 → 403
	const opCookie = await sessionCookie(request, OP);
	const op = await request.post(REVIEW_URL, {
		data: payload,
		headers: { cookie: opCookie },
	});
	expect(op.status()).toBe(403);

	// 幂等保护：已终态申请重复审核 → 400（super 会话）
	const superCookie = await sessionCookie(request, SUPER);
	const dup = await request.post(REVIEW_URL, {
		data: payload,
		headers: { cookie: superCookie },
	});
	expect(dup.status()).toBe(400);
	const dupBody = (await dup.json()) as { currentStatus?: string };
	expect(dupBody.currentStatus).toBe("APPROVED");
});

test("G14-A6 移动视口 390x844 后台审批页可用性与无横向溢出", async ({
	page,
	browser,
}) => {
	const ctx = await browser.newContext({
		baseURL: BASE,
		viewport: { width: 390, height: 844 },
		hasTouch: true,
	});
	const mpage = await ctx.newPage();
	await uiLogin(mpage, SUPER);
	await mpage.goto("/admin/applications");
	await mpage.waitForLoadState("networkidle");
	const overflow = await mpage.evaluate(
		() =>
			document.documentElement.scrollWidth -
			document.documentElement.clientWidth,
	);
	expect(overflow).toBeLessThanOrEqual(0);
	await mpage.screenshot({
		path: `${EV}/mobile-390/11-admin-applications-mobile.png`,
		fullPage: true,
	});
	await ctx.close();
});
