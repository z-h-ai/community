import { beforeEach, describe, expect, it, vi } from "vitest";
import { profileRouter } from "../profile";

/**
 * profile 路由单测（风格对齐 user/__tests__/privacy-settings.test.ts 的
 * router.request 模式）。db / authMiddleware / 内容审核均为 mock，不连真实
 * 数据库与腾讯云审核：
 * - authMiddleware 注入固定 user { id: "user-1" }
 * - db.user 为内存 mock，用调用参数断言写库路径
 * - createContentValidator 默认放行（isValid: true），违规用例单独覆写
 */
const dbMock = vi.hoisted(() => ({
	user: {
		findFirst: vi.fn(),
		findUnique: vi.fn(),
		findMany: vi.fn(),
		update: vi.fn(),
		upsert: vi.fn(),
	},
}));

const moderationMock = vi.hoisted(() => {
	const state = {
		// validator 在 profile.ts 模块加载时创建一次并复用，用可变状态让
		// 单个用例能翻转审核结论
		result: {
			isValid: true,
			errors: {},
			results: {},
		} as {
			isValid: boolean;
			errors: Record<string, string>;
			results: Record<string, unknown>;
		},
	};
	return {
		state,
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
		createContentValidator: vi.fn(() => async () => state.result),
	};
});

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));

vi.mock("@community/lib-server/content-moderation", () => moderationMock);

vi.mock("../../middleware/auth", () => ({
	authMiddleware: async (
		c: {
			set: (key: string, value: unknown) => void;
		},
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", { id: "user-1" });
		await next();
	},
}));

const currentUserRow = {
	id: "user-1",
	email: "me@community.test",
	username: null,
	phoneNumber: null,
	idCard: null,
};

const updatedUserRow = {
	id: "user-1",
	name: "New Name",
	username: null,
	bio: null,
	region: null,
	email: "me@community.test",
	emailVerified: true,
	phoneNumber: null,
	gender: null,
	userRoleString: null,
	currentWorkOn: null,
	skills: [],
	whatICanOffer: null,
	whatIAmLookingFor: null,
	lifeStatus: null,
	githubUrl: null,
	twitterUrl: null,
	websiteUrl: null,
	wechatId: null,
	wechatQrCode: null,
	profilePublic: true,
	showEmail: true,
	showWechat: false,
	realName: null,
	idCardVerified: false,
	shippingAddress: null,
	shippingName: null,
	shippingPhone: null,
	identityVerifiedAt: null,
};

const postUpdate = (body: unknown) =>
	profileRouter.request("/profile/update", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify(body),
	});

const getCheckUsername = (username: string) =>
	profileRouter.request(
		`/profile/check-username?username=${encodeURIComponent(username)}`,
	);

describe("GET /profile/check-username", () => {
	beforeEach(() => {
		dbMock.user.findFirst.mockReset();
		dbMock.user.findUnique.mockReset();
		dbMock.user.update.mockReset();
	});

	it("自己当前用户名应可用（查重排除自己）", async () => {
		dbMock.user.findFirst.mockResolvedValue(null);

		const response = await getCheckUsername("validname");
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.available).toBe(true);
		expect(body.message).toBe("Username is available");

		// 查重必须携带 id: { not: 当前用户 }，否则保持原用户名被误报 taken
		expect(dbMock.user.findFirst).toHaveBeenCalledWith(
			expect.objectContaining({
				where: expect.objectContaining({
					username: expect.objectContaining({
						equals: "validname",
						mode: "insensitive",
					}),
					id: { not: "user-1" },
				}),
			}),
		);
	});

	it("他人占用的用户名仍不可用", async () => {
		dbMock.user.findFirst.mockResolvedValue({ id: "user-2" });

		const response = await getCheckUsername("validname");
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.available).toBe(false);
		expect(body.message).toBe("Username is already taken");
	});
});

describe("POST /profile/update", () => {
	beforeEach(() => {
		dbMock.user.findFirst.mockReset();
		dbMock.user.findUnique.mockReset();
		dbMock.user.update.mockReset();
		dbMock.user.findUnique.mockResolvedValue(currentUserRow);
		// update 回读合并写入字段，模拟 Prisma 真实行为（响应映射自更新后行）
		dbMock.user.update.mockImplementation(
			async (args: { data: Record<string, unknown> }) =>
				({ ...updatedUserRow, ...args.data }) as typeof updatedUserRow,
		);
		moderationMock.state.result = {
			isValid: true,
			errors: {},
			results: {},
		};
	});

	it("不接受 email：不写库、不重置 emailVerified，响应保留 email 展示", async () => {
		const response = await postUpdate({
			name: "New Name",
			email: "hijack@community.test",
		});
		expect(response.status).toBe(200);

		const body = await response.json();
		// 响应中的 email 仅作展示回显（本人当前值）
		expect(body.success).toBe(true);
		expect(body.user.email).toBe("me@community.test");
		expect(body.user.emailVerified).toBe(true);

		// 写库只含 name：email / emailVerified 不出现
		const updateArgs = dbMock.user.update.mock.calls[0][0] as {
			data: Record<string, unknown>;
		};
		expect(updateArgs.data).toEqual({ name: "New Name" });
	});

	it("响应不回传明文 idCard，仅保留 idCardVerified", async () => {
		const response = await postUpdate({
			realName: "张三",
			idCard: "110101199001011234",
		});
		expect(response.status).toBe(200);

		const body = await response.json();
		expect("idCard" in body.user).toBe(false);
		expect(body.user.idCardVerified).toBe(false);
		expect(body.user.realName).toBe("张三");

		// 明文仍按原路径入库（GET /api/profile 供本人回读/弹窗预填）
		const updateArgs = dbMock.user.update.mock.calls[0][0] as {
			data: Record<string, unknown>;
		};
		expect(updateArgs.data.idCard).toBe("110101199001011234");
		expect(updateArgs.data.idCardVerified).toBe(false);
	});

	it("空串 username 视为未设置，不写 username", async () => {
		const response = await postUpdate({ name: "New Name", username: "" });
		expect(response.status).toBe(200);

		const updateArgs = dbMock.user.update.mock.calls[0][0] as {
			data: Record<string, unknown>;
		};
		expect(updateArgs.data).toEqual({ name: "New Name" });
	});

	it("空 skills 数组放行（对齐服务端可选口径）", async () => {
		const response = await postUpdate({ skills: [] });
		expect(response.status).toBe(200);

		const updateArgs = dbMock.user.update.mock.calls[0][0] as {
			data: Record<string, unknown>;
		};
		expect(updateArgs.data).toEqual({ skills: [] });
	});

	it("内容审核不通过返回 400", async () => {
		moderationMock.state.result = {
			isValid: false,
			errors: { name: "违规" },
			results: {},
		};

		const response = await postUpdate({ name: "违规名" });
		expect(response.status).toBe(400);

		const body = await response.json();
		expect(body.error).toBe("发布内容含违规信息，请修改后重试");
		expect(dbMock.user.update).not.toHaveBeenCalled();
	});
});
