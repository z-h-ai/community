import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * DEF-ORG-038（GAP-13 收口）：POST /organizations/:slug/invitations 邀请轨
 * admin 提权旁路封堵单测。
 *
 * 缺陷（G13-C 实测定案）：同一「admin 提权」动作在两条轨道行为分叉——
 * - PATCH /:slug/members/:memberId/role：admin 授 admin → 403（已修）；
 * - POST /:slug/invitations：只验 owner/admin 身份即透传 better-auth
 *   createInvitation，role=admin 透传落库 → admin 可绕过 owner 再造 admin
 *   （better-auth 仅拦「非 owner 邀 owner」，不拦「admin 邀 admin」）。
 *
 * 修复语义（ORG-PERMISSION-MATRIX §零 + GAP-13 裁定）：授予 admin/owner
 * 的资格仅 owner 可发起，双轨同口径——
 * - admin 邀 admin → 403「只有组织所有者可以授予管理员角色」，不落邀请；
 * - owner 邀 admin → 200（createInvitation role=admin 透传）；
 * - admin 邀 member → 200（维持既有邀人能力）；
 * - member 邀任何 → 403「Forbidden - not an admin」（既有身份门槛不变）；
 * - 匿名 → 401。
 * 注：CreateInvitationSchema role 枚举为 member|admin（默认 member），
 * owner 不可透传，故拦截条件为显式 role === "admin" 且调用者非 owner。
 *
 * mock 结构复刻 self-removal.test.ts；auth lib mock 提供 createInvitation
 * 桩（不触 better-auth、不触真库、不投递邮件）。
 */
const authState = vi.hoisted(() => ({
	user: null as null | { id: string },
}));

const dbState = vi.hoisted(() => ({
	organization: null as Record<string, unknown> | null,
	// 调用者匹配 owner/admin 的 Member 行（身份校验查询返回）
	adminMember: null as Record<string, unknown> | null,
}));

const db = vi.hoisted(() => ({
	organization: {
		findUnique: vi.fn(async () => dbState.organization),
	},
	member: {
		findFirst: vi.fn(async () => dbState.adminMember),
	},
	invitation: {
		update: vi.fn(async () => ({})),
		findUnique: vi.fn(async () => null),
	},
}));

const createInvitation = vi.hoisted(() =>
	vi.fn(
		async ({
			body,
		}: {
			body: { email: string; role: string; organizationId: string };
		}) => ({
			id: "inv-new",
			email: body.email,
			role: body.role,
			status: "pending",
			organizationId: body.organizationId,
			inviterId: "inviter-1",
			expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
		}),
	),
);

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

vi.mock("@community/lib-server/auth", () => ({
	auth: { api: { createInvitation } },
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({ db }));

const ORG = { id: "org-1", name: "Org One", slug: "org-one" };

// createInvitation 透传后 handler 会回写 metadata 并回读完整邀请行
const fullInvitationRow = (role: string) => ({
	id: "inv-new",
	organizationId: "org-1",
	role,
	status: "pending",
	email: "invite-abc@invitation-placeholder.local",
	expiresAt: new Date(Date.now() + 7 * 24 * 3600 * 1000),
	targetUserId: null,
	targetUser: null,
	user: { id: "user-1", name: "Inviter", email: "inviter@example.com" },
	metadata: null,
	createdAt: new Date(),
	updatedAt: new Date(),
});

const postInvitation = async (body: Record<string, unknown>) => {
	const { organizationsRouter } = await import("../router");
	return organizationsRouter.request("/organizations/org-one/invitations", {
		method: "POST",
		body: JSON.stringify(body),
		headers: { "Content-Type": "application/json" },
	});
};

describe("organizations 邀请轨 admin 提权封堵（DEF-ORG-038 / GAP-13）", () => {
	beforeEach(() => {
		authState.user = null;
		dbState.organization = { ...ORG };
		dbState.adminMember = null;
		db.organization.findUnique.mockClear();
		db.member.findFirst.mockClear();
		db.invitation.update.mockClear();
		db.invitation.findUnique.mockClear();
		createInvitation.mockClear();
	});

	it("匿名调用 → 401", async () => {
		const response = await postInvitation({ role: "admin" });
		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "Unauthorized" });
		expect(createInvitation).not.toHaveBeenCalled();
	});

	it("admin 邀 admin → 403「只有组织所有者可以授予管理员角色」，不落邀请", async () => {
		authState.user = { id: "user-a" };
		dbState.adminMember = {
			id: "member-a",
			organizationId: "org-1",
			userId: "user-a",
			role: "admin",
		};

		const response = await postInvitation({ role: "admin" });
		expect(response.status).toBe(403);
		expect(await response.json()).toEqual({
			error: "只有组织所有者可以授予管理员角色",
		});
		expect(createInvitation).not.toHaveBeenCalled();
		expect(db.invitation.update).not.toHaveBeenCalled();
	});

	it("owner 邀 admin → 200（createInvitation role=admin 透传）", async () => {
		authState.user = { id: "user-o" };
		dbState.adminMember = {
			id: "member-o",
			organizationId: "org-1",
			userId: "user-o",
			role: "owner",
		};
		db.invitation.findUnique.mockResolvedValue(fullInvitationRow("admin"));

		const response = await postInvitation({ role: "admin" });
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.invitation.role).toBe("admin");
		expect(createInvitation).toHaveBeenCalledTimes(1);
		expect(createInvitation.mock.calls[0][0].body.role).toBe("admin");
		expect(createInvitation.mock.calls[0][0].body.organizationId).toBe(
			"org-1",
		);
	});

	it("admin 邀 member → 200（既有邀人能力维持）", async () => {
		authState.user = { id: "user-a" };
		dbState.adminMember = {
			id: "member-a",
			organizationId: "org-1",
			userId: "user-a",
			role: "admin",
		};
		db.invitation.findUnique.mockResolvedValue(fullInvitationRow("member"));

		const response = await postInvitation({ role: "member" });
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.invitation.role).toBe("member");
		expect(createInvitation).toHaveBeenCalledTimes(1);
		expect(createInvitation.mock.calls[0][0].body.role).toBe("member");
	});

	it("role 缺省 → 默认 member，admin 邀请 → 200（默认值不受拦截）", async () => {
		authState.user = { id: "user-a" };
		dbState.adminMember = {
			id: "member-a",
			organizationId: "org-1",
			userId: "user-a",
			role: "admin",
		};
		db.invitation.findUnique.mockResolvedValue(fullInvitationRow("member"));

		const response = await postInvitation({});
		expect(response.status).toBe(200);
		const body = await response.json();
		expect(body.invitation.role).toBe("member");
	});

	it("member 邀任何 → 403「Forbidden - not an admin」（既有身份门槛不变）", async () => {
		authState.user = { id: "user-m" };
		dbState.adminMember = null;

		const response = await postInvitation({ role: "member" });
		expect(response.status).toBe(403);
		expect(await response.json()).toEqual({
			error: "Forbidden - not an admin",
		});
		expect(createInvitation).not.toHaveBeenCalled();
	});
});
