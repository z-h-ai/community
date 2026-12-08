import { beforeEach, describe, expect, it, vi } from "vitest";

// HH-ITER-R2-B1：取消/删除两步走——DELETE /api/events/:id 状态闸。
//
// 口径（用户裁决）：删除仅允许 DRAFT（草稿直删）与 CANCELLED（已取消后
// 彻底删除）；其余状态（PUBLISHED/REGISTRATION_CLOSED/ONGOING/COMPLETED）
// 返回 409「请先取消活动，再彻底删除」。canManageEvent 鉴权不动；通知块
// 在闸之后，409 早退不发取消通知。
const { getSession, getEventById, deleteEvent, canManageEvent, dbMock } =
	vi.hoisted(() => ({
		getSession: vi.fn(),
		getEventById: vi.fn(),
		deleteEvent: vi.fn(),
		canManageEvent: vi.fn(),
		dbMock: {
			eventRegistration: { findMany: vi.fn() },
		},
	}));

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database", () => ({
	getEventById,
	deleteEvent,
}));

vi.mock("@/features/permissions", () => ({ canManageEvent }));

vi.mock("@community/lib-server/database/prisma", () => ({ db: dbMock }));

vi.mock("@/features/notifications/service", () => ({
	NotificationService: { createBulkNotifications: vi.fn() },
}));

import app from "../../events";

const EVENT_ID = "evt-gate-test-1";

function seedEvent(status: string) {
	getEventById.mockResolvedValue({
		id: EVENT_ID,
		shortId: "EVTGATE1",
		title: "状态闸验证活动",
		status,
	});
}

describe("DELETE /api/events/:id 状态闸（B1 两步走）", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		getSession.mockResolvedValue({ user: { id: "owner-1" } });
		canManageEvent.mockResolvedValue(true);
		// 空报名列表 → 通知/邮件块整体跳过（闸用例不关心通知链）
		dbMock.eventRegistration.findMany.mockResolvedValue([]);
		deleteEvent.mockResolvedValue(undefined);
	});

	it("DRAFT → 200，deleteEvent 调用 1 次（草稿直删）", async () => {
		seedEvent("DRAFT");
		const res = await app.request(`/${EVENT_ID}`, {
			method: "DELETE",
		});
		expect(res.status).toBe(200);
		expect(deleteEvent).toHaveBeenCalledTimes(1);
	});

	it("CANCELLED → 200，deleteEvent 调用 1 次（取消后彻底删除）", async () => {
		seedEvent("CANCELLED");
		const res = await app.request(`/${EVENT_ID}`, {
			method: "DELETE",
		});
		expect(res.status).toBe(200);
		expect(deleteEvent).toHaveBeenCalledTimes(1);
	});

	it("PUBLISHED → 409「请先取消活动，再彻底删除」，不删", async () => {
		seedEvent("PUBLISHED");
		const res = await app.request(`/${EVENT_ID}`, {
			method: "DELETE",
		});
		expect(res.status).toBe(409);
		const body = await res.json();
		expect(body.error).toMatch(/请先取消活动，再彻底删除/);
		expect(deleteEvent).not.toHaveBeenCalled();
	});

	it("ONGOING → 409，不删", async () => {
		seedEvent("ONGOING");
		const res = await app.request(`/${EVENT_ID}`, {
			method: "DELETE",
		});
		expect(res.status).toBe(409);
		expect(deleteEvent).not.toHaveBeenCalled();
	});

	it("REGISTRATION_CLOSED → 409（终态前的中间态同样先取消）", async () => {
		seedEvent("REGISTRATION_CLOSED");
		const res = await app.request(`/${EVENT_ID}`, {
			method: "DELETE",
		});
		expect(res.status).toBe(409);
		expect(deleteEvent).not.toHaveBeenCalled();
	});
});
