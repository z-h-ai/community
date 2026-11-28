import { PUBLIC_SUBMISSION_STATUSES } from "@/features/event-submissions/constants";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F1）：个人作品绝不出现在活动的公开作品读面。
//
// 报名开启「需要作品关联」时，报名链会把报名人选的个人作品
// （project.isSubmission=false）写一条 eventProjectSubmission，此后该个人作品
// 就混进了活动作品集合（画廊/榜单/投票统计/投稿详情）。作品只有两类：
// 活动投稿流创建的 isSubmission=true，作品库创建的 isSubmission=false。
// 这里钉死所有面向访客的活动作品查询都带 project.isSubmission=true；
// 管理面（作者/组织者看自己关联的作品）不受影响。

const { getSession, dbMock, findEventByIdOrShortId } = vi.hoisted(() => ({
	getSession: vi.fn(),
	findEventByIdOrShortId: vi.fn(),
	dbMock: {
		eventProjectSubmission: {
			findMany: vi.fn(),
			findUnique: vi.fn(),
		},
		projectVote: {
			count: vi.fn(),
			findMany: vi.fn(),
		},
		eventRegistration: {
			count: vi.fn(),
		},
		member: {
			findUnique: vi.fn(),
		},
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

const PUBLIC_STATUSES = ["SUBMITTED", "UNDER_REVIEW", "APPROVED", "AWARDED"];
const ACTIVE_STATUSES = ["APPROVED", "PENDING"];

function userSummary(id: string) {
	return {
		id,
		name: `用户-${id}`,
		image: null,
		username: `user-${id}`,
		email: `${id}@test.local`,
		bio: null,
		userRoleString: null,
		phoneNumber: null,
		wechatId: null,
		region: null,
		currentWorkOn: null,
	};
}

interface BuildSubmissionOverrides {
	isSubmission?: boolean;
	communityUseAuth?: boolean;
}

/** 一条投稿的完整形状（对齐 submissionInclude），isSubmission 决定作品归属 */
function buildSubmission(overrides: BuildSubmissionOverrides = {}) {
	const leaderId = "leader-1";
	return {
		id: "sub-1",
		eventId: "event-1",
		projectId: "project-1",
		userId: "submitter-1",
		status: "SUBMITTED",
		title: "作品标题",
		description: "作品描述",
		demoUrl: null,
		submittedAt: new Date("2026-01-01T00:00:00.000Z"),
		updatedAt: new Date("2026-01-01T00:00:00.000Z"),
		project: {
			id: "project-1",
			userId: leaderId,
			title: "作品标题",
			tagline: "一句话介绍",
			description: "作品描述",
			url: null,
			communityUseAuth: overrides.communityUseAuth ?? true,
			isSubmission: overrides.isSubmission ?? true,
			customFields: null,
			screenshots: [],
			attachments: [],
			members: [],
			user: userSummary(leaderId),
			_count: { votes: 0, members: 1 },
		},
		user: userSummary("submitter-1"),
		event: {
			id: "event-1",
			title: "活动标题",
			startTime: null,
			endTime: null,
			organizerId: "organizer-1",
			organizationId: null,
			type: "HACKATHON",
			requireProjectSubmission: true,
			submissionsEnabled: true,
			hackathonConfig: null,
			votingOpen: false,
			projectSubmissionDeadline: null,
			submissionFormConfig: null,
		},
		reviewer: null,
		awards: [],
	};
}

/** 报名链挂上的个人作品：已授权社区展示，但 isSubmission=false */
const LINKED_PERSONAL_WORK = {
	isSubmission: false,
	communityUseAuth: true,
};

const SUBMISSION_EVENT = {
	id: "event-1",
	type: "HACKATHON",
	requireProjectSubmission: true,
	submissionsEnabled: true,
	hackathonConfig: null,
};

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(null);
	findEventByIdOrShortId.mockResolvedValue(SUBMISSION_EVENT);
	dbMock.eventProjectSubmission.findMany.mockResolvedValue([]);
	dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
		buildSubmission(),
	);
	dbMock.projectVote.count.mockResolvedValue(0);
	dbMock.projectVote.findMany.mockResolvedValue([]);
	dbMock.eventRegistration.count.mockResolvedValue(0);
});

describe("GET /events/:eventId/submissions（公开画廊）只返回活动作品", () => {
	it("where.project 同时带 communityUseAuth 与 isSubmission=true", async () => {
		const res = await app.request("/events/event-1/submissions");

		expect(res.status).toBe(200);
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledTimes(1);
		const arg = dbMock.eventProjectSubmission.findMany.mock.calls[0][0];
		expect(arg.where).toStrictEqual({
			eventId: "event-1",
			status: { in: PUBLIC_STATUSES },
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
		// 公开状态集合与直接查看判定（canViewProjectOutsideEvent）共用同一常量——
		// 同一对象，而非另抄一份
		expect(arg.where.status.in).toBe(PUBLIC_SUBMISSION_STATUSES);
	});
});

describe("GET /events/:eventId/votes/stats（投票统计）只统计活动作品", () => {
	it("where.project 同时带 communityUseAuth 与 isSubmission=true", async () => {
		const res = await app.request("/events/event-1/votes/stats");

		expect(res.status).toBe(200);
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledTimes(1);
		const arg = dbMock.eventProjectSubmission.findMany.mock.calls[0][0];
		expect(arg.where).toStrictEqual({
			eventId: "event-1",
			status: { in: PUBLIC_STATUSES },
			project: { communityUseAuth: true, isSubmission: true },
		});
		expect(arg.where.status.in).toBe(PUBLIC_SUBMISSION_STATUSES);
	});
});

describe("GET /submissions/:submissionId（公开投稿详情）不向访客提供被关联的个人作品", () => {
	it("访客 × 报名链关联的个人作品 → 404", async () => {
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission(LINKED_PERSONAL_WORK),
		);

		const res = await app.request("/submissions/sub-1");

		expect(res.status).toBe(404);
	});

	it("访客 × 活动作品 → 200（活动作品照常公开展示）", async () => {
		const res = await app.request("/submissions/sub-1");

		expect(res.status).toBe(200);
		const payload = await res.json();
		expect(payload.success).toBe(true);
		expect(payload.data.id).toBe("sub-1");
	});

	it("作者本人 × 被关联的个人作品 → 200（管理面不被打断）", async () => {
		getSession.mockResolvedValue({ user: { id: "leader-1" } });
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission(LINKED_PERSONAL_WORK),
		);

		const res = await app.request("/submissions/sub-1");

		expect(res.status).toBe(200);
	});

	it("活动组织者 × 被关联的个人作品 → 200（组织者仍可查看报名关联作品）", async () => {
		getSession.mockResolvedValue({ user: { id: "organizer-1" } });
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission(LINKED_PERSONAL_WORK),
		);

		const res = await app.request("/submissions/sub-1");

		expect(res.status).toBe(200);
	});

	it("访客 × 未授权社区展示的活动作品 → 404（既有口径不变）", async () => {
		dbMock.eventProjectSubmission.findUnique.mockResolvedValue(
			buildSubmission({ isSubmission: true, communityUseAuth: false }),
		);

		const res = await app.request("/submissions/sub-1");

		expect(res.status).toBe(404);
	});
});
