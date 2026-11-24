import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * DEF-ORG-004（B3）：POST /organizations/applications/withdraw 单测。
 *
 * WITHDRAWN 此前为无生产者死值（枚举有值、无任何写入路径），申请人无法
 * 撤回申请。本端点补「撤回申请」动作：查询即限定本人 + PENDING；事务内
 * 先清历史 WITHDRAWN 行（@@unique([organizationId, userId, status]) 同法
 * VFY-ORG-09）再落 WITHDRAWN；邀请码链路回滚 PENDING 并解除关联。
 *
 * middleware/auth mock 复刻真实 authMiddleware 的 401 形状；
 * db mock 记录调用（不触真库）。
 */
const authState = vi.hoisted(() => ({
	user: null as null | { id: string },
}));

const dbState = vi.hoisted(() => ({
	application: null as Record<string, unknown> | null,
}));

const db = vi.hoisted(() => ({
	organizationApplication: {
		findFirst: vi.fn(async () => dbState.application),
		deleteMany: vi.fn(async () => ({ count: 0 })),
		update: vi.fn(async ({ data }: { data: { status: string } }) => ({
			id: "app-1",
			status: data.status,
		})),
	},
	organizationInvitationRequest: {
		update: vi.fn(async () => ({})),
	},
	$transaction: vi.fn(async (fn: (tx: typeof db) => Promise<unknown>) =>
		fn(db),
	),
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

const post = async (payload: unknown) => {
	const { organizationsRouter } = await import("../router");
	return organizationsRouter.request("/organizations/applications/withdraw", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(payload),
	});
};

describe("organizations applications withdraw（DEF-ORG-004）", () => {
	beforeEach(() => {
		authState.user = null;
		dbState.application = null;
		db.organizationApplication.findFirst.mockClear();
		db.organizationApplication.deleteMany.mockClear();
		db.organizationApplication.update.mockClear();
		db.organizationInvitationRequest.update.mockClear();
		db.$transaction.mockClear();
	});

	it("匿名调用 → 401", async () => {
		const response = await post({ organizationId: "org-1" });
		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "Unauthorized" });
	});

	it("body 缺 organizationId → 400（zod 校验）", async () => {
		authState.user = { id: "user-1" };
		const response = await post({});
		expect(response.status).toBe(400);
	});

	it("无待审申请 → 404（含组织未知/非本人/已终态，不泄漏历史）", async () => {
		authState.user = { id: "user-1" };
		const response = await post({ organizationId: "org-1" });
		expect(response.status).toBe(404);
		expect(await response.json()).toEqual({
			error: "没有可撤回的待审申请",
		});
	});

	it("本人 PENDING 申请 → WITHDRAWN 落库 + 邀请码链路回滚 PENDING", async () => {
		authState.user = { id: "user-1" };
		dbState.application = {
			id: "app-1",
			organizationId: "org-1",
			userId: "user-1",
			status: "PENDING",
			organization: { id: "org-1", slug: "org" },
			invitationRequest: { id: "irq-1", status: "APPLICATION_SUBMITTED" },
		};

		const response = await post({ organizationId: "org-1" });
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.application.status).toBe("WITHDRAWN");

		expect(db.$transaction).toHaveBeenCalledTimes(1);
		expect(db.organizationApplication.update).toHaveBeenCalledWith({
			where: { id: "app-1" },
			data: { status: "WITHDRAWN" },
			include: { organization: true, invitationRequest: true },
		});
		expect(db.organizationInvitationRequest.update).toHaveBeenCalledWith({
			where: { id: "irq-1" },
			data: { status: "PENDING", applicationId: null },
		});
	});

	it("落 WITHDRAWN 前先清同组织历史 WITHDRAWN 行（唯一约束防 P2002）", async () => {
		authState.user = { id: "user-1" };
		dbState.application = {
			id: "app-2",
			organizationId: "org-1",
			userId: "user-1",
			status: "PENDING",
			organization: { id: "org-1", slug: "org" },
			invitationRequest: null,
		};

		const response = await post({ organizationId: "org-1" });
		expect(response.status).toBe(200);
		expect(db.organizationApplication.deleteMany).toHaveBeenCalledWith({
			where: {
				organizationId: "org-1",
				userId: "user-1",
				status: "WITHDRAWN",
				id: { not: "app-2" },
			},
		});
		expect(db.organizationInvitationRequest.update).not.toHaveBeenCalled();
	});
});
