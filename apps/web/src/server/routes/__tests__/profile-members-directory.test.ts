import { beforeEach, describe, expect, it, vi } from "vitest";
import { profileRouter } from "../profile";

/**
 * TC-ACCOUNT-010（DEF-ACCOUNT-006 · B4）：GET /api/profile/members
 * 成员名录消费面接线后的契约回归——
 * - 响应补 UserCardList 兼容形态（success + data.users + data.pagination），
 *   `members` 键原样保留（privacy-trim VFY-ACCOUNT-13 存量断言不破坏）；
 * - page/limit 翻页（UserCardList 消费形态）与存量 offset 语义并存；
 * - search 检索（name/bio/skills，口径对齐 user/follows.ts）；
 * - 非法 page/limit/offset 仍 400（VFY-ACCOUNT-13 口径不放宽）。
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
		c.set("user", { id: "viewer-1" });
		await next();
	},
}));

const memberRow = (overrides: Record<string, unknown> = {}) => ({
	id: "member-1",
	name: "Member One",
	username: "member-one",
	bio: null,
	region: null,
	userRoleString: null,
	currentWorkOn: null,
	skills: [],
	whatICanOffer: null,
	whatIAmLookingFor: null,
	lifeStatus: null,
	githubUrl: null,
	twitterUrl: null,
	websiteUrl: null,
	wechatId: "member-one-wechat",
	showEmail: false,
	showWechat: false,
	email: "member-one@test.local",
	profileViews: 0,
	joinedAt: new Date("2026-01-01T00:00:00Z"),
	membershipLevel: null,
	projects: [],
	...overrides,
});

describe("GET /members 成员名录消费面（DEF-ACCOUNT-006）", () => {
	beforeEach(() => {
		dbMock.user.findMany.mockReset();
		dbMock.user.count.mockReset();
		dbMock.user.findMany.mockResolvedValue([memberRow({})]);
		dbMock.user.count.mockResolvedValue(21);
	});

	it("响应含 UserCardList 兼容形态（data.users + data.pagination）且 members 键保留", async () => {
		const response = await profileRouter.request("/members?limit=20");
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.success).toBe(true);
		expect(body.data.users).toHaveLength(1);
		expect(body.data.pagination).toEqual({
			page: 1,
			limit: 20,
			total: 21,
			totalPages: 2,
		});
		// 存量契约：members 键原样保留（VFY-ACCOUNT-13 断言依赖）
		expect(body.members).toHaveLength(1);
		expect(body.members[0].username).toBe("member-one");
	});

	it("page 参数推导 offset（UserCardList 翻页形态）", async () => {
		await profileRouter.request("/members?page=3&limit=10");

		expect(dbMock.user.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ skip: 20, take: 10 }),
		);
	});

	it("存量 offset 参数语义不变（与 page 并存时 offset 优先）", async () => {
		await profileRouter.request("/members?offset=30&limit=5");

		expect(dbMock.user.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ skip: 30, take: 5 }),
		);
	});

	it("search 参数下沉 name/bio/skills 检索条件", async () => {
		await profileRouter.request("/members?search=alice");

		const call = dbMock.user.findMany.mock.calls[0][0];
		expect(call.where.OR).toHaveLength(3);
		expect(call.where.profilePublic).toBe(true);
		expect(dbMock.user.count).toHaveBeenCalledWith(
			expect.objectContaining({
				where: expect.objectContaining({ OR: expect.any(Array) }),
			}),
		);
	});

	it("无 search 时不注入检索条件（存量行为零变化）", async () => {
		await profileRouter.request("/members");

		const call = dbMock.user.findMany.mock.calls[0][0];
		expect(call.where.OR).toBeUndefined();
		expect(call.where.profilePublic).toBe(true);
	});

	it.each([
		["/members?page=0", "page"],
		["/members?page=abc", "page"],
		["/members?limit=0", "limit"],
		["/members?limit=500", "limit"],
		["/members?offset=-1", "offset"],
	])("非法参数 %s 仍返回 400（VFY-ACCOUNT-13 口径不放宽）", async (url) => {
		const response = await profileRouter.request(url);
		expect(response.status).toBe(400);
	});
});
