import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：活动作品能否以「独立作品」形态直接打开的单一判定。
//
// /projects/[projectId] SSR（含 metadata）与 GET /api/projects/public/detail/:id
// 共用本规则，避免两端各写一份导致口径漂移：
// - 个人作品不经本闸（由调用方既有的 isComplete/profilePublic 口径决定）
// - 活动作品按「作者是否授权社区展示」分流，与公开活动画廊同源：
//   · 已授权（communityUseAuth=true）→ 任何人可打开。投稿详情「来源项目」、收藏、
//     社区帖子都深链到活动作品的项目页，直接查看一刀切 404 对线上活动站过于
//     disruptive，且这些作品本来就出现在公开画廊里；
//   · 未授权 → 不进公开画廊，也不作为独立作品对外开放，仅管理者可打开：作者本人、
//     平台管理员（/admin/projects「查看」直达作品页，门槛同为 isAdmin）、管理着该
//     作品所属任一活动的用户（复用 canManageEvent，与报名管理端点同门槛）。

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

/** 个人作品：作品库创建，未做社区展示授权（库默认 false）——不经本闸 */
const PERSONAL_WORK = {
	id: "proj-1",
	userId: "leader-1",
	isSubmission: false,
	communityUseAuth: false,
};
/** 已授权社区展示的活动作品：会出现在公开活动画廊里的那类 */
const AUTHORISED_EVENT_WORK = {
	id: "proj-1",
	userId: "leader-1",
	isSubmission: true,
	communityUseAuth: true,
};
/** 未授权社区展示的活动作品：不进公开画廊 */
const UNAUTHORISED_EVENT_WORK = {
	id: "proj-1",
	userId: "leader-1",
	isSubmission: true,
	communityUseAuth: false,
};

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
	it("个人作品 → true（与是否授权社区展示无关），且不查活动收录", async () => {
		await expect(
			canViewProjectOutsideEvent(PERSONAL_WORK, VIEWER),
		).resolves.toBe(true);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	describe("已授权社区展示的活动作品（与公开活动画廊同口径）", () => {
		it("× 游客 → true，且不查库", async () => {
			await expect(
				canViewProjectOutsideEvent(AUTHORISED_EVENT_WORK),
			).resolves.toBe(true);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 普通登录用户 → true，且不查活动管理权", async () => {
			await expect(
				canViewProjectOutsideEvent(AUTHORISED_EVENT_WORK, VIEWER),
			).resolves.toBe(true);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});
	});

	describe("未授权社区展示的活动作品", () => {
		it("× 游客 → false，且不查库", async () => {
			await expect(
				canViewProjectOutsideEvent(UNAUTHORISED_EVENT_WORK),
			).resolves.toBe(false);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 作者本人 → true，且不查活动管理权", async () => {
			await expect(
				canViewProjectOutsideEvent(UNAUTHORISED_EVENT_WORK, LEADER),
			).resolves.toBe(true);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 平台管理员（超级管理员）→ true，且不查活动管理权", async () => {
			await expect(
				canViewProjectOutsideEvent(
					UNAUTHORISED_EVENT_WORK,
					SUPER_ADMIN,
				),
			).resolves.toBe(true);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 平台管理员（运营管理员）→ true", async () => {
			await expect(
				canViewProjectOutsideEvent(
					UNAUTHORISED_EVENT_WORK,
					OPERATION_ADMIN,
				),
			).resolves.toBe(true);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 管理着任一所属活动 → true", async () => {
			canManageEvent.mockImplementation(
				async (eventId: string) => eventId === "event-2",
			);

			await expect(
				canViewProjectOutsideEvent(UNAUTHORISED_EVENT_WORK, ORGANIZER),
			).resolves.toBe(true);
			expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith(
				{
					where: { projectId: "proj-1" },
					select: { eventId: true },
				},
			);
			expect(canManageEvent).toHaveBeenCalledWith(
				"event-1",
				"organizer-1",
			);
			expect(canManageEvent).toHaveBeenCalledWith(
				"event-2",
				"organizer-1",
			);
		});

		it("× 普通用户无任一所属活动管理权 → false", async () => {
			await expect(
				canViewProjectOutsideEvent(UNAUTHORISED_EVENT_WORK, VIEWER),
			).resolves.toBe(false);
			expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
			expect(canManageEvent).toHaveBeenCalledWith("event-2", "viewer-9");
		});

		it("× 非作者且查不到活动收录 → false", async () => {
			dbMock.eventProjectSubmission.findMany.mockResolvedValue([]);

			await expect(
				canViewProjectOutsideEvent(UNAUTHORISED_EVENT_WORK, VIEWER),
			).resolves.toBe(false);
			expect(canManageEvent).not.toHaveBeenCalled();
		});
	});
});
