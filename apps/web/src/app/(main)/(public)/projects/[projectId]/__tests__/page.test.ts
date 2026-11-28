import { beforeEach, describe, expect, it, vi } from "vitest";

// 作品隔离（F2）：独立作品详情页（/projects/[projectId]）不向访客提供活动作品。
//
// 活动投稿流创建的作品（project.isSubmission=true）只在活动里展示。SSR 取数
// 此前没有任何公开门（连 isComplete/profilePublic 都不拦），活动作品因此能以
// 「独立作品」形态被访客打开。本页与 GET /api/projects/public/detail/:id 必须
// 同口径，否则会出现「首屏正常、refetch 变不存在」的分裂：
// - 访客 / 与该作品无关的登录用户 → notFound（且不累计浏览量、不输出作品 metadata）
// - 作者本人、管理着所属活动的组织者/管理员 → 照常打开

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
	ownerId?: string;
}

function buildProject(overrides: BuildProjectOverrides = {}) {
	const ownerId = overrides.ownerId ?? "leader-1";
	return {
		id: "proj-1",
		shortId: "proj-1",
		userId: ownerId,
		title: "作品标题",
		description: "作品描述",
		screenshots: [],
		isComplete: true,
		isSubmission: overrides.isSubmission ?? false,
		user: { id: ownerId, name: "作者", username: "author" },
		_count: { likes: 0, comments: 0 },
	};
}

const EVENT_WORK = { isSubmission: true };
const PARAMS = Promise.resolve({ projectId: "proj-1" });

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(GUEST);
	canManageEvent.mockResolvedValue(false);
	dbMock.project.findFirst.mockResolvedValue(buildProject());
	dbMock.project.findMany.mockResolvedValue([]);
	dbMock.project.update.mockResolvedValue({});
	dbMock.comment.count.mockResolvedValue(0);
	dbMock.projectLike.findUnique.mockResolvedValue(null);
	dbMock.projectBookmark.findUnique.mockResolvedValue(null);
	dbMock.eventProjectSubmission.findMany.mockResolvedValue([
		{ eventId: "event-1" },
	]);
});

async function renderPage() {
	const tree = await ProjectDetailPage({ params: PARAMS });
	return tree as unknown as {
		type: unknown;
		props: { projectId: string; initialData: { id: string } };
	};
}

describe("/projects/[projectId] 页面", () => {
	it("访客 × 活动作品 → notFound，且不累计浏览量", async () => {
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		await expect(renderPage()).rejects.toThrow("notFound");
		expect(dbMock.project.update).not.toHaveBeenCalled();
		expect(dbMock.comment.count).not.toHaveBeenCalled();
	});

	it("已登录非作者 × 活动作品 → notFound（无该活动管理权）", async () => {
		getSession.mockResolvedValue(OTHER_USER);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		await expect(renderPage()).rejects.toThrow("notFound");
		expect(dbMock.eventProjectSubmission.findMany).toHaveBeenCalledWith({
			where: { projectId: "proj-1" },
			select: { eventId: true },
		});
		expect(canManageEvent).toHaveBeenCalledWith("event-1", "viewer-9");
	});

	it("活动组织者 × 活动作品 → 正常渲染", async () => {
		getSession.mockResolvedValue(OTHER_USER);
		canManageEvent.mockResolvedValue(true);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const tree = await renderPage();

		expect(tree.type).toBe(projectDetailClient);
		expect(tree.props.initialData.id).toBe("proj-1");
	});

	it("平台管理员 × 活动作品 → 正常渲染（/admin/projects「查看」不被打断）", async () => {
		getSession.mockResolvedValue(SUPER_ADMIN);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const tree = await renderPage();

		expect(tree.type).toBe(projectDetailClient);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
		expect(canManageEvent).not.toHaveBeenCalled();
	});

	it("作者本人 × 活动作品 → 正常渲染（owner 放行）", async () => {
		getSession.mockResolvedValue(LEADER);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const tree = await renderPage();

		expect(tree.type).toBe(projectDetailClient);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
	});

	it("访客 × 个人作品 → 正常渲染（既有行为不变）", async () => {
		dbMock.project.findFirst.mockResolvedValue(
			buildProject({ isSubmission: false }),
		);

		const tree = await renderPage();

		expect(tree.type).toBe(projectDetailClient);
		expect(dbMock.eventProjectSubmission.findMany).not.toHaveBeenCalled();
	});
});

describe("/projects/[projectId] metadata", () => {
	it("访客 × 活动作品 → 与「作品不存在」同款 metadata，不泄露作品标题", async () => {
		getSession.mockResolvedValue(GUEST);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata).toStrictEqual({ title: "Project Not Found" });
	});

	it("平台管理员 × 活动作品 → 正常输出作品 metadata", async () => {
		getSession.mockResolvedValue(SUPER_ADMIN);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata.title).toContain("作品标题");
	});

	it("作者本人 × 活动作品 → 正常输出作品 metadata", async () => {
		getSession.mockResolvedValue(LEADER);
		dbMock.project.findFirst.mockResolvedValue(buildProject(EVENT_WORK));

		const metadata = await generateMetadata({ params: PARAMS });

		expect(metadata.title).toContain("作品标题");
	});
});
