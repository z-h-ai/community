import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：独立作品详情页（/projects/[projectId]）对活动作品的直接查看口径。
//
// 活动投稿流创建的作品（project.isSubmission=true）不在公开作品面收录，但投稿详情
// 「来源项目」、收藏、社区帖子都深链到它的项目页，直接查看不能一刀切 404。本页
// （含 metadata）与 GET /api/projects/public/detail/:id 共用 canViewProjectOutsideEvent，
// 否则会出现「首屏正常、refetch 变不存在」的分裂：
// - 已授权社区展示、且至少一场投稿处于公开状态的活动作品 → 任何人可打开（与公开
//   活动画廊同口径；被审核驳回的作品不出现在画廊里，直接查看同样不放开）
// - 其余活动作品 → 仅作者本人、平台管理员、所属活动管理者可打开；
//   其余访问者 notFound（且不累计浏览量、不输出作品 metadata）
// - 个人作品 → 既有行为不变
//
// findFirst 的 mock 只返回查询实际 select 的字段：metadata 查询是显式 select，
// 判定依赖的 userId / isSubmission / communityUseAuth 必须真的被选中，否则被测行为
// 会退回「不可见」——让「字段是否被查询选中」成为被测行为而不是夹具假设。

const { getSession, canManageEvent, projectDetailClient, dbMock } = vi.hoisted(
	() => ({
		getSession: vi.fn(),
		canManageEvent: vi.fn(),
		projectDetailClient: vi.fn(() => null),
		dbMock: {
			project: {
				findFirst: vi.fn(),
				findMany: vi.fn(),
				update: vi.fn(),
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
			eventProjectSubmission: {
				findMany: vi.fn(),
			},
		},
	}),
);

vi.mock("@/modules/public/projects/detail/ProjectDetailClient", () => ({
	ProjectDetailClient: projectDetailClient,
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/database/prisma/client", () => ({ db: dbMock }));
vi.mock("@shared/auth/lib/server", () => ({ getSession }));
vi.mock("@/features/permissions/events", () => ({ canManageEvent }));
vi.mock("next/navigation", () => ({
	notFound: () => {
		throw new Error("notFound");
	},
}));
vi.mock("next-intl/server", () => ({
	getLocale: async () => "zh",
}));

import ProjectDetailPage, { generateMetadata } from "../page";

const GUEST = null;
const LEADER = { user: { id: "leader-1" } };
const OTHER_USER = { user: { id: "viewer-9" } };
const SUPER_ADMIN = { user: { id: "admin-1", role: "super_admin" } };

interface BuildProjectOverrides {
	isSubmission?: boolean;
	communityUseAuth?: boolean;
	ownerId?: string;
}

function buildProject(overrides: BuildProjectOverrides = {}) {
	const ownerId = overrides.ownerId ?? "leader-1";
	const isSubmission = overrides.isSubmission ?? false;
	return {
		id: "proj-1",
		shortId: "proj-1",
		userId: ownerId,
		title: "作品标题",
		description: "作品描述",
		screenshots: [],
		// 投稿流从不计算 isComplete（库默认 false）：活动作品取 false，个人作品取 true
		isComplete: !isSubmission,
		isSubmission,
		communityUseAuth: overrides.communityUseAuth ?? false,
		user: { id: ownerId, name: "作者", username: "author" },
		_count: { likes: 0, comments: 0 },
	};
}

/** 活动投稿流创建的作品 */
const EVENT_WORK = { isSubmission: true };
/** 已授权社区展示的活动作品：出现在公开活动画廊里的那类 */
const AUTHORISED_EVENT_WORK = { ...EVENT_WORK, communityUseAuth: true };
/** 未授权社区展示的活动作品：不进公开画廊 */
const UNAUTHORISED_EVENT_WORK = { ...EVENT_WORK, communityUseAuth: false };

/** 该作品在其所属活动里的投稿记录：默认带一场处于公开状态（APPROVED）的投稿 */
const OWNED_EVENTS = [{ eventId: "event-1", status: "APPROVED" }];
/** 投稿全部被驳回：这样的作品不出现在公开画廊 */
const REJECTED_ONLY = [{ eventId: "event-1", status: "REJECTED" }];

const PARAMS = Promise.resolve({ projectId: "proj-1" });

/**
 * 让 findFirst 只返回查询实际 select 的字段（未用 select 即 include 全标量）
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

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(GUEST);
	canManageEvent.mockResolvedValue(false);
	dbMock.project.findFirst.mockResolvedValue(null);
	dbMock.project.findMany.mockResolvedValue([]);
	dbMock.project.update.mockResolvedValue({});
	dbMock.comment.count.mockResolvedValue(0);
	dbMock.projectLike.findUnique.mockResolvedValue(null);
	dbMock.projectBookmark.findUnique.mockResolvedValue(null);
	dbMock.eventProjectSubmission.findMany.mockResolvedValue(OWNED_EVENTS);
});

async function renderPage() {
	const tree = await ProjectDetailPage({ params: PARAMS });
	return tree as unknown as {
		type: unknown;
		props: { projectId: string; initialData: { id: string } };
	};
}

describe("/projects/[projectId] 页面", () => {
	describe("已授权社区展示的活动作品：任何人可打开", () => {
		it("访客 → 正常渲染（「来源项目」/收藏/帖子深链不被打断），不查活动管理权", async () => {
			servedProject(AUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
			expect(tree.props.initialData.id).toBe("proj-1");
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

		it("已登录非作者 → 正常渲染，不查活动管理权", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			servedProject(AUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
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
	});

	describe("已授权社区展示但投稿全部被驳回的活动作品：仅管理者可打开", () => {
		beforeEach(() => {
			dbMock.eventProjectSubmission.findMany.mockResolvedValue(
				REJECTED_ONLY,
			);
		});

		it("访客 → notFound，且不累计浏览量", async () => {
			servedProject(AUTHORISED_EVENT_WORK);

			await expect(renderPage()).rejects.toThrow("notFound");
			expect(dbMock.project.update).not.toHaveBeenCalled();
		});

		it("作者本人 → 正常渲染（owner 放行，不查投稿）", async () => {
			getSession.mockResolvedValue(LEADER);
			servedProject(AUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
		});

		it("活动组织者 → 正常渲染", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			canManageEvent.mockResolvedValue(true);
			servedProject(AUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
		});

		it("平台管理员 → 正常渲染", async () => {
			getSession.mockResolvedValue(SUPER_ADMIN);
			servedProject(AUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
		});
	});

	describe("未授权社区展示的活动作品：仅管理者可打开", () => {
		it("访客 → notFound，且不累计浏览量", async () => {
			servedProject(UNAUTHORISED_EVENT_WORK);

			await expect(renderPage()).rejects.toThrow("notFound");
			expect(dbMock.project.update).not.toHaveBeenCalled();
			expect(dbMock.comment.count).not.toHaveBeenCalled();
		});

		it("已登录非作者 → notFound（无该活动管理权）", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			servedProject(UNAUTHORISED_EVENT_WORK);

			await expect(renderPage()).rejects.toThrow("notFound");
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
		});

		it("活动组织者 → 正常渲染", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			canManageEvent.mockResolvedValue(true);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
			expect(tree.props.initialData.id).toBe("proj-1");
		});

		it("平台管理员 → 正常渲染（/admin/projects「查看」不被打断）", async () => {
			getSession.mockResolvedValue(SUPER_ADMIN);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
			expect(canManageEvent).not.toHaveBeenCalled();
		});

		it("作者本人 → 正常渲染（owner 放行）", async () => {
			getSession.mockResolvedValue(LEADER);
			servedProject(UNAUTHORISED_EVENT_WORK);

			const tree = await renderPage();

			expect(tree.type).toBe(projectDetailClient);
			expect(
				dbMock.eventProjectSubmission.findMany,
			).not.toHaveBeenCalled();
		});
	});

	it("访客 × 个人作品 → 正常渲染（既有行为不变）", async () => {
		servedProject({ isSubmission: false });

		const tree = await renderPage();

		expect(tree.type).toBe(projectDetailClient);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
	});
});

describe("/projects/[projectId] metadata", () => {
	describe("已授权社区展示但投稿全部被驳回的活动作品", () => {
		beforeEach(() => {
			dbMock.eventProjectSubmission.findMany.mockResolvedValue(
				REJECTED_ONLY,
			);
		});

		it("访客 → 与「作品不存在」同款 metadata", async () => {
			servedProject(AUTHORISED_EVENT_WORK);

			const metadata = await generateMetadata({ params: PARAMS });

			expect(metadata).toStrictEqual({ title: "Project Not Found" });
		});

		it("作者本人 → 正常输出作品 metadata", async () => {
			getSession.mockResolvedValue(LEADER);
			servedProject(AUTHORISED_EVENT_WORK);

			const metadata = await generateMetadata({ params: PARAMS });

			expect(metadata.title).toContain("作品标题");
		});

		it("活动组织者 → 正常输出作品 metadata", async () => {
			getSession.mockResolvedValue(OTHER_USER);
			canManageEvent.mockResolvedValue(true);
			servedProject(AUTHORISED_EVENT_WORK);

			const metadata = await generateMetadata({ params: PARAMS });

			expect(metadata.title).toContain("作品标题");
		});

		it("平台管理员 → 正常输出作品 metadata", async () => {
			getSession.mockResolvedValue(SUPER_ADMIN);
			servedProject(AUTHORISED_EVENT_WORK);

			const metadata = await generateMetadata({ params: PARAMS });

			expect(metadata.title).toContain("作品标题");
		});
	});
	it("访客 × 已授权社区展示的活动作品 → 正常输出作品 metadata（查询 select 必须带 communityUseAuth）", async () => {
		servedProject(AUTHORISED_EVENT_WORK);

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata.title).toContain("作品标题");
	});

	it("访客 × 未授权社区展示的活动作品 → 与「作品不存在」同款 metadata，不泄露作品标题", async () => {
		servedProject(UNAUTHORISED_EVENT_WORK);

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata).toStrictEqual({ title: "Project Not Found" });
	});

	it("平台管理员 × 未授权社区展示的活动作品 → 正常输出作品 metadata", async () => {
		getSession.mockResolvedValue(SUPER_ADMIN);
		servedProject(UNAUTHORISED_EVENT_WORK);

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata.title).toContain("作品标题");
	});

	it("作者本人 × 未授权社区展示的活动作品 → 正常输出作品 metadata", async () => {
		getSession.mockResolvedValue(LEADER);
		servedProject(UNAUTHORISED_EVENT_WORK);

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata.title).toContain("作品标题");
	});

	it("访客 × 个人作品 → 正常输出作品 metadata（既有行为不变）", async () => {
		servedProject({ isSubmission: false });

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata.title).toContain("作品标题");
	});
});
