import { PUBLIC_SUBMISSION_STATUSES } from "@/features/event-submissions/constants";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F1）：活动详情 SSR 的作品集合只含活动作品。
//
// getEventProjectSubmissions 供 GET /api/events/:id/project-submissions 使用
// （活动页「作品」Tab 的数据源）。此前 where 只按 eventId/status/提交人报名态
// 过滤，报名链挂上的个人作品（project.isSubmission=false）会一并出现在活动作品里。

const { dbMock } = vi.hoisted(() => ({
	dbMock: {
		eventProjectSubmission: {
			findMany: vi.fn(),
		},
	},
}));

vi.mock("@community/lib-server/database", () => ({
	db: dbMock,
}));

import { getEventProjectSubmissions } from "@community/lib-server/database/prisma/queries/events";

const ACTIVE_STATUSES = ["APPROVED", "PENDING"];

beforeEach(() => {
	vi.clearAllMocks();
	dbMock.eventProjectSubmission.findMany.mockResolvedValue([]);
});

describe("getEventProjectSubmissions（活动页作品集合）只返回活动作品", () => {
	it("where 带 project.isSubmission=true", async () => {
		await getEventProjectSubmissions("event-1");

		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledTimes(1);
		const arg = dbMock.eventProjectSubmission.findMany.mock.calls[0][0];
		expect(arg.where).toStrictEqual({
			eventId: "event-1",
			status: {
				in: ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "AWARDED"],
			},
			project: { isSubmission: true },
			user: {
				eventRegistrations: {
					some: {
						eventId: "event-1",
						status: { in: ACTIVE_STATUSES },
					},
				},
			},
		});
		// 公开状态集合与画廊、直接查看判定共用同一常量——同一对象，而非另抄一份
		expect(arg.where.status.in).toBe(PUBLIC_SUBMISSION_STATUSES);
	});
});
