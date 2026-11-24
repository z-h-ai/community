import { beforeEach, describe, expect, it, vi } from "vitest";
import { superAdminRouter } from "../super-admin";

/**
 * super-admin featured PATCH 路由单测（router.request 模式，风格对齐
 * newsletter.test.ts / profile-update.test.ts）。db / auth / queries 全 mock：
 * - DEF-ADMIN-001（B3）：/events/:id/featured 与 /projects/:id/featured 此前
 *   裸 `c.req.json()` 解构直取，非布尔脏值直落 featured 列。补 zod 收口后：
 *   合法 `{ featured: boolean }` → 200 + update 落库（既有合法请求 100% 兼容）；
 *   非法 body → 400 且不触库；未授权（含带非法 body）→ 403 先于 400。
 */
const dbMock = vi.hoisted(() => ({
	event: {
		findUnique: vi.fn(),
		update: vi.fn(),
	},
	project: {
		findUnique: vi.fn(),
		update: vi.fn(),
	},
}));

const authMock = vi.hoisted(() => ({
	api: {
		getSession: vi.fn(),
	},
}));

const adminQueriesMock = vi.hoisted(() => ({
	adminAdjustUserCP: vi.fn(),
	adminUnbanUser: vi.fn(),
	getAdminUserDetail: vi.fn(),
	getAdminUsersList: vi.fn(),
	getAllSystemConfigs: vi.fn(),
	getDashboardStats: vi.fn(),
	logAdminAction: vi.fn(),
	updateSystemConfig: vi.fn(),
}));

const badgeQueriesMock = vi.hoisted(() => ({
	awardBadge: vi.fn(),
	createBadge: vi.fn(),
	deleteBadge: vi.fn(),
	getAllBadges: vi.fn(),
	getUserBadges: vi.fn(),
	revokeBadge: vi.fn(),
	updateBadge: vi.fn(),
}));

const contributionQueriesMock = vi.hoisted(() => ({
	getPendingContributions: vi.fn(),
	reviewContribution: vi.fn(),
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/auth", () => ({ auth: authMock }));
vi.mock("@community/lib-server/database/prisma/queries/admin", () => ({
	...adminQueriesMock,
}));
vi.mock("@community/lib-server/database/prisma/queries/badges", () => ({
	...badgeQueriesMock,
}));
vi.mock("@community/lib-server/database/prisma/queries/contributions", () => ({
	...contributionQueriesMock,
}));

const superAdminSession = {
	user: { id: "admin-1", role: "super_admin" },
};

const patchEventFeatured = (body: unknown) =>
	superAdminRouter.request("/events/event-1/featured", {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});

const patchProjectFeatured = (body: unknown) =>
	superAdminRouter.request("/projects/project-1/featured", {
		method: "PATCH",
		headers: { "Content-Type": "application/json" },
		body: typeof body === "string" ? body : JSON.stringify(body),
	});

beforeEach(() => {
	authMock.api.getSession.mockReset();
	dbMock.event.findUnique.mockReset();
	dbMock.event.update.mockReset();
	dbMock.project.findUnique.mockReset();
	dbMock.project.update.mockReset();
	adminQueriesMock.logAdminAction.mockReset();
	adminQueriesMock.logAdminAction.mockResolvedValue(undefined);
});

describe("PATCH /super-admin/events/:id/featured（DEF-ADMIN-001）", () => {
	it("合法布尔 body：200 + update 落库 + 审计日志（既有合法请求行为不变）", async () => {
		authMock.api.getSession.mockResolvedValue(superAdminSession);
		dbMock.event.findUnique.mockResolvedValue({
			id: "event-1",
			title: "活动一",
		});
		dbMock.event.update.mockResolvedValue({
			id: "event-1",
			featured: true,
		});

		const response = await patchEventFeatured({ featured: true });

		expect(response.status).toBe(200);
		expect(dbMock.event.update).toHaveBeenCalledWith({
			where: { id: "event-1" },
			data: { featured: true },
		});
		expect(adminQueriesMock.logAdminAction).toHaveBeenCalledWith(
			expect.objectContaining({
				action: "FEATURE_EVENT",
				targetType: "Event",
				targetId: "event-1",
			}),
		);
	});

	it("字符串脏值 body：400 且不触库（此前直落 featured 列）", async () => {
		authMock.api.getSession.mockResolvedValue(superAdminSession);

		const response = await patchEventFeatured({ featured: "yes" });

		expect(response.status).toBe(400);
		expect(dbMock.event.findUnique).not.toHaveBeenCalled();
		expect(dbMock.event.update).not.toHaveBeenCalled();
		expect(adminQueriesMock.logAdminAction).not.toHaveBeenCalled();
	});

	it("缺失 featured 字段：400 且不触库（此前 undefined 静默 no-op 返回 200）", async () => {
		authMock.api.getSession.mockResolvedValue(superAdminSession);

		const response = await patchEventFeatured({});

		expect(response.status).toBe(400);
		expect(dbMock.event.update).not.toHaveBeenCalled();
	});

	it("无会话带非法 body：403 先于 400（鉴权中间件先于 zValidator）", async () => {
		authMock.api.getSession.mockResolvedValue(null);

		const response = await patchEventFeatured({ featured: "yes" });

		expect(response.status).toBe(403);
		expect(dbMock.event.update).not.toHaveBeenCalled();
	});

	it("活动不存在：404 且不写库", async () => {
		authMock.api.getSession.mockResolvedValue(superAdminSession);
		dbMock.event.findUnique.mockResolvedValue(null);

		const response = await patchEventFeatured({ featured: false });

		expect(response.status).toBe(404);
		expect(dbMock.event.update).not.toHaveBeenCalled();
	});
});

describe("PATCH /super-admin/projects/:id/featured（DEF-ADMIN-001）", () => {
	it("合法布尔 body：200 + update 落库 + 审计日志", async () => {
		authMock.api.getSession.mockResolvedValue(superAdminSession);
		dbMock.project.findUnique.mockResolvedValue({
			id: "project-1",
			title: "作品一",
		});
		dbMock.project.update.mockResolvedValue({
			id: "project-1",
			featured: false,
		});

		const response = await patchProjectFeatured({ featured: false });

		expect(response.status).toBe(200);
		expect(dbMock.project.update).toHaveBeenCalledWith({
			where: { id: "project-1" },
			data: { featured: false },
		});
		expect(adminQueriesMock.logAdminAction).toHaveBeenCalledWith(
			expect.objectContaining({
				action: "UNFEATURE_PROJECT",
				targetType: "Project",
				targetId: "project-1",
			}),
		);
	});

	it("数字脏值 body：400 且不触库", async () => {
		authMock.api.getSession.mockResolvedValue(superAdminSession);

		const response = await patchProjectFeatured({ featured: 1 });

		expect(response.status).toBe(400);
		expect(dbMock.project.findUnique).not.toHaveBeenCalled();
		expect(dbMock.project.update).not.toHaveBeenCalled();
	});
});
