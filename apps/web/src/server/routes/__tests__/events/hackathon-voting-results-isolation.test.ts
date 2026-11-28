import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F1）：黑客松投票结果页只列出活动作品。
//
// GET /api/events/:eventId/voting-results 是访客可读的赛果榜。报名链挂上的
// 个人作品（project.isSubmission=false）若被组织者审核通过，会出现在榜单里。

const { findEventByIdOrShortId, dbMock } = vi.hoisted(() => ({
	findEventByIdOrShortId: vi.fn(),
	dbMock: {
		eventProjectSubmission: {
			findMany: vi.fn(),
		},
	},
}));

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession: vi.fn() } },
}));

vi.mock("@community/lib-server/database", () => ({
	findEventByIdOrShortId,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

import hackathonApp from "../../hackathon";

const ACTIVE_STATUSES = ["APPROVED", "PENDING"];

beforeEach(() => {
	vi.clearAllMocks();
	findEventByIdOrShortId.mockResolvedValue({
		id: "event-1",
		type: "HACKATHON",
		hackathonConfig: null,
	});
	dbMock.eventProjectSubmission.findMany.mockResolvedValue([]);
});

describe("GET /events/:eventId/voting-results（赛果榜）只返回活动作品", () => {
	it("where.project 同时带 communityUseAuth 与 isSubmission=true", async () => {
		const res = await hackathonApp.request(
			"/events/event-1/voting-results",
		);

		expect(res.status).toBe(200);
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledTimes(1);
		const arg = dbMock.eventProjectSubmission.findMany.mock.calls[0][0];
		expect(arg.where).toStrictEqual({
			eventId: "event-1",
			status: { in: ["APPROVED", "AWARDED"] },
			project: { communityUseAuth: true, isSubmission: true },
			user: {
				eventRegistrations: {
					some: {
						eventId: "event-1",
						status: { in: ACTIVE_STATUSES },
					},
				},
			},
		});
	});
});
