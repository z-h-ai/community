import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F1）：活动推荐卡的 AI 上下文只含活动作品。
//
// GET /api/events/:eventId/recommendations 把活动下的已通过投稿作为上下文喂给
// AI 生成推荐语，结果渲染在公开活动详情页的推荐卡上。报名链挂上的个人作品
// （project.isSubmission=false）不该进入这份上下文。

const { dbMock, generateEventRecommendations } = vi.hoisted(() => ({
	generateEventRecommendations: vi.fn(),
	dbMock: {
		event: {
			findUnique: vi.fn(),
		},
		user: {
			findUnique: vi.fn(),
		},
		eventRegistration: {
			findUnique: vi.fn(),
		},
	},
}));

vi.mock("@community/lib-server/database", () => ({
	db: dbMock,
}));

vi.mock("@community/lib-server/services/ai-recommendation", () => ({
	generateEventRecommendations,
}));

import { getEventRecommendations } from "@community/lib-server/database/prisma/queries/event-recommendations";

beforeEach(() => {
	vi.clearAllMocks();
	dbMock.event.findUnique.mockResolvedValue({
		id: "event-1",
		registrations: [],
		projectSubmissions: [],
	});
	generateEventRecommendations.mockResolvedValue({ people: [] });
});

describe("getEventRecommendations（活动推荐上下文）只取活动作品", () => {
	it("include.projectSubmissions.where 带 project.isSubmission=true", async () => {
		await getEventRecommendations("event-1");

		expect(dbMock.event.findUnique).toHaveBeenCalledTimes(1);
		const arg = dbMock.event.findUnique.mock.calls[0][0];
		expect(arg.include.projectSubmissions).toStrictEqual({
			where: { status: "APPROVED", project: { isSubmission: true } },
			take: 20,
		});
	});
});
