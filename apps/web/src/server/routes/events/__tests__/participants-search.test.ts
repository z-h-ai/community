import { Hono } from "hono";
import { beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：报名者搜索 shortId 回归。
//
// participants.ts 此前把 c.req.param("eventId") 原样当库内 eventId 查报名表。
// 全站活动 URL 用 shortId（如 /events/HgJ4A7Vw/...），其余活动端点都经
// findEventByIdOrShortId 解析，唯独本端点漏了——于是 shortId URL 下
// 「活动报名者」搜索与「更换队长」恒返回空（移动端全部入口 + 画廊编辑链）。
// 本测试钉死：event 范围搜索必须先解析 id-or-shortId，再用解析后的 id 查报名表。

const { getSession, findEventByIdOrShortId, dbMock } = vi.hoisted(() => ({
	getSession: vi.fn(),
	findEventByIdOrShortId: vi.fn(),
	dbMock: {
		eventRegistration: { findMany: vi.fn() },
		user: { findMany: vi.fn() },
	},
}));

vi.mock("@community/lib-server/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database", () => ({
	findEventByIdOrShortId,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

import participantsRouter from "../participants";

// 与 routes/events.ts:1203 的挂载方式一致：/:eventId/participants
const app = new Hono().route("/:eventId/participants", participantsRouter);

const SHORT_ID = "HgJ4A7Vw";
const EVENT_ID = "cm_event_uuid_0001";

function search(eventId: string, query: string) {
	return app.request(`/${eventId}/participants/search?${query}`);
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue({ user: { id: "captain-1" } });
	dbMock.eventRegistration.findMany.mockResolvedValue([]);
	dbMock.user.findMany.mockResolvedValue([]);
});

describe("participants/search · shortId 解析（TEAM-QR-01）", () => {
	it("shortId URL + event 范围：报名查询用解析后的活动 id，而不是 shortId", async () => {
		findEventByIdOrShortId.mockResolvedValue({ id: EVENT_ID });

		const res = await search(SHORT_ID, "q=ab&scope=event");

		expect(res.status).toBe(200);
		expect(findEventByIdOrShortId).toHaveBeenCalledWith(
			SHORT_ID,
			expect.anything(),
		);
		expect(dbMock.eventRegistration.findMany).toHaveBeenCalledTimes(1);
		const query = dbMock.eventRegistration.findMany.mock.calls[0][0];
		expect(query.where).toEqual(
			expect.objectContaining({ eventId: EVENT_ID }),
		);
	});

	it("cuid URL + event 范围：既有行为不变（解析结果即原 id）", async () => {
		findEventByIdOrShortId.mockResolvedValue({ id: EVENT_ID });

		const res = await search(EVENT_ID, "q=ab&scope=event");

		expect(res.status).toBe(200);
		expect(findEventByIdOrShortId).toHaveBeenCalledWith(
			EVENT_ID,
			expect.anything(),
		);
		expect(
			dbMock.eventRegistration.findMany.mock.calls[0][0].where,
		).toEqual(expect.objectContaining({ eventId: EVENT_ID }));
	});

	it("活动不存在：404，且不落报名表查询", async () => {
		findEventByIdOrShortId.mockResolvedValue(null);

		const res = await search("no-such-event", "q=ab&scope=event");

		expect(res.status).toBe(404);
		expect(dbMock.eventRegistration.findMany).not.toHaveBeenCalled();
	});

	it("global 范围：不依赖活动 id，照常返回全站用户", async () => {
		dbMock.user.findMany.mockResolvedValue([
			{
				id: "u-1",
				name: "Abby",
				username: "abby",
				email: "abby@example.com",
				image: null,
				userRoleString: null,
				currentWorkOn: null,
				bio: null,
			},
		]);

		const res = await search(SHORT_ID, "q=ab&scope=global");

		expect(res.status).toBe(200);
		const payload = await res.json();
		expect(payload).toEqual({
			success: true,
			data: { users: [expect.objectContaining({ id: "u-1" })] },
		});
	});
});
