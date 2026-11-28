import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2 / F3）：活动作品不进入公开作品面，报名关联选择器只提供个人作品。
//
// 活动投稿流创建的作品（project.isSubmission=true）只在活动里展示；此前它同时
// 出现在公开作品列表 / 同作者「更多作品」/ 独立作品详情里，与个人作品混在一起。
// - F2：/api/projects/public* 的列表、分布、计数、同作者作品一律 isSubmission=false；
//   独立作品详情对访客 404（作者本人、管理着所属活动的组织者/管理员仍可打开）。
// - F3：GET /api/projects 默认响应不变（「我的作品」照旧返回全部作品），
//   仅 ?personalOnly=true 时追加 isSubmission=false，供报名关联选择器使用。

const { getSession, canManageEvent, dbMock } = vi.hoisted(() => ({
	getSession: vi.fn(),
	canManageEvent: vi.fn(),
	dbMock: {
		project: {
			findMany: vi.fn(),
			findFirst: vi.fn(),
			groupBy: vi.fn(),
			count: vi.fn(),
			update: vi.fn(),
		},
		eventProjectSubmission: {
			findMany: vi.fn(),
		},
		comment: {
			count: vi.fn(),
		},
		projectLike: {
			findUnique: vi.fn(),
		},
		projectBookmark: {
			findUnique: vi.fn(),
		},
	},
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/database/prisma/client", () => ({ db: dbMock }));
vi.mock("@community/lib-server/auth", () => ({
	auth: { api: { getSession } },
}));
vi.mock("@community/lib-server/cache/organizations", () => ({
	getCachedOrganizations: vi.fn(async () => []),
}));
vi.mock("@/features/permissions/events", () => ({ canManageEvent }));

import { projectsRouter } from "../../projects";

const GUEST = null;
const LEADER = { user: { id: "leader-1" } };
const OTHER_USER = { user: { id: "viewer-9" } };
const SUPER_ADMIN = { user: { id: "admin-1", role: "super_admin" } };

interface BuildProjectOverrides {
	isSubmission?: boolean;
	isComplete?: boolean;
	profilePublic?: boolean;
	ownerId?: string;
}

/** 公开作品详情查询返回的作品形状（含作者与计数） */
function buildProject(overrides: BuildProjectOverrides = {}) {
	return {
		id: "proj-1",
		shortId: "proj-1",
		userId: overrides.ownerId ?? "leader-1",
		title: "作品标题",
		description: "作品描述",
		isComplete: overrides.isComplete ?? true,
		isSubmission: overrides.isSubmission ?? false,
		user: {
			id: overrides.ownerId ?? "leader-1",
			name: "作者",
			username: "author",
			userRoleString: null,
			image: null,
			profilePublic: overrides.profilePublic ?? true,
		},
		_count: { likes: 0, comments: 0 },
	};
}

/** 活动投稿流创建的作品：公开且高完成度，此前会作为独立作品对外提供 */
const EVENT_WORK = { isSubmission: true };
const PERSONAL_WORK = { isSubmission: false };

const OWNED_EVENTS = [{ eventId: "event-1" }, { eventId: "event-2" }];

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(GUEST);
	canManageEvent.mockResolvedValue(false);
	dbMock.project.findMany.mockResolvedValue([]);
	dbMock.project.findFirst.mockResolvedValue(null);
	dbMock.project.groupBy.mockResolvedValue([]);
	dbMock.project.count.mockResolvedValue(0);
	dbMock.project.update.mockResolvedValue({});
	dbMock.eventProjectSubmission.findMany.mockResolvedValue(OWNED_EVENTS);
	dbMock.comment.count.mockResolvedValue(0);
	dbMock.projectLike.findUnique.mockResolvedValue(null);
	dbMock.projectBookmark.findUnique.mockResolvedValue(null);
});

function firstWhere(mock: { mock: { calls: unknown[][] } }) {
	expect(mock).toHaveBeenCalledTimes(1);
	return (mock.mock.calls[0][0] as { where: unknown }).where;
}

describe("GET /projects/public（公开作品列表）只列个人作品", () => {
	it("列表 / 阶段分布 / 总数三处 where 均带 isSubmission=false", async () => {
		const res = await projectsRouter.request("/projects/public");

		expect(res.status).toBe(200);
		const publicWhere = {
			user: { profilePublic: true },
			isComplete: true,
			isSubmission: false,
		};
		expect(firstWhere(dbMock.project.findMany)).toStrictEqual(publicWhere);
		expect(firstWhere(dbMock.project.groupBy)).toStrictEqual(publicWhere);
		expect(firstWhere(dbMock.project.count)).toStrictEqual(publicWhere);
	});
});

describe("GET /projects/public/:userId（作者公开作品）只列个人作品", () => {
	it("where 带 isSubmission=false", async () => {
		const res = await projectsRouter.request("/projects/public/user-1");

		expect(res.status).toBe(200);
		expect(firstWhere(dbMock.project.findMany)).toStrictEqual({
			userId: "user-1",
			user: { profilePublic: true },
			isComplete: true,
			isSubmission: false,
		});
	});
});

describe("GET /projects/public/detail/:id/related（同作者更多作品）只列个人作品", () => {
	it("related 查询 where 带 isSubmission=false", async () => {
		dbMock.project.findFirst.mockResolvedValue({
			id: "proj-1",
			userId: "user-1",
			user: { profilePublic: true },
		});

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1/related",
		);

		expect(res.status).toBe(200);
		expect(firstWhere(dbMock.project.findMany)).toStrictEqual({
			userId: "user-1",
			id: { not: "proj-1" },
			user: { profilePublic: true },
			isComplete: true,
			isSubmission: false,
		});
	});
});

describe("GET /projects/public/detail/:id（独立作品详情）不向访客提供活动作品", () => {
	it("访客 × 活动作品 → 404，且不累计浏览量", async () => {
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(404);
		expect(dbMock.project.update).not.toHaveBeenCalled();
	});

	it("已登录非作者 × 活动作品 → 404（按所属活动逐场判定管理权）", async () => {
		getSession.mockResolvedValue(OTHER_USER);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(404);
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith({
			where: { projectId: "proj-1" },
			select: { eventId: true },
		});
		expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
		expect(dbMock.project.update).not.toHaveBeenCalled();
	});

	it("活动组织者 × 活动作品 → 200（报名管理页的作品链接不被打断）", async () => {
		getSession.mockResolvedValue(OTHER_USER);
		canManageEvent.mockImplementation(
			async (eventId: string) => eventId === "event-2",
		);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(200);
		const payload = await res.json();
		expect(payload.id).toBe("proj-1");
	});

	it("平台管理员 × 活动作品 → 200（/admin/projects「查看」不被打断，不查活动管理权）", async () => {
		getSession.mockResolvedValue(SUPER_ADMIN);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(200);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("作者本人 × 活动作品 → 200（owner 放行，不查活动管理权）", async () => {
		getSession.mockResolvedValue(LEADER);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(200);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("访客 × 公开且高完成度的个人作品 → 200（既有口径不变）", async () => {
		dbMock.project.findFirst.mockResolvedValue(buildProject(PERSONAL_WORK));

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(200);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
	});

	it("访客 × 未完成或作者主页未公开的个人作品 → 404（既有口径不变）", async () => {
		dbMock.project.findFirst.mockResolvedValue(
			buildProject({ isSubmission: false, isComplete: false }),
		);

		const res = await projectsRouter.request(
			"/projects/public/detail/proj-1",
		);

		expect(res.status).toBe(404);
	});
});

describe("GET /projects（我的作品）personalOnly 为显式开关", () => {
	beforeEach(() => {
		getSession.mockResolvedValue(LEADER);
	});

	it("默认请求：where 仍只有 userId（默认响应不变）", async () => {
		const res = await projectsRouter.request("/projects");

		expect(res.status).toBe(200);
		expect(firstWhere(dbMock.project.findMany)).toStrictEqual({
			userId: "leader-1",
		});
	});

	it("?personalOnly=true：where 追加 isSubmission=false", async () => {
		const res = await projectsRouter.request("/projects?personalOnly=true");

		expect(res.status).toBe(200);
		expect(firstWhere(dbMock.project.findMany)).toStrictEqual({
			userId: "leader-1",
			isSubmission: false,
		});
	});

	it("?personalOnly=false / 其它取值：视同默认", async () => {
		await projectsRouter.request("/projects?personalOnly=false");
		await projectsRouter.request("/projects?personalOnly=1");

		expect(dbMock.project.findMany).toHaveBeenCalledTimes(2);
		for (const call of dbMock.project.findMany.mock.calls) {
			expect((call[0] as { where: unknown }).where).toStrictEqual({
				userId: "leader-1",
			});
		}
	});

	it("未登录 → 401 且不触库", async () => {
		getSession.mockResolvedValue(GUEST);

		const res = await projectsRouter.request("/projects?personalOnly=true");

		expect(res.status).toBe(401);
		expect(dbMock.project.findMany).not.toHaveBeenCalled();
	});
});
