import { PUBLIC_SUBMISSION_STATUSES } from "@/features/event-submissions/constants";
import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：活动作品能否以「独立作品」形态直接打开的单一判定。
//
// /projects/[projectId] SSR（含 metadata）与 GET /api/projects/public/detail/:id
// 共用本规则，避免两端各写一份导致口径漂移：
// - 个人作品不经本闸（由调用方既有的 isComplete/profilePublic 口径决定）
// - 活动作品对非管理者的放行与公开活动画廊同源，须同时满足：
//   ① 作者已授权社区展示（communityUseAuth=true）；
//   ② 至少有一场投稿处于公开状态——状态集合直接复用画廊的
//      PUBLIC_SUBMISSION_STATUSES，不在此另抄一份。被审核驳回的作品即使勾了
//      「社区展示」也不会出现在画廊里，直接查看同样不放开。
//   投稿详情「来源项目」、收藏、社区帖子都深链到活动作品的项目页，满足这两条
//   的作品必须能直接打开。
// - 其余活动作品仅管理者可打开：作者本人、平台管理员（/admin/projects「查看」
//   直达作品页，门槛同为 isAdmin）、管理着该作品所属任一活动的用户（复用
//   canManageEvent，与报名管理端点同门槛）。
// - 投稿记录只查一次：同一次查询取回的 { eventId, status } 同时服务
//   「是否有公开投稿」与「活动管理权」两个判定。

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

interface Work {
	id: string;
	userId: string;
	isSubmission: boolean;
	communityUseAuth: boolean;
}

interface Viewer {
	id: string;
	role: string;
}

/** 个人作品：作品库创建，未做社区展示授权（库默认 false）——不经本闸 */
const PERSONAL_WORK: Work = {
	id: "proj-1",
	userId: "leader-1",
	isSubmission: false,
	communityUseAuth: false,
};
/** 已授权社区展示的活动作品 */
const AUTHORISED_EVENT_WORK: Work = {
	id: "proj-1",
	userId: "leader-1",
	isSubmission: true,
	communityUseAuth: true,
};
/** 未授权社区展示的活动作品：不进公开画廊 */
const UNAUTHORISED_EVENT_WORK: Work = {
	id: "proj-1",
	userId: "leader-1",
	isSubmission: true,
	communityUseAuth: false,
};

/** 该作品在其所属活动里的投稿记录 */
const APPROVED_SUBMISSION = { eventId: "event-1", status: "APPROVED" };
const REJECTED_SUBMISSION = { eventId: "event-1", status: "REJECTED" };
/** 两场活动的投稿全部被驳回 */
const REJECTED_IN_BOTH_EVENTS = [
	REJECTED_SUBMISSION,
	{ eventId: "event-2", status: "REJECTED" },
];

const VIEWER: Viewer = { id: "viewer-9", role: "user" };
const LEADER: Viewer = { id: "leader-1", role: "user" };
const ORGANIZER: Viewer = { id: "organizer-1", role: "user" };
const SUPER_ADMIN: Viewer = { id: "admin-1", role: "super_admin" };
const OPERATION_ADMIN: Viewer = { id: "admin-2", role: "operation_admin" };

/** 一次查询取回全部投稿记录的活动与状态——不另发第二次查询 */
const SUBMISSIONS_QUERY = {
	where: { projectId: "proj-1" },
	select: { eventId: true, status: true },
};

const findMany = dbMock.eventProjectSubmission.findMany;

/** 以指定访问者身份（省略即游客）求值判定结果 */
function view(work: Work, viewer?: Viewer) {
	return canViewProjectOutsideEvent(work, viewer);
}

beforeEach(() => {
	vi.clearAllMocks();
	canManageEvent.mockResolvedValue(false);
	findMany.mockResolvedValue([
		APPROVED_SUBMISSION,
		{ eventId: "event-2", status: "REJECTED" },
	]);
});

describe("canViewProjectOutsideEvent", () => {
	it("个人作品 → true（与授权、投稿状态均无关），且不查投稿", async () => {
		findMany.mockResolvedValue([]);

		await expect(view(PERSONAL_WORK, VIEWER)).resolves.toBe(true);
		expect(findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	describe("已授权社区展示的活动作品：须至少一场投稿处于公开状态", () => {
		it("× 游客 × 有一场 APPROVED 投稿 → true，且不查活动管理权", async () => {
			await expect(view(AUTHORISED_EVENT_WORK)).resolves.toBe(true);
			expect(findMany).toHaveBeenCalledTimes(1);
			expect(findMany).toHaveBeenCalledWith(SUBMISSIONS_QUERY);
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 普通登录用户 × 有一场 APPROVED 投稿 → true，且不查活动管理权", async () => {
			await expect(view(AUTHORISED_EVENT_WORK, VIEWER)).resolves.toBe(
				true,
			);
			expect(findMany).toHaveBeenCalledTimes(1);
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 游客 × 投稿全部被驳回（REJECTED）→ false", async () => {
			findMany.mockResolvedValue([REJECTED_SUBMISSION]);

			await expect(view(AUTHORISED_EVENT_WORK)).resolves.toBe(false);
			expect(findMany).toHaveBeenCalledTimes(1);
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 普通登录用户 × 投稿全部被驳回 → false，且仍按活动管理权判定", async () => {
			findMany.mockResolvedValue([REJECTED_SUBMISSION]);

			await expect(view(AUTHORISED_EVENT_WORK, VIEWER)).resolves.toBe(
				false,
			);
			expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
		});

		it("× 游客 × 没有任何投稿记录 → false", async () => {
			findMany.mockResolvedValue([]);

			await expect(view(AUTHORISED_EVENT_WORK)).resolves.toBe(false);
		});

		it("公开状态集合与画廊共用同一常量：PUBLIC_SUBMISSION_STATUSES 逐个放行，REJECTED 不放行", async () => {
			for (const status of PUBLIC_SUBMISSION_STATUSES) {
				findMany.mockResolvedValue([{ eventId: "event-1", status }]);
				await expect(view(AUTHORISED_EVENT_WORK)).resolves.toBe(true);
			}

			findMany.mockResolvedValue([REJECTED_SUBMISSION]);
			await expect(view(AUTHORISED_EVENT_WORK)).resolves.toBe(false);
		});
	});

	describe("已授权社区展示但投稿全部被驳回的活动作品：管理者仍可打开", () => {
		beforeEach(() => {
			findMany.mockResolvedValue(REJECTED_IN_BOTH_EVENTS);
		});

		it("× 作者本人 → true，且不查投稿", async () => {
			await expect(view(AUTHORISED_EVENT_WORK, LEADER)).resolves.toBe(
				true,
			);
			expect(findMany).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 平台管理员（超级管理员）→ true，且不查投稿", async () => {
			await expect(
				view(AUTHORISED_EVENT_WORK, SUPER_ADMIN),
			).resolves.toBe(true);
			expect(findMany).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 管理着任一所属活动 → true（同一查询同时取 eventId 与 status）", async () => {
			canManageEvent.mockImplementation(
				async (eventId: string) => eventId === "event-2",
			);

			await expect(view(AUTHORISED_EVENT_WORK, ORGANIZER)).resolves.toBe(
				true,
			);
			expect(findMany).toHaveBeenCalledTimes(1);
			expect(findMany).toHaveBeenCalledWith(SUBMISSIONS_QUERY);
			expect(canManageEvent).toHaveBeenCalledWith(
				"event-2",
				"organizer-1",
			);
		});
	});

	describe("未授权社区展示的活动作品：即使投稿已通过也仅管理者可打开", () => {
		it("× 游客 × APPROVED 投稿 → false，且不查活动管理权", async () => {
			await expect(view(UNAUTHORISED_EVENT_WORK)).resolves.toBe(false);
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 作者本人 → true，且不查投稿", async () => {
			await expect(view(UNAUTHORISED_EVENT_WORK, LEADER)).resolves.toBe(
				true,
			);
			expect(findMany).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 平台管理员（超级管理员）→ true，且不查投稿", async () => {
			await expect(
				view(UNAUTHORISED_EVENT_WORK, SUPER_ADMIN),
			).resolves.toBe(true);
			expect(findMany).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 平台管理员（运营管理员）→ true，且不查投稿", async () => {
			await expect(
				view(UNAUTHORISED_EVENT_WORK, OPERATION_ADMIN),
			).resolves.toBe(true);
			expect(findMany).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("× 管理着任一所属活动 → true（同一查询同时取 eventId 与 status）", async () => {
			canManageEvent.mockImplementation(
				async (eventId: string) => eventId === "event-2",
			);

			await expect(
				view(UNAUTHORISED_EVENT_WORK, ORGANIZER),
			).resolves.toBe(true);
			expect(findMany).toHaveBeenCalledTimes(1);
			expect(findMany).toHaveBeenCalledWith(SUBMISSIONS_QUERY);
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
			await expect(view(UNAUTHORISED_EVENT_WORK, VIEWER)).resolves.toBe(
				false,
			);
			expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
			expect(canManageEvent).toHaveBeenCalledWith("event-2", "viewer-9");
		});

		it("× 非作者且查不到活动收录 → false", async () => {
			findMany.mockResolvedValue([]);

			await expect(view(UNAUTHORISED_EVENT_WORK, VIEWER)).resolves.toBe(
				false,
			);
			expect(canManageEvent).not.toHaveBeenCalled();
		});
	});
});
