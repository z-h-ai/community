import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：「社区作品总数」只统计个人作品。
//
// /api/projects/public 等公开作品面已按 isSubmission=false 过滤；社区指标若仍
// 裸数全部 project，会把活动投稿流创建的活动作品（isSubmission=true）算进去，
// 总数与列表口径对不上。

const { dbMock } = vi.hoisted(() => ({
	dbMock: {
		event: { count: vi.fn() },
		project: { count: vi.fn() },
		user: { count: vi.fn() },
	},
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));

import { communityStatsRouter } from "../community-stats";

beforeEach(() => {
	vi.clearAllMocks();
	dbMock.event.count.mockResolvedValue(12);
	dbMock.project.count.mockResolvedValue(7);
	dbMock.user.count.mockResolvedValue(6000);
});

describe("GET /community-stats（社区指标）作品总数只统计个人作品", () => {
	it("project.count 带 isSubmission=false，totalProjects 取该计数", async () => {
		const res = await communityStatsRouter.request("/community-stats");

		expect(res.status).toBe(200);
		expect(dbMock.project.count).toHaveBeenCalledTimes(1);
		expect(dbMock.project.count).toHaveBeenCalledWith({
			where: { isSubmission: false },
		});
		const payload = await res.json();
		expect(payload.totalProjects).toBe(7);
	});
});
