import { beforeEach, describe, expect, it, vi } from "vitest";
import interactiveUsersApp from "../user/interactive-users";
import followedExcludingMutualApp from "../user/bookmarked-users-excluding-mutual";
import { profileRouter } from "../profile";

/**
 * 联系方式隐私裁剪单测（VFY-ACCOUNT-13 回归）：
 * - GET /members（profile.ts）：showWechat=false 必须剔除 wechatId，
 *   showEmail=false 剔除 email（此前仅剔 email，微信号泄露 P0）
 * - GET /user/interactive-users 与 GET /user/followed-users-excluding-mutual：
 *   同口径按各自主人的隐私开关裁剪裸 wechatId/email
 *
 * 风格对齐 profile-update.test.ts 的 router.request 模式：db / auth /
 * authMiddleware / 内容审核全部 mock，不连真实数据库。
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

// db.user.findMany 返回的成员行（字段对齐路由 select）
const memberRow = (overrides: Record<string, unknown>) => ({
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

describe("GET /members（/api/members）隐私裁剪", () => {
	beforeEach(() => {
		dbMock.user.findMany.mockReset();
	});

	it("showWechat=false 且 showEmail=false 的成员：wechatId 与 email 字段都不出现", async () => {
		dbMock.user.findMany.mockResolvedValue([memberRow({})]);

		const response = await profileRouter.request("/members?limit=50");
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.members).toHaveLength(1);
		const member = body.members[0];
		expect("wechatId" in member).toBe(false);
		expect("email" in member).toBe(false);
		// 非联系方式字段不受裁剪影响
		expect(member.username).toBe("member-one");
		expect(member.showWechat).toBe(false);
	});

	it("showWechat=true 且 showEmail=true 的成员：wechatId 与 email 均保留", async () => {
		dbMock.user.findMany.mockResolvedValue([
			memberRow({ showEmail: true, showWechat: true }),
		]);

		const response = await profileRouter.request("/members?limit=50");
		expect(response.status).toBe(200);

		const member = (await response.json()).members[0];
		expect(member.wechatId).toBe("member-one-wechat");
		expect(member.email).toBe("member-one@test.local");
	});

	it("混合列表按各自主人的开关独立裁剪", async () => {
		dbMock.user.findMany.mockResolvedValue([
			memberRow({
				id: "a",
				username: "a",
				showEmail: true,
				showWechat: false,
			}),
			memberRow({
				id: "b",
				username: "b",
				showEmail: false,
				showWechat: true,
			}),
		]);

		const response = await profileRouter.request("/members?limit=50");
		expect(response.status).toBe(200);

		const [a, b] = (await response.json()).members;
		expect("wechatId" in a).toBe(false);
		expect(a.email).toBe("member-one@test.local");
		expect(b.wechatId).toBe("member-one-wechat");
		expect("email" in b).toBe(false);
	});
});

describe("GET /user/interactive-users 隐私裁剪", () => {
	beforeEach(() => {
		authMock.auth.api.getSession.mockReset();
		dbMock.user.findMany.mockReset();
		dbMock.user.count.mockReset();
		authMock.auth.api.getSession.mockResolvedValue({
			user: { id: "viewer-1" },
		});
		dbMock.user.count.mockResolvedValue(1);
	});

	it("showWechat=false 且 showEmail=false 的用户：wechatId 与 email 不出现", async () => {
		dbMock.user.findMany.mockResolvedValue([
			memberRow({ eventRegistrations: [] }),
		]);

		const response = await interactiveUsersApp.request("/");
		expect(response.status).toBe(200);

		const user = (await response.json()).data.users[0];
		expect("wechatId" in user).toBe(false);
		expect("email" in user).toBe(false);
		// 共同活动信息不受裁剪影响
		expect(user.commonEventsCount).toBe(0);
	});

	it("showWechat=true 且 showEmail=true 的用户：wechatId 与 email 保留", async () => {
		dbMock.user.findMany.mockResolvedValue([
			memberRow({
				showEmail: true,
				showWechat: true,
				eventRegistrations: [
					{ id: "reg-1", event: { id: "evt-1", title: "E" } },
				],
			}),
		]);

		const response = await interactiveUsersApp.request("/");
		expect(response.status).toBe(200);

		const user = (await response.json()).data.users[0];
		expect(user.wechatId).toBe("member-one-wechat");
		expect(user.email).toBe("member-one@test.local");
		expect(user.commonEventsCount).toBe(1);
	});

	it("未登录仍返回 401（权限口径未被顺带改变）", async () => {
		authMock.auth.api.getSession.mockResolvedValue(null);

		const response = await interactiveUsersApp.request("/");
		expect(response.status).toBe(401);
	});
});

describe("GET /user/followed-users-excluding-mutual 隐私裁剪", () => {
	beforeEach(() => {
		authMock.auth.api.getSession.mockReset();
		dbMock.user.findMany.mockReset();
		dbMock.user.count.mockReset();
		authMock.auth.api.getSession.mockResolvedValue({
			user: { id: "viewer-1" },
		});
		dbMock.user.count.mockResolvedValue(1);
	});

	it("showWechat=false 且 showEmail=false 的用户：wechatId 与 email 不出现", async () => {
		dbMock.user.findMany.mockResolvedValue([memberRow({})]);

		const response = await followedExcludingMutualApp.request("/");
		expect(response.status).toBe(200);

		const user = (await response.json()).data.users[0];
		expect("wechatId" in user).toBe(false);
		expect("email" in user).toBe(false);
		expect(user.username).toBe("member-one");
	});

	it("showWechat=true 且 showEmail=true 的用户：wechatId 与 email 保留", async () => {
		dbMock.user.findMany.mockResolvedValue([
			memberRow({ showEmail: true, showWechat: true }),
		]);

		const response = await followedExcludingMutualApp.request("/");
		expect(response.status).toBe(200);

		const user = (await response.json()).data.users[0];
		expect(user.wechatId).toBe("member-one-wechat");
		expect(user.email).toBe("member-one@test.local");
	});

	it("未登录仍返回 401（权限口径未被顺带改变）", async () => {
		authMock.auth.api.getSession.mockResolvedValue(null);

		const response = await followedExcludingMutualApp.request("/");
		expect(response.status).toBe(401);
	});
});
