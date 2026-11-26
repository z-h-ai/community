import { beforeEach, describe, expect, it, vi } from "vitest";

// DEF-EVENTS-020（B4）· TC-EVENTS-022：投稿链报名态 403 文案回归断言。
//
// 票体断言复核（B4 源码核实）：ensureParticipant（routes/event-projects.ts）
// 的 403 文案「您需要先报名才能投票」实为投稿门（DFS 断11），已在 B2
// DEF-EVENTS-007（fe16209）随 APPROVED-only 收紧一并修正为
// 「报名审核通过后才能提交作品」。本测试把修正后的文案钉死：
// 未报名 / PENDING 报名两种被拒场景都必须返回投稿语境文案，
// 不再回退到投票语境（防止文案错位回归）。
//
// ORG 侧遗留（票体「含遗留：ORG 文案错位 P3」）核实：本仓 organizations
// 域路由无任何 ensureParticipant 类报名/投票文案守卫（403 全部为
// Forbidden/not-an-admin 语义），无错位文案实体可修——见 B4 回报。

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

const EVENT = {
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
};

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
	findEventByIdOrShortId.mockResolvedValue(EVENT);
});

describe("投稿链报名态 403 文案（DEF-EVENTS-020）", () => {
	it("未报名用户投稿 → 403 投稿语境文案（非投票语境）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue(null);

		const res = await postSubmission();

		expect(res.status).toBe(403);
		const text = await res.text();
		expect(text).toContain("报名审核通过后才能提交作品");
		expect(text).not.toContain("才能投票");
	});

	it("PENDING 报名用户投稿 → 403 同款投稿语境文案（DEF-EVENTS-007 口径）", async () => {
		dbMock.eventRegistration.findUnique.mockResolvedValue({
			id: "reg-1",
			eventId: "event-1",
			userId: "user-1",
			status: "PENDING",
		});

		const res = await postSubmission();

		expect(res.status).toBe(403);
		const text = await res.text();
		expect(text).toContain("报名审核通过后才能提交作品");
		expect(text).not.toContain("才能投票");
	});
});
