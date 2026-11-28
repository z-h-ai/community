import { PUBLIC_SUBMISSION_STATUSES } from "@/features/event-submissions/constants";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F1 / F2）：首页作品墙只展示活动作品，社区作品总数只统计个人作品。
//
// loadRealWall 镜像 GET /api/events/:eventId/submissions 的公开可见门
// （status ∧ project.communityUseAuth ∧ project.isSubmission ∧ 提交人有效报名），
// 作品墙与该接口必须同口径——报名链挂上的个人作品（project.isSubmission=false）
// 不上首页墙。
// 首页「社区作品」指标则与 /api/projects/public 等公开作品面同口径：只数个人
// 作品，否则活动投稿流创建的活动作品会被算进总数，与列表对不上。

const { dbMock, getEvents } = vi.hoisted(() => ({
	getEvents: vi.fn(),
	dbMock: {
		event: {
			findMany: vi.fn(),
			count: vi.fn(),
		},
		eventProjectSubmission: {
			findMany: vi.fn(),
		},
		eventRegistration: {
			groupBy: vi.fn(),
		},
		user: {
			count: vi.fn(),
			findMany: vi.fn(),
		},
		project: {
			count: vi.fn(),
		},
	},
}));

// DEMO_JSON 关闭：走真实读取路径
vi.mock("@/server/demo", () => ({
	createDemoReader: vi.fn(() => null),
}));

vi.mock("@/modules/shared/auth/lib/server", () => ({
	getSession: vi.fn(async () => null),
}));

vi.mock("@community/lib-server/database/prisma/queries/events", () => ({
	getEvents,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

import { loadHomeData } from "../load-home-data";

const WALL_EVENT = {
	id: "event-1",
	shortId: "ev-wall",
	title: "作品墙活动",
	startTime: new Date("2026-12-01T00:00:00.000Z"),
	type: "HACKATHON",
	submissionsEnabled: true,
	requireProjectSubmission: true,
	showVotesOnGallery: true,
};

beforeEach(() => {
	vi.clearAllMocks();
	getEvents.mockResolvedValue({ events: [] });
	// event.findMany 有三处调用：往期活动（COMPLETED）/ 作品墙候选（PUBLISHED）/
	// 列表场次名额——按 where 分流，只有作品墙候选返回载体活动
	dbMock.event.findMany.mockImplementation(
		async (args?: { where?: { status?: string } }) =>
			args?.where?.status === "PUBLISHED" ? [WALL_EVENT] : [],
	);
	dbMock.event.count.mockResolvedValue(0);
	dbMock.user.count.mockResolvedValue(0);
	dbMock.user.findMany.mockResolvedValue([]);
	dbMock.project.count.mockResolvedValue(0);
	dbMock.eventRegistration.groupBy.mockResolvedValue([]);
	dbMock.eventProjectSubmission.findMany.mockResolvedValue([]);
});

describe("首页作品墙（真实路径）只取活动作品", () => {
	it("where.project 同时带 communityUseAuth 与 isSubmission=true", async () => {
		const data = await loadHomeData("zh");

		expect(data.mode).toBe("real");
		expect(data.available).toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledTimes(1);
		const arg = dbMock.eventProjectSubmission.findMany.mock.calls[0][0];
		expect(arg.where).toStrictEqual({
			eventId: "event-1",
			status: {
				in: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "AWARDED"],
			},
			project: { communityUseAuth: true, isSubmission: true },
			user: {
				eventRegistrations: {
					some: {
						eventId: "event-1",
						status: { in: ["APPROVED", "PENDING"] },
					},
				},
			},
		});
		// 公开状态集合与画廊、直接查看判定共用同一常量——同一对象，而非另抄一份
		expect(arg.where.status.in).toBe(PUBLIC_SUBMISSION_STATUSES);
	});
});

describe("首页社区指标：作品总数只统计个人作品", () => {
	it("project.count 带 isSubmission=false，stats.projects 取该计数", async () => {
		dbMock.project.count.mockResolvedValue(7);

		const data = await loadHomeData("zh");

		expect(data.available).toBe(true);
		expect(dbMock.project.count).toHaveBeenCalledTimes(1);
		expect(dbMock.project.count).toHaveBeenCalledWith({
			where: { isSubmission: false },
		});
		expect(data.stats?.projects).toBe(7);
	});
});
