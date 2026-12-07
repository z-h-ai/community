import { beforeEach, describe, expect, it, vi } from "vitest";

// 投稿链报名态语义 · 演进史：
//
// - DEF-EVENTS-007（B2）：投稿门收紧为 APPROVED-only，403 文案
//   「报名审核通过后才能提交作品」（本文件当时钉死该文案，防止回退到
//   投票语境「才能投票」）。
// - HH-ITER-R1-A2（本票）：报名/提交时间解耦——投稿资格不再依赖报名状态
//   （create 分支删除 ensureParticipant 硬闸），任何登录用户只要过
//   「投稿开关 / 提交截止 / endTime」三闸即可提交；报名截止只管报名。
//
// 本文件随之改钉新口径：未报名/PENDING 用户不再被 403 拦截，
// 而是按三闸顺序命中后续闸（400 语义），且全链路不再出现报名语境文案。
//
// 201 完整成功路径由 dev 实测覆盖（见 HH-ITER-R1 RESULTS），
// 单测层只锁闸序（报名闸已不在链上）。

const { getSession, findEventByIdOrShortId, dbMock } = vi.hoisted(() => ({
	getSession: vi.fn(),
	findEventByIdOrShortId: vi.fn(),
	dbMock: {
		eventRegistration: { findUnique: vi.fn() },
	},
}));

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database", () => ({
	findEventByIdOrShortId,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

import app from "../../event-projects";

const SESSION = { user: { id: "user-1" } };

function makeEvent(overrides: Record<string, unknown> = {}) {
	return {
		id: "event-1",
		type: "HACKATHON",
		organizerId: "organizer-1",
		organizationId: null,
		requireProjectSubmission: true,
		submissionsEnabled: true,
		submissionFormConfig: null,
		projectSubmissionDeadline: null,
		endTime: null,
		hackathonConfig: null,
		submissionsOpen: true,
		...overrides,
	};
}

function postSubmission() {
	return app.request("/events/event-1/submissions", {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify({
			name: "测试作品",
			communityUseAuthorization: false,
		}),
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(SESSION);
	findEventByIdOrShortId.mockResolvedValue(makeEvent());
});

describe("投稿链报名态解耦（HH-ITER-R1-A2）", () => {
	it("未报名用户投稿 → 不再 403，继续走后续闸（开关关闭时 400 disabled）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue(null);
		findEventByIdOrShortId.mockResolvedValue(
			makeEvent({ submissionsOpen: false }),
		);

		const res = await postSubmission();

		expect(res.status).toBe(400);
		const text = await res.text();
		expect(text).toContain("Project submissions are closed");
		// 解耦核心断言：报名语境文案不再出现在投稿链路
		expect(text).not.toContain("报名审核通过后才能提交作品");
	});

	it("未报名 + 投稿截止已过 → 400 deadline（不是 403 报名闸）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue(null);
		findEventByIdOrShortId.mockResolvedValue(
			makeEvent({
				projectSubmissionDeadline: new Date(Date.now() - 60_000),
			}),
		);

		const res = await postSubmission();

		expect(res.status).toBe(400);
		const text = await res.text();
		expect(text).toContain("Project submission deadline has passed");
		expect(text).not.toContain("报名审核通过后才能提交作品");
	});

	it("未报名 + endTime 已过 → 400 活动已结束（SUBMIT-ENTRY-UNCLOSED 同闸）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue(null);
		findEventByIdOrShortId.mockResolvedValue(
			makeEvent({ endTime: new Date(Date.now() - 60_000) }),
		);

		const res = await postSubmission();

		expect(res.status).toBe(400);
		const text = await res.text();
		expect(text).toContain("活动已结束，无法提交作品");
		expect(text).not.toContain("报名审核通过后才能提交作品");
	});

	it("未报名 + 三闸全过 → 不再被报名闸拦（越过 403 进入提交流程）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue(null);
		// 三闸全过时流程进入 db 写入段；本单测不 mock tx 链，只需断言
		// 失败不再来自报名闸（403/报名文案）
		const res = await postSubmission();

		expect(res.status).not.toBe(403);
		const text = await res.text();
		expect(text).not.toContain("报名审核通过后才能提交作品");
	});

	it("PENDING 报名用户投稿 → 同样放行报名闸（与未报名同口径）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue({
			id: "reg-1",
			eventId: "event-1",
			userId: "user-1",
			status: "PENDING",
		});
		findEventByIdOrShortId.mockResolvedValue(
			makeEvent({ submissionsOpen: false }),
		);

		const res = await postSubmission();

		expect(res.status).toBe(400);
		const text = await res.text();
		expect(text).toContain("Project submissions are closed");
		expect(text).not.toContain("报名审核通过后才能提交作品");
	});
});
