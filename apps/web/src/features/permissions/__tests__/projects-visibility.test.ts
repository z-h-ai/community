import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：活动作品能否以「独立作品」形态打开的单一判定。
//
// /projects/[projectId] SSR 与 GET /api/projects/public/detail/:id 共用本规则，
// 避免两端各写一份导致口径漂移：
// - 个人作品不经本闸（由既有 isComplete/profilePublic 口径决定）
// - 活动作品：作者本人恒可见；其余登录用户按「是否管理着该作品所属的任一活动」
//   判定（活动组织者 / 活动管理员 / 组织 owner|admin，复用 canManageEvent，
//   与报名管理端点的门槛同源）；平台管理员恒可见（/admin/projects 的「查看」
//   直达作品页，门槛同为 isAdmin）；游客一律不可见。

const { canManageEvent, dbMock } = vi.hoisted(() => ({
	canManageEvent: vi.fn(),
	dbMock: {
		eventProjectSubmission: {
			findMany: vi.fn(),
		},
	},
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({
	db: dbMock,
}));

vi.mock("../events", () => ({ canManageEvent }));

import { canViewProjectOutsideEvent } from "../projects";

const PERSONAL_WORK = { id: "proj-1", userId: "leader-1", isSubmission: false };
const EVENT_WORK = { id: "proj-1", userId: "leader-1", isSubmission: true };

const VIEWER = { id: "viewer-9", role: "user" };
const LEADER = { id: "leader-1", role: "user" };
const ORGANIZER = { id: "organizer-1", role: "user" };
const SUPER_ADMIN = { id: "admin-1", role: "super_admin" };
const OPERATION_ADMIN = { id: "admin-2", role: "operation_admin" };

beforeEach(() => {
	vi.clearAllMocks();
	canManageEvent.mockResolvedValue(false);
	dbMock.eventProjectSubmission.findMany.mockResolvedValue([
		{ eventId: "event-1" },
		{ eventId: "event-2" },
	]);
});

describe("canViewProjectOutsideEvent", () => {
	it("个人作品 → true，且不查活动收录", async () => {
		await expect(
			canViewProjectOutsideEvent(PERSONAL_WORK, VIEWER),
		).resolves.toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("活动作品 × 游客 → false，且不查库", async () => {
		await expect(canViewProjectOutsideEvent(EVENT_WORK)).resolves.toBe(
			false,
		);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("活动作品 × 作者本人 → true，且不查活动管理权", async () => {
		await expect(
			canViewProjectOutsideEvent(EVENT_WORK, LEADER),
		).resolves.toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("活动作品 × 平台管理员（超级管理员）→ true，且不查活动管理权", async () => {
		await expect(
			canViewProjectOutsideEvent(EVENT_WORK, SUPER_ADMIN),
		).resolves.toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("活动作品 × 平台管理员（运营管理员）→ true", async () => {
		await expect(
			canViewProjectOutsideEvent(EVENT_WORK, OPERATION_ADMIN),
		).resolves.toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("活动作品 × 管理着任一所属活动 → true", async () => {
		canManageEvent.mockImplementation(
			async (eventId: string) => eventId === "event-2",
		);

		await expect(
			canViewProjectOutsideEvent(EVENT_WORK, ORGANIZER),
		).resolves.toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith({
			where: { projectId: "proj-1" },
			select: { eventId: true },
		});
		expect(canManageEvent).toHaveBeenCalledWith("event-1", "organizer-1");
		expect(canManageEvent).toHaveBeenCalledWith("event-2", "organizer-1");
	});

	it("活动作品 × 普通用户无任一所属活动管理权 → false", async () => {
		await expect(
			canViewProjectOutsideEvent(EVENT_WORK, VIEWER),
		).resolves.toBe(false);
		expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
		expect(canManageEvent).toHaveBeenCalledWith("event-2", "viewer-9");
	});

	it("活动作品 × 非作者且查不到活动收录 → false", async () => {
		dbMock.eventProjectSubmission.findMany.mockResolvedValue([]);

		await expect(
			canViewProjectOutsideEvent(EVENT_WORK, VIEWER),
		).resolves.toBe(false);
		expect(canManageEvent).not.toHaveBeenCalled();
	});
});
