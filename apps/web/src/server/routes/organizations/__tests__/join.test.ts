import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * DEF-ORG-003（B3）：POST /organizations/:id/join 鉴权口径单测。
 *
 * 核实结论（§五 运行时验证项「join 端点 handler 内是否自校验会话」）：
 * handler 内无会话自校验，也不落库——deprecated 墓碑端点，纯 302 指路
 * /applications，匿名调用无写入面。修复为补 authMiddleware（只收紧）：
 * 匿名 401，已登录调用方维持原 302 响应体（既有合法请求 100% 兼容）。
 *
 * middleware/auth mock 复刻真实 authMiddleware 的 401 形状；
 * db mock 为空对象（join 链路不触库）。
 */
const authState = vi.hoisted(() => ({
	session: null as null | { userId: string },
}));

vi.mock("../../../middleware/auth", () => ({
	authMiddleware: async (
		c: {
			json: (body: unknown, status: number) => unknown;
			set: (key: string, value: unknown) => void;
		},
		next: () => Promise<void>,
	) => {
		if (!authState.session) {
			return c.json({ error: "Unauthorized" }, 401);
		}
		c.set("session", authState.session);
		c.set("user", { id: authState.session.userId });
		await next();
	},
	optionalAuthMiddleware: async (
		c: {
			set: (key: string, value: unknown) => void;
		},
		next: () => Promise<void>,
	) => {
		await next();
	},
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({ db: {} }));

describe("organizations join 端点鉴权（DEF-ORG-003）", () => {
	beforeEach(() => {
		authState.session = null;
	});

	it("匿名调用 → 401（补 authMiddleware 后不再裸放行）", async () => {
		const { organizationsRouter } = await import("../router");
		const response = await organizationsRouter.request(
			"/organizations/org-1/join",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({}),
			},
		);

		expect(response.status).toBe(401);
		expect(await response.json()).toEqual({ error: "Unauthorized" });
	});

	it("已登录调用 → 302 墓碑响应，redirectTo 指向 /applications（既有合法请求兼容）", async () => {
		authState.session = { userId: "user-1" };
		const { organizationsRouter } = await import("../router");
		const response = await organizationsRouter.request(
			"/organizations/org-1/join",
			{
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ message: "hi" }),
			},
		);

		expect(response.status).toBe(302);
		expect(await response.json()).toEqual({
			message:
				"Please use /api/organizations/applications endpoint instead",
			redirectTo: "/api/organizations/applications",
		});
	});
});
