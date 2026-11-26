import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * DEF-ORG-005（补实现）：DELETE /organizations/:slug/members/self 与
 * DELETE /organizations/:slug/members/:memberId 自助退出（self-removal）单测。
 *
 * 缺陷（G13-A 实测定案）：成员无自助退出组织路径——
 * - DELETE /:slug/members/:memberId 原先要求操作者是 owner/admin，普通
 *   member 删除自己 403 "Forbidden - not an admin"；
 * - UI「离开组织」按钮只在 admin 分支渲染。
 *
 * 修复语义（ORG 产品地图 MEMBER-USER-JOURNEY / PERMISSION-MATRIX 裁定）：
 * - member / admin（含墓碑角色 core）可自助退出：200 + 本人 Member 行删除；
 * - owner 唯一所有者不能退出：403「须先转移所有权」，不落删除；
 * - 非成员 / 组织不存在：404；admin 移除「他人」原行为原样保留；
 * - member 触达他人行仍是 403（不放宽管理权）。
 *
 * middleware/auth mock 复刻真实 authMiddleware 的 401 形状；
 * db mock 记录调用（不触真库）。
 */
const authState = vi.hoisted(() => ({
	user: null as null | { id: string },
}));

const dbState = vi.hoisted(() => ({
	organization: null as Record<string, unknown> | null,
	// 调用者本人 Member 行（self 分支查询返回）
	selfMember: null as Record<string, unknown> | null,
	// 调用者匹配 owner/admin 的 Member 行（admin 校验查询返回）
	adminMember: null as Record<string, unknown> | null,
	// 按 id 查询的目标 Member 行
	targetMember: null as Record<string, unknown> | null,
	deletedIds: [] as string[],
}));

const db = vi.hoisted(() => ({
	organization: {
		findUnique: vi.fn(async () => dbState.organization),
	},
	member: {
		findFirst: vi.fn(
			async ({
				where,
			}: {
				where: {
					organizationId?: string;
					userId?: string;
					role?: unknown;
				};
			}) => {
				// admin 校验查询带 role: { in: [...] }；self 查询不带
				if (where.role) {
					return dbState.adminMember;
				}
				return dbState.selfMember;
			},
		),
		findUnique: vi.fn(async ({ where }: { where: { id: string } }) =>
			dbState.targetMember && dbState.targetMember.id === where.id
				? dbState.targetMember
				: null,
		),
		delete: vi.fn(async ({ where }: { where: { id: string } }) => {
			dbState.deletedIds.push(where.id);
			return {};
		}),
	},
}));

vi.mock("../../../middleware/auth", () => ({
	authMiddleware: async (
		c: {
			json: (body: unknown, status: number) => unknown;
			set: (key: string, value: unknown) => void;
		},
		next: () => Promise<void>,
	) => {
		if (!authState.user) {
			return c.json({ error: "Unauthorized" }, 401);
		}
		c.set("session", { userId: authState.user.id });
		c.set("user", authState.user);
		await next();
	},
	optionalAuthMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		await next();
	},
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({ db }));

const ORG = { id: "org-1", name: "Org One", slug: "org-one" };

const deleteRoute = async (path: string) => {
	const { organizationsRouter } = await import("../router");
	return organizationsRouter.request(path, { method: "DELETE" });
};

describe("organizations 成员自助退出（DEF-ORG-005）", () => {
	beforeEach(() => {
		authState.user = null;
		dbState.organization = { ...ORG };
		dbState.selfMember = null;
		dbState.adminMember = null;
		dbState.targetMember = null;
		dbState.deletedIds = [];
		db.member.findFirst.mockClear();
		db.member.findUnique.mockClear();
		db.member.delete.mockClear();
	});

	it("匿名调用 /members/self → 401", async () => {
		const response = await deleteRoute(
			"/organizations/org-one/members/self",
		);
		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "Unauthorized" });
		expect(db.member.delete).not.toHaveBeenCalled();
	});

	it("member 经 /members/self 自退 → 200 + 本人 Member 行删除", async () => {
		authState.user = { id: "user-m" };
		dbState.selfMember = {
			id: "member-m",
			organizationId: "org-1",
			userId: "user-m",
			role: "member",
		};

		const response = await deleteRoute(
			"/organizations/org-one/members/self",
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			message: "You have left the organization",
		});
		expect(db.member.delete).toHaveBeenCalledTimes(1);
		expect(db.member.delete).toHaveBeenCalledWith({
			where: { id: "member-m" },
		});
	});

	it("member 以本人 memberRowId 调 /members/:memberId → 识别为自助退出（200 + 删本人行）", async () => {
		authState.user = { id: "user-m" };
		dbState.selfMember = {
			id: "member-m",
			organizationId: "org-1",
			userId: "user-m",
			role: "member",
		};

		const response = await deleteRoute(
			"/organizations/org-one/members/member-m",
		);
		expect(response.status).toBe(200);
		expect(db.member.delete).toHaveBeenCalledWith({
			where: { id: "member-m" },
		});
	});

	it("owner 自退 → 403「须先转移所有权」，不落删除", async () => {
		authState.user = { id: "user-o" };
		dbState.selfMember = {
			id: "member-o",
			organizationId: "org-1",
			userId: "user-o",
			role: "owner",
		};

		const response = await deleteRoute(
			"/organizations/org-one/members/self",
		);
		expect(response.status).toBe(403);
		const body = await response.json();
		expect(body.error).toMatch(/transfer ownership/i);
		expect(db.member.delete).not.toHaveBeenCalled();
	});

	it("admin 自退 → 200（退出即放弃管理权，允许）", async () => {
		authState.user = { id: "user-a" };
		dbState.selfMember = {
			id: "member-a",
			organizationId: "org-1",
			userId: "user-a",
			role: "admin",
		};

		const response = await deleteRoute(
			"/organizations/org-one/members/self",
		);
		expect(response.status).toBe(200);
		expect(db.member.delete).toHaveBeenCalledWith({
			where: { id: "member-a" },
		});
	});

	it("非成员调用 /members/self → 404（组织内无本人 Member 行）", async () => {
		authState.user = { id: "user-x" };
		dbState.selfMember = null;

		const response = await deleteRoute(
			"/organizations/org-one/members/self",
		);
		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({
			error: "You are not a member of this organization",
		});
		expect(db.member.delete).not.toHaveBeenCalled();
	});

	it("admin 移除「他人」→ 维持原行为（200 + Member removed successfully）", async () => {
		authState.user = { id: "user-a" };
		dbState.selfMember = {
			id: "member-a",
			organizationId: "org-1",
			userId: "user-a",
			role: "admin",
		};
		dbState.adminMember = {
			id: "member-a",
			organizationId: "org-1",
			userId: "user-a",
			role: "admin",
		};
		dbState.targetMember = {
			id: "member-t",
			organizationId: "org-1",
			userId: "user-t",
			role: "member",
		};

		const response = await deleteRoute(
			"/organizations/org-one/members/member-t",
		);
		expect(response.status).toBe(200);
		expect(await response.json()).toEqual({
			message: "Member removed successfully",
		});
		expect(db.member.delete).toHaveBeenCalledWith({
			where: { id: "member-t" },
		});
	});

	it("member 触达他人行 → 维持 403 Forbidden - not an admin（不放宽管理权）", async () => {
		authState.user = { id: "user-m" };
		dbState.selfMember = {
			id: "member-m",
			organizationId: "org-1",
			userId: "user-m",
			role: "member",
		};
		dbState.targetMember = {
			id: "member-t",
			organizationId: "org-1",
			userId: "user-t",
			role: "member",
		};

		const response = await deleteRoute(
			"/organizations/org-one/members/member-t",
		);
		expect(response.status).toBe(403);
		expect(await response.json()).toEqual({
			error: "Forbidden - not an admin",
		});
		expect(db.member.delete).not.toHaveBeenCalled();
	});

	it("组织不存在 → 404", async () => {
		authState.user = { id: "user-m" };
		dbState.organization = null;

		const response = await deleteRoute("/organizations/ghost/members/self");
		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({
			error: "Organization not found",
		});
	});
});
