import { beforeEach, describe, expect, it, vi } from "vitest";
import { likesRouter } from "../likes";

/**
 * TC-ACCOUNT-010（DEF-ACCOUNT-006 · B4）：GET /api/user/likes 点赞历史
 * 消费面接线后的契约回归——
 * - 响应 data.users + data.pagination 形态（UserCardList 直连消费）；
 * - 卡片消费字段补 profilePublic（/u 链接开关）与 currentWorkOn，
 *   联系方式字段（email/wechatId）不进 select（隐私安全缺省）；
 * - search 下沉 likedUser 检索（name/bio/skills，口径对齐 user/follows.ts）；
 * - page/limit 翻页与 likeDate 字段保留。
 *
 * 注意：POST·DELETE /api/user/:userId/like 本就有消费面（/u 主页
 * UserLikeButton），本票只接线 GET 历史列表——B2 §3.2「三端点全无入口」
 * 断言经源码核实仅 GET 成立。
 */
const dbMock = vi.hoisted(() => ({
	userLike: {
		findUnique: vi.fn(),
		findMany: vi.fn(),
		create: vi.fn(),
		deleteMany: vi.fn(),
		count: vi.fn(),
	},
}));

const notificationMock = vi.hoisted(() => ({
	NotificationService: {
		notifyUserLiked: vi.fn(),
	},
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({
	db: dbMock,
}));

vi.mock("@/features/notifications/service", () => notificationMock);

// 相对路径按测试文件位置解析：routes/user/__tests__/ → ../../../ = server/
vi.mock("../../../middleware/auth", () => ({
	authMiddleware: async (
		c: { set: (key: string, value: unknown) => void },
		next: () => Promise<void>,
	) => {
		c.set("session", {});
		c.set("user", { id: "liker-1" });
		await next();
	},
}));

const likeRow = (overrides: Record<string, unknown> = {}) => ({
	id: "like-1",
	createdAt: new Date("2026-06-01T00:00:00Z"),
	likedUser: {
		id: "liked-1",
		name: "Liked One",
		username: "liked-one",
		image: null,
		bio: "hello",
		region: null,
		userRoleString: null,
		skills: ["rust"],
		profilePublic: true,
		currentWorkOn: null,
		createdAt: new Date("2026-01-01T00:00:00Z"),
	},
	...overrides,
});

describe("GET /likes 点赞历史消费面（DEF-ACCOUNT-006）", () => {
	beforeEach(() => {
		dbMock.userLike.findMany.mockReset();
		dbMock.userLike.count.mockReset();
		dbMock.userLike.findMany.mockResolvedValue([likeRow({})]);
		dbMock.userLike.count.mockResolvedValue(1);
	});

	it("响应 data.users + data.pagination，卡片带 likeDate 与 /u 链接开关字段", async () => {
		const response = await likesRouter.request("/likes");
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.success).toBe(true);
		expect(body.data.users).toHaveLength(1);
		expect(body.data.users[0].username).toBe("liked-one");
		expect(body.data.users[0].likeDate).toBeDefined();
		expect(body.data.users[0].profilePublic).toBe(true);
		expect(body.data.pagination).toEqual({
			page: 1,
			limit: 20,
			total: 1,
			totalPages: 1,
		});
		// 隐私安全缺省：联系方式字段不进卡片载荷
		expect("email" in body.data.users[0]).toBe(false);
		expect("wechatId" in body.data.users[0]).toBe(false);
	});

	it("page/limit 翻页参数下沉 findMany（skip/take）", async () => {
		await likesRouter.request("/likes?page=3&limit=5");

		expect(dbMock.userLike.findMany).toHaveBeenCalledWith(
			expect.objectContaining({ skip: 10, take: 5 }),
		);
	});

	it("search 参数下沉 likedUser 检索条件（name/bio/skills）", async () => {
		await likesRouter.request("/likes?search=rust");

		const call = dbMock.userLike.findMany.mock.calls[0][0];
		expect(call.where.likedUser.OR).toHaveLength(3);
		expect(call.where.likedUser.profilePublic).toBe(true);
	});

	it("无 search 时 likedUser 条件保持存量口径（无 OR）", async () => {
		await likesRouter.request("/likes");

		const call = dbMock.userLike.findMany.mock.calls[0][0];
		expect(call.where.likedUser.OR).toBeUndefined();
		expect(call.where.likedUser.profilePublic).toBe(true);
	});
});
