import { beforeEach, describe, expect, it, vi } from "vitest";
import { superAdminRouter } from "../super-admin";

/**
 * super-admin GET /admin-logs 分页参数校验单测（router.request 模式，mock 集合
 * 对齐 super-admin-featured.test.ts）。
 *
 * DEF-ADMIN-007（B4）：此前该端点 zValidator("query", adminLogQuerySchema) 走
 * 默认失败响应，非法 limit（如 101）把 zod 全量 issue（字段路径/校验器/expected）
 * 原样回给客户端——信息泄漏 + 日志噪音。改 hook 短路后：
 * - 非法 page/limit → 400 固定文案 `{ error }`，响应体不含任何 zod 内部细节；
 * - 合法查询 → 200 `{ success, data, pagination }`（既有行为零变化）；
 * - 无权限（member / operation_admin）→ 403 Access denied。
 */
const dbMock = vi.hoisted(() => ({
	adminLog: {
		findMany: vi.fn(),
		count: vi.fn(),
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

const getAdminLogs = (query = "") =>
	superAdminRouter.request(`/admin-logs${query}`, { method: "GET" });

beforeEach(() => {
	authMock.api.getSession.mockReset();
	dbMock.adminLog.findMany.mockReset();
	dbMock.adminLog.count.mockReset();
	dbMock.adminLog.findMany.mockResolvedValue([]);
	dbMock.adminLog.count.mockResolvedValue(0);
});

describe("DEF-ADMIN-007 GET /admin-logs 分页校验脱敏", () => {
	it("limit=101 → 400 固定业务文案，不带 zod 全文", async () => {
		const res = await getAdminLogs("?limit=101");
		expect(res.status).toBe(400);

		const body = (await res.json()) as Record<string, unknown>;
		// 只有一个 error 字段，固定文案
		expect(Object.keys(body)).toEqual(["error"]);
		expect(body.error).toBe(
			"Invalid page/limit, must be integers (page >= 1, 1 <= limit <= 100)",
		);

		// 不携带 zod 内部细节（字段路径/issue/expected/校验器名）
		const raw = JSON.stringify(body);
		for (const leaked of [
			"issues",
			"invalid_type",
			"expected",
			"received",
			"ZodError",
			"path",
			"minimum",
			"Number",
		]) {
			expect(raw).not.toContain(leaked);
		}

		// 不触库
		expect(dbMock.adminLog.findMany).not.toHaveBeenCalled();
	});

	it.each(["?page=0", "?limit=abc", "?limit=0", "?page=-1"])(
		"非法查询 %s → 400 同一固定文案",
		async (query) => {
			const res = await getAdminLogs(query);
			expect(res.status).toBe(400);
			const body = (await res.json()) as { error?: string };
			expect(body.error).toBe(
				"Invalid page/limit, must be integers (page >= 1, 1 <= limit <= 100)",
			);
			expect(JSON.stringify(body)).not.toContain("issues");
			expect(dbMock.adminLog.findMany).not.toHaveBeenCalled();
		},
	);

	it("合法查询 → 200 数据 + 分页（既有行为零变化）", async () => {
		authMock.api.getSession.mockResolvedValue({
			user: { id: "admin-1", role: "super_admin" },
		});
		dbMock.adminLog.findMany.mockResolvedValue([
			{
				id: "log-1",
				action: "UPDATE_VISITOR_RESTRICTIONS",
				targetType: "SYSTEM",
				targetId: "visitor_restrictions",
				details: { restrictions: {} },
				admin: {
					id: "admin-1",
					name: "a",
					username: "a",
					email: "a@b.c",
				},
			},
		]);
		dbMock.adminLog.count.mockResolvedValue(51);

		const res = await getAdminLogs(
			"?page=2&limit=20&action=UPDATE_VISITOR_RESTRICTIONS",
		);
		expect(res.status).toBe(200);

		const body = (await res.json()) as {
			success: boolean;
			data: unknown[];
			pagination: { page: number; limit: number; total: number };
		};
		expect(body.success).toBe(true);
		expect(body.data).toHaveLength(1);
		expect(body.pagination).toEqual({
			page: 2,
			limit: 20,
			total: 51,
			totalPages: 3,
		});
		expect(dbMock.adminLog.findMany).toHaveBeenCalledWith(
			expect.objectContaining({
				where: { action: "UPDATE_VISITOR_RESTRICTIONS" },
				skip: 20,
				take: 20,
			}),
		);
	});

	it("无权限（member）→ 403 Access denied", async () => {
		authMock.api.getSession.mockResolvedValue({
			user: { id: "u-1", role: "user" },
		});
		const res = await getAdminLogs("");
		expect(res.status).toBe(403);
		expect(((await res.json()) as { error: string }).error).toBe(
			"Access denied",
		);
	});

	it("未授权 + 非法参数 → 400 固定文案（schema 细节不泄漏，zValidator 先于鉴权为既有顺序）", async () => {
		authMock.api.getSession.mockResolvedValue(null);
		const res = await getAdminLogs("?limit=101");
		expect(res.status).toBe(400);
		const raw = JSON.stringify(await res.json());
		expect(raw).not.toContain("issues");
		expect(raw).not.toContain("ZodError");
	});
});
