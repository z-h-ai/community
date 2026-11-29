import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2 / F3）：活动作品不进入公开作品面，报名关联选择器只提供个人作品。
//
// 活动投稿流创建的作品（project.isSubmission=true）只在活动里展示；此前它同时
// 出现在公开作品列表 / 同作者「更多作品」/ 独立作品详情里，与个人作品混在一起。
// - F2：/api/projects/public* 的列表、分布、计数、同作者作品一律 isSubmission=false。
//   独立作品详情（本文件后半）不走列表口径——投稿详情「来源项目」、收藏、社区帖子
//   都深链到活动作品的项目页，直接查看与公开活动画廊同源，按两条分流：
//     · 已授权社区展示，且至少一场投稿处于公开状态 → 任何人可看（被审核驳回的
//       作品不出现在画廊里，直接查看同样不放开）；
//     · 其余活动作品 → 仅作者 / 平台管理员 / 所属活动管理者可看，其余 404；
//     · 个人作品 → 沿用既有公开口径（非作者需作者主页公开且高完成度）。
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
	communityUseAuth?: boolean;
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
		communityUseAuth: overrides.communityUseAuth ?? false,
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

/**
 * 活动投稿流创建的作品。投稿流从不计算 isComplete（库默认 false），这里按线上
 * 真实形态取 false——若用「高完成度」夹具，会掩盖接口侧对活动作品误套作品库
 * 完成度口径的问题。
 */
const EVENT_WORK = { isSubmission: true, isComplete: false };
/** 已授权社区展示的活动作品：出现在公开活动画廊里的那类 */
const AUTHORISED_EVENT_WORK = { ...EVENT_WORK, communityUseAuth: true };
/** 未授权社区展示的活动作品：不进公开画廊 */
const UNAUTHORISED_EVENT_WORK = { ...EVENT_WORK, communityUseAuth: false };
/** 公开且高完成度的个人作品：作品库对外展示的那类 */
const PERSONAL_WORK = { isSubmission: false, isComplete: true };

/**
 * 该作品在其所属活动里的投稿记录：默认带一场处于公开状态（APPROVED）的投稿。
 */
const OWNED_EVENTS = [
	{ eventId: "event-1", status: "APPROVED" },
	{ eventId: "event-2", status: "REJECTED" },
];
/** 投稿全部被驳回：这样的作品不出现在公开画廊 */
const REJECTED_ONLY = [{ eventId: "event-1", status: "REJECTED" }];

/**
 * 让 findFirst 只返回查询实际 select 的字段（未用 select 即 include 全标量），
 * 使「判定所需字段是否真被查询选中」成为被测行为而不是夹具假设。
 */
function selectAware(row: Record<string, unknown>) {
	return async (args?: { select?: Record<string, true> }) => {
		if (!args?.select) {
			return row;
		}
		return Object.fromEntries(
			Object.keys(args.select).map((key) => [key, row[key]]),
		);
	};
}

/** 详情查询返回指定作品 */
function servedProject(overrides: BuildProjectOverrides) {
	dbMock.project.findFirst.mockImplementation(
		selectAware(buildProject(overrides)),
	);
}

async function getDetail() {
	return projectsRouter.request("/projects/public/detail/proj-1");
}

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

describe("GET /projects/public/detail/:id（独立作品详情）对活动作品的直接查看口径", () => {
	describe("已授权社区展示的活动作品：任何人可看", () => {
		it("访客 → 200（「来源项目」/收藏/帖子深链），不查活动管理权", async () => {
			servedProject(AUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			const payload = await res.json();
			expect(payload.id).toBe("proj-1");
			// 非管理者看已授权作品：只查一次投稿状态，不查活动管理权
			expect(
				dbMock.eventProjectSubmission.findMany,
			).toHaveBeenCalledTimes(1);
			expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith(
				{
					where: { projectId: "proj-1" },
					select: { eventId: true, status: true },
				},
			);
			expect(canManageEvent).not.toHaveBeenCalled();
			// 正常详情流程：累计浏览量
			expect(dbMock.project.update).toHaveBeenCalledTimes(1);
		});

		it("已登录非作者 → 200，不查活动管理权", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			servedProject(AUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			// 非管理者看已授权作品：只查一次投稿状态，不查活动管理权
			expect(
				dbMock.eventProjectSubmission.findMany,
			).toHaveBeenCalledTimes(1);
			expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith(
				{
					where: { projectId: "proj-1" },
					select: { eventId: true, status: true },
				},
			);
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("访客 × 作者主页未公开 → 200（活动作品只看社区展示授权，与 SSR / 活动画廊同口径）", async () => {
			servedProject({ ...AUTHORISED_EVENT_WORK, profilePublic: false });

			const res = await getDetail();

			expect(res.status).toBe(200);
		});
	});

	describe("已授权社区展示但投稿全部被驳回的活动作品：仅管理者可看", () => {
		beforeEach(() => {
			dbMock.eventProjectSubmission.findMany.mockResolvedValue(
				REJECTED_ONLY,
			);
		});

		it("访客 → 404，且不累计浏览量", async () => {
			servedProject(AUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(404);
			expect(dbMock.project.update).not.toHaveBeenCalled();
		});

		it("作者本人 → 200（owner 放行，不查投稿）", async () => {
			getSession.mockResolvedValue(LEADER);
			servedProject(AUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
		});

		it("活动组织者 → 200", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			canManageEvent.mockResolvedValue(true);
			servedProject(AUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
		});

		it("平台管理员 → 200", async () => {
			getSession.mockResolvedValue(SUPER_ADMIN);
			servedProject(AUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
		});
	});

	describe("未授权社区展示的活动作品：仅管理者可看", () => {
		it("访客 → 404，且不累计浏览量", async () => {
			servedProject(UNAUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(404);
			expect(dbMock.project.update).not.toHaveBeenCalled();
		});

		it("已登录非作者 → 404（按所属活动逐场判定管理权）", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(404);
			expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith(
				{
					where: { projectId: "proj-1" },
					select: { eventId: true, status: true },
				},
			);
			// 投稿只查一次：同一次查询取回 eventId 与 status
			expect(
				dbMock.eventProjectSubmission.findMany,
			).toHaveBeenCalledTimes(1);
			expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
			expect(dbMock.project.update).not.toHaveBeenCalled();
		});

		it("活动组织者 → 200（报名管理页的作品链接不被打断）", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			canManageEvent.mockImplementation(
				async (eventId: string) => eventId === "event-2",
			);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			const payload = await res.json();
			expect(payload.id).toBe("proj-1");
		});

		it("平台管理员 → 200（/admin/projects「查看」不被打断，不查活动管理权）", async () => {
			getSession.mockResolvedValue(SUPER_ADMIN);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("作者本人 → 200（owner 放行，不查活动管理权）", async () => {
			getSession.mockResolvedValue(LEADER);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});
	});

	describe("个人作品：既有公开口径不变", () => {
		it("访客 × 公开且高完成度 → 200", async () => {
			servedProject(PERSONAL_WORK);

			const res = await getDetail();

			expect(res.status).toBe(200);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
		});

		it("访客 × 未完成 → 404（作品库的完成度口径只约束个人作品）", async () => {
			servedProject({ ...PERSONAL_WORK, isComplete: false });

			const res = await getDetail();

			expect(res.status).toBe(404);
		});

		it("访客 × 作者主页未公开 → 404", async () => {
			servedProject({ ...PERSONAL_WORK, profilePublic: false });

			const res = await getDetail();

			expect(res.status).toBe(404);
		});

		it("作者本人 × 未完成 → 200（W2 owner 放行不变）", async () => {
			getSession.mockResolvedValue(LEADER);
			servedProject({ ...PERSONAL_WORK, isComplete: false });

			const res = await getDetail();

			expect(res.status).toBe(200);
		});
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
