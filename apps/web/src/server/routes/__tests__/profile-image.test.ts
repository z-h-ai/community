import { config } from "@community/config";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { profileRouter } from "../profile";

/**
 * T-ACCT-V5-01 缺口 B：GET /api/profile 出口 image 字段。
 *
 * 此前 select 不含 image，响应里没有该字段，/me 头像 100% 依赖
 * session 链兜底（userProfile?.image || user?.image）。修复后：
 * - select 补 image
 * - 出口接 toLocalDisplayUrl，与 GET /api/auth/get-session 同款口径
 *   （local driver 裸 path 归一为同源回读相对路径；S3 driver 透传）
 *
 * 风格对齐 profile-update.test.ts 的 router.request 模式：db /
 * authMiddleware / 内容审核全部 mock，不连真实数据库。storage driver
 * 用 UPLOAD_DRIVER 显式指定（resolveUploadDriver 显式优先）。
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

const bucket = config.storage.bucketNames.public;

// 字段对齐 GET /profile 的 select（image 归一断言只关心 image /
// wechatQrCode，其余给最小合法值）
const profileRow = (overrides: Record<string, unknown>) => ({
	id: "user-1",
	name: "Tester",
	email: "tester@community.test",
	emailVerified: true,
	username: "tester",
	image: null,
	bio: null,
	region: null,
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
	cpValue: 0,
	joinedAt: new Date("2026-01-01T00:00:00Z"),
	profileViews: 0,
	profilePublic: true,
	showEmail: true,
	showWechat: false,
	realName: null,
	idCard: null,
	idCardVerified: false,
	shippingAddress: null,
	shippingName: null,
	shippingPhone: null,
	identityVerifiedAt: null,
	membershipLevel: null,
	...overrides,
});

let prevUploadDriver: string | undefined;

describe("GET /profile 出口 image 归一（T-ACCT-V5-01 缺口 B）", () => {
	beforeEach(() => {
		prevUploadDriver = process.env.UPLOAD_DRIVER;
		dbMock.user.findUnique.mockReset();
		dbMock.user.findUnique.mockResolvedValue(profileRow({}));
	});

	afterEach(() => {
		// biome lint/performance/noDelete：env 清理用 undefined 赋值
		if (prevUploadDriver === undefined) {
			process.env.UPLOAD_DRIVER = undefined;
		} else {
			process.env.UPLOAD_DRIVER = prevUploadDriver;
		}
	});

	const getProfile = () => profileRouter.request("/profile");

	it("local driver：DB 裸 path image 归一为同源回读相对路径", async () => {
		process.env.UPLOAD_DRIVER = "local";
		dbMock.user.findUnique.mockResolvedValue(
			profileRow({ image: "user-avatar/abc.png" }),
		);

		const response = await getProfile();
		expect(response.status).toBe(200);

		const body = await response.json();
		expect(body.user.image).toBe(
			`/api/uploads/file/${bucket}/user-avatar/abc.png`,
		);
	});

	it("select 必须包含 image（缺字段即兜底 session，修复点）", async () => {
		process.env.UPLOAD_DRIVER = "local";
		await getProfile();

		const args = dbMock.user.findUnique.mock.calls[0][0] as {
			select: Record<string, boolean>;
		};
		expect(args.select.image).toBe(true);
	});

	it("未上传头像：image 字段存在且为 null（非字段缺失）", async () => {
		process.env.UPLOAD_DRIVER = "local";
		dbMock.user.findUnique.mockResolvedValue(profileRow({ image: null }));

		const response = await getProfile();
		const body = await response.json();
		expect("image" in body.user).toBe(true);
		expect(body.user.image).toBeNull();
	});

	it("local driver：已是同源相对路径的 image 原样返回（不二次拼接）", async () => {
		process.env.UPLOAD_DRIVER = "local";
		dbMock.user.findUnique.mockResolvedValue(
			profileRow({
				image: `/api/uploads/file/${bucket}/user-avatar/x.png`,
			}),
		);

		const body = await (await getProfile()).json();
		expect(body.user.image).toBe(
			`/api/uploads/file/${bucket}/user-avatar/x.png`,
		);
	});

	it("S3 driver：image 裸 path 原样透传（部署行为零变化）", async () => {
		process.env.UPLOAD_DRIVER = "s3";
		dbMock.user.findUnique.mockResolvedValue(
			profileRow({ image: "user-avatar/s3.png" }),
		);

		const body = await (await getProfile()).json();
		expect(body.user.image).toBe("user-avatar/s3.png");
	});

	it("wechatQrCode 归一口径不受本次改动影响（S3ACCT-2 回归）", async () => {
		process.env.UPLOAD_DRIVER = "local";
		dbMock.user.findUnique.mockResolvedValue(
			profileRow({ wechatQrCode: "wechat-qr/qr.png" }),
		);

		const body = await (await getProfile()).json();
		expect(body.user.wechatQrCode).toBe(
			`/api/uploads/file/${bucket}/wechat-qr/qr.png`,
		);
	});
});
