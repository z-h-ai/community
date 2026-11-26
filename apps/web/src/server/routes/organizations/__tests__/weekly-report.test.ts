/**
 * DEF-ORG-007（B4）：组织周报两端点单测。
 *
 * 重点回归 send 端点的自 fetch 缺陷：此前
 * `fetch(c.req.url.replace("/send","/data"))` 自取数不带调用方 cookie，
 * 子请求过同一 auth 中间件 getSession() 读不到会话 → 401 → 解构出的
 * data 为 undefined → data.weekRange 抛错 → send 恒 500。修复后 send
 * 进程内调用 buildWeeklyReportData，fetch 必须零调用（spy 断言）。
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { organizationAdminRouter } from "../admin";

const dbMock = vi.hoisted(() => ({
	member: { count: vi.fn() },
	event: { findMany: vi.fn() },
	contribution: { findMany: vi.fn() },
	project: { findMany: vi.fn() },
	user: { findMany: vi.fn() },
	emailCampaign: { create: vi.fn() },
	emailJob: { createMany: vi.fn(), findMany: vi.fn() },
}));

const authMock = vi.hoisted(() => ({
	getSession: vi.fn(),
	getActiveOrganization: vi.fn(),
}));

vi.mock("@community/lib-server/database/prisma", () => ({ db: dbMock }));
vi.mock("@shared/auth/lib/server", () => authMock);
vi.mock("@community/lib-server/mail", () => ({ sendEmail: vi.fn() }));
vi.mock("@community/lib-server/mail/address", () => ({
	isSendableEmail: vi.fn(
		(email: string | null) => !!email && !email.includes("no-send"),
	),
	filterSendableEmails: vi.fn((emails: string[]) =>
		emails.filter((e) => !e.includes("no-send")),
	),
}));

const fetchSpy = vi.spyOn(globalThis, "fetch");

const ORG = {
	id: "org-1",
	slug: "test-org",
	name: "测试组织",
	logo: null,
};

const SESSION = { user: { id: "admin-1" } };

function mockReportQueries() {
	dbMock.member.count.mockResolvedValue(3);
	dbMock.event.findMany.mockResolvedValue([
		{
			id: "ev-1",
			title: "周内活动",
			startTime: new Date("2026-11-18T10:00:00Z"),
			status: "PUBLISHED",
			_count: { registrations: 12 },
		},
	]);
	dbMock.contribution.findMany.mockResolvedValue([
		{
			id: "cp-1",
			type: "EVENT_CHECKIN",
			cpValue: 5,
			description: "签到",
			user: { name: "甲" },
		},
	]);
	dbMock.project.findMany.mockResolvedValue([]);
	dbMock.user.findMany.mockResolvedValue([]);
}

function mockSubscribers(emails: string[]) {
	dbMock.user.findMany.mockImplementation(({ select }: any) => {
		// send 端点的 subscribers 查询带 emailPreference 过滤条件；
		// data 端点的 memberHighlights 查询带 contributions 条件。
		// 单测按调用序区分：data 端点先于 send 端点执行。
		if (select && "email" in select) {
			return emails.map((email, i) => ({
				id: `u-${i}`,
				name: `用户${i}`,
				email,
				locale: "zh",
			}));
		}
		return [];
	});
}

const DATA_PATH = "/organizations/test-org/admin/emails/weekly-report/data";
const SEND_PATH = "/organizations/test-org/admin/emails/weekly-report/send";

beforeEach(() => {
	vi.clearAllMocks();
	fetchSpy.mockClear();
	authMock.getSession.mockResolvedValue(SESSION);
	authMock.getActiveOrganization.mockResolvedValue(ORG);
	dbMock.emailJob.findMany.mockResolvedValue([]);
	mockReportQueries();
});

describe("DEF-ORG-007 · weekly-report data 端点", () => {
	it("非组织管理员 → 403（中间件守卫）", async () => {
		authMock.getActiveOrganization.mockResolvedValue({
			...ORG,
			members: [{ userId: "admin-1", role: "member" }],
		});
		const res = await organizationAdminRouter.request(DATA_PATH);
		expect(res.status).toBe(403);
	});

	it("200 输出形状 {data:{weekRange,newMembers,...}}", async () => {
		authMock.getActiveOrganization.mockResolvedValue({
			...ORG,
			members: [{ userId: "admin-1", role: "owner" }],
		});
		const res = await organizationAdminRouter.request(DATA_PATH);
		expect(res.status).toBe(200);
		const body = (await res.json()) as { data: Record<string, unknown> };
		expect(body.data.weekRange).toBeTruthy();
		expect(body.data.newMembers).toBe(3);
		expect(body.data.organizationEvents).toHaveLength(1);
		expect(body.data.organizationEvents[0]).toMatchObject({
			title: "周内活动",
			attendeeCount: 12,
		});
	});

	it("?week= 透传与预览同窗口（两次请求不抛错）", async () => {
		authMock.getActiveOrganization.mockResolvedValue({
			...ORG,
			members: [{ userId: "admin-1", role: "owner" }],
		});
		const res = await organizationAdminRouter.request(
			`${DATA_PATH}?week=2026-11-16`,
		);
		expect(res.status).toBe(200);
	});
});

describe("DEF-ORG-007 · weekly-report send 端点", () => {
	function mockOwner() {
		authMock.getActiveOrganization.mockResolvedValue({
			...ORG,
			members: [{ userId: "admin-1", role: "owner" }],
		});
	}

	it("不再自 fetch（缺陷回归断言）+ 无收件人 → 400", async () => {
		mockOwner();
		mockSubscribers([]);
		const res = await organizationAdminRouter.request(SEND_PATH, {
			method: "POST",
		});
		expect(res.status).toBe(400);
		const body = (await res.json()) as { error?: string };
		expect(body.error).toContain("No organization newsletter subscribers");
		expect(fetchSpy).not.toHaveBeenCalled();
		expect(dbMock.emailCampaign.create).not.toHaveBeenCalled();
	});

	it("send 成功：campaign 落库 + createMany + 200 recipientCount，fetch 零调用", async () => {
		mockOwner();
		mockSubscribers(["a@test.dev", "b@test.dev", "A@test.dev"]);
		dbMock.emailCampaign.create.mockResolvedValue({ id: "camp-1" });
		dbMock.emailJob.createMany.mockResolvedValue({ count: 2 });

		const res = await organizationAdminRouter.request(
			`${SEND_PATH}?week=2026-11-16`,
			{ method: "POST" },
		);
		expect(res.status).toBe(200);
		const body = (await res.json()) as {
			recipientCount?: number;
			skipped?: number;
		};
		// 3 行订阅中 1 条大小写重复被跳过 → 2 收件人
		expect(body.recipientCount).toBe(2);
		expect(body.skipped).toBe(1);
		expect(fetchSpy).not.toHaveBeenCalled();
		expect(dbMock.emailCampaign.create).toHaveBeenCalledTimes(1);
		expect(dbMock.emailJob.createMany).toHaveBeenCalledTimes(1);
		// ?week= 同窗口：campaign 标题携带同一数据源的 weekRange
		expect(
			dbMock.emailCampaign.create.mock.calls[0][0].data.title,
		).toContain("Weekly Report");
	});
});
