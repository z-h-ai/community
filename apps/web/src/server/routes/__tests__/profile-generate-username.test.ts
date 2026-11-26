import { beforeEach, describe, expect, it, vi } from "vitest";
import { profileRouter } from "../profile";

/**
 * TC-ACCOUNT-010（DEF-ACCOUNT-006 · B4）：POST /api/profile/generate-username
 * 消费面接线后的端点行为回归——
 * - 无用户名：生成并落库（db.user.update 恰好一次），返回生成值；
 * - 已有用户名：幂等返回既有值，不重复写库；
 * - 用户不存在：404。
 *
 * 风格对齐 privacy-trim.test.ts：db / auth / authMiddleware / 内容审核全部
 * mock，不连真实数据库。
 */
const dbMock = vi.hoisted(() => ({
	user: {
		findFirst: vi.fn(),
		findUnique: vi.fn(),
		findMany: vi.fn(),
		count: vi.fn(),
		update: vi.fn(),
		upsert: vi.fn(),
	},
}));

const authMock = vi.hoisted(() => ({
	auth: {
		api: {
			getSession: vi.fn(),
		},
	},
}));

const moderationMock = vi.hoisted(() => ({
	ContentType: {
		USER_NAME: "user_name",
		USER_BIO: "user_bio",
		USER_USERNAME: "user_username",
		USER_REGION: "user_region",
		USER_ROLE: "user_role",
		USER_CURRENT_WORK: "user_current_work",
		USER_OFFER: "user_offer",
		USER_LOOKING_FOR: "user_looking_for",
		USER_LIFE_STATUS: "user_life_status",
		USER_WECHAT_ID: "user_wechat_id",
		USER_REAL_NAME: "user_real_name",
		USER_ID_CARD: "user_id_card",
		USER_SHIPPING_NAME: "user_shipping_name",
		USER_SHIPPING_ADDRESS: "user_shipping_address",
		USER_SHIPPING_PHONE: "user_shipping_phone",
	},
	createContentValidator: vi.fn(() => async () => ({
		isValid: true,
		errors: {},
		results: {},
	})),
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));

vi.mock("@community/lib-server/auth", () => authMock);

vi.mock("@community/lib-server/content-moderation", () => moderationMock);

vi.mock("../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", { id: "user-1" });
		await next();
	},
}));

describe("POST /profile/generate-username（DEF-ACCOUNT-006 接线回归）", () => {
	beforeEach(() => {
		dbMock.user.findUnique.mockReset();
		dbMock.user.findMany.mockReset();
		dbMock.user.update.mockReset();
	});

	it("无用户名：生成并落库恰好一次，返回生成值", async () => {
		dbMock.user.findUnique.mockResolvedValue({
			id: "user-1",
			name: "Alice",
			username: null,
		});
		dbMock.user.findMany.mockResolvedValue([
			{ username: "alice" },
			{ username: "bob" },
		]);
		dbMock.user.update.mockResolvedValue({
			id: "user-1",
			username: "alice-2f8a1",
		});

		const response = await profileRouter.request(
			"/profile/generate-username",
			{ method: "POST" },
		);
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.success).toBe(true);
		expect(body.message).toBe("Username generated successfully");
		expect(body.username).toBe("alice-2f8a1");
		expect(dbMock.user.update).toHaveBeenCalledTimes(1);
		const updateArg = dbMock.user.update.mock.calls[0][0];
		expect(updateArg.where).toEqual({ id: "user-1" });
		expect(typeof updateArg.data.username).toBe("string");
		expect(updateArg.data.username.length).toBeGreaterThan(0);
	});

	it("已有用户名：幂等返回既有值，不重复写库", async () => {
		dbMock.user.findUnique.mockResolvedValue({
			id: "user-1",
			name: "Alice",
			username: "alice-existing",
		});

		const response = await profileRouter.request(
			"/profile/generate-username",
			{ method: "POST" },
		);
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.success).toBe(true);
		expect(body.message).toBe("Username already exists");
		expect(body.username).toBe("alice-existing");
		expect(dbMock.user.update).not.toHaveBeenCalled();
	});

	it("用户不存在：404", async () => {
		dbMock.user.findUnique.mockResolvedValue(null);

		const response = await profileRouter.request(
			"/profile/generate-username",
			{ method: "POST" },
		);
		expect(response.status).toBe(404);
	});
});
