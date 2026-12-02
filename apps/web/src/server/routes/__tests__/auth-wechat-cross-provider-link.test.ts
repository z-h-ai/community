import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-LAUNCH-01：微信跨端识别。
 *
 * 电脑扫码（wechat-pc）和微信内授权（wechat-mobile）是两个 provider，better-auth
 * 按「providerId + accountId」找老用户。一个人在电脑上验证手机号、并入原账号后，
 * 原账号的邮箱不是微信占位邮箱，换到微信里再登录会被当成新用户。
 * 现在 getUserInfo 按 accountId（= unionid）反查另一个 provider 名下已绑定的用户，
 * 把邮箱带给 mapProfileToUser，让 better-auth 按邮箱找到并关联。
 *
 * 钉死：
 * - 反查只在两个微信 provider 里找，且 accountId 为空时不查库；
 * - 查库出错不抛出（退回原行为，登录不中断）；
 * - 插件层：getUserInfo 把 linkedEmail 放进用户资料，mapProfileToUser 优先用它；
 *   没有已绑定用户时仍是占位邮箱。
 */

const { dbMock } = vi.hoisted(() => ({
	dbMock: { account: { findFirst: vi.fn() } },
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/logs", () => ({
	logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import {
	WECHAT_OAUTH_PROVIDER_IDS,
	findLinkedWeChatUserEmail,
} from "@community/lib-server/auth/lib/wechat-cross-provider-link";
import {
	createDualWeChatOAuthPlugin,
	createWeChatOAuthPlugin,
} from "@community/lib-server/auth/plugins/wechat-oauth-plugin";

const UNION_ID = "unionid_wx_001";
const ORIGINAL_EMAIL = "13800000000@sms.www.z-h-ai.com";

type ProviderConfig = {
	providerId: string;
	getUserInfo: (tokens: {
		accessToken?: string;
		openid?: string;
		scopes?: string[];
	}) => Promise<Record<string, unknown>>;
	mapProfileToUser: (
		profile: Record<string, unknown>,
	) => Record<string, unknown>;
};

/** genericOAuth({ config }) 把 config 放在插件的 options 上 */
const providerConfigsOf = (plugin: unknown): ProviderConfig[] => {
	const options = (plugin as { options?: { config?: unknown } }).options;
	const config = options?.config ?? (plugin as { config?: unknown }).config;
	expect(Array.isArray(config)).toBe(true);
	return config as ProviderConfig[];
};

describe("findLinkedWeChatUserEmail", () => {
	beforeEach(() => {
		dbMock.account.findFirst.mockReset();
	});

	it("按 accountId 只在两个微信 provider 里找，返回该用户的邮箱", async () => {
		dbMock.account.findFirst.mockResolvedValue({
			user: { email: ORIGINAL_EMAIL },
		});

		await expect(findLinkedWeChatUserEmail(UNION_ID)).resolves.toBe(
			ORIGINAL_EMAIL,
		);
		expect(dbMock.account.findFirst).toHaveBeenCalledWith({
			where: {
				accountId: UNION_ID,
				providerId: { in: [...WECHAT_OAUTH_PROVIDER_IDS] },
			},
			select: { user: { select: { email: true } } },
		});
	});

	it("没有任何账号用过这个微信身份 → null", async () => {
		dbMock.account.findFirst.mockResolvedValue(null);

		await expect(findLinkedWeChatUserEmail(UNION_ID)).resolves.toBeNull();
	});

	it.each([undefined, null, "", "   "])(
		"accountId 为空（%j）→ 不查库",
		async (accountId) => {
			await expect(
				findLinkedWeChatUserEmail(accountId),
			).resolves.toBeNull();
			expect(dbMock.account.findFirst).not.toHaveBeenCalled();
		},
	);

	it("账号在但用户没有邮箱 → null（不给出空串当邮箱）", async () => {
		dbMock.account.findFirst.mockResolvedValue({ user: { email: "" } });

		await expect(findLinkedWeChatUserEmail(UNION_ID)).resolves.toBeNull();
	});

	it("查库出错 → 吞掉并返回 null，登录不中断", async () => {
		dbMock.account.findFirst.mockRejectedValue(new Error("db down"));

		await expect(findLinkedWeChatUserEmail(UNION_ID)).resolves.toBeNull();
	});
});

describe("插件层：getUserInfo → mapProfileToUser", () => {
	const fetchMock = vi.fn();

	const wechatUserinfo = {
		openid: "oW-001",
		unionid: UNION_ID,
		nickname: "张三",
		headimgurl: "https://example.invalid/a.png",
	};

	beforeEach(() => {
		vi.stubGlobal("fetch", fetchMock);
		fetchMock.mockReset();
		fetchMock.mockResolvedValue(
			new Response(JSON.stringify(wechatUserinfo), {
				status: 200,
				headers: { "Content-Type": "application/json" },
			}),
		);
		dbMock.account.findFirst.mockReset();
	});

	afterEach(() => {
		vi.unstubAllGlobals();
	});

	const tokens = {
		accessToken: "at-1",
		scopes: ["snsapi_login", "openid:oW-001", `unionid:${UNION_ID}`],
	};

	it("双 provider 配置：手机端 provider 在电脑端已绑定过 → 用已绑定用户的邮箱", async () => {
		dbMock.account.findFirst.mockResolvedValue({
			user: { email: ORIGINAL_EMAIL },
		});
		const configs = providerConfigsOf(
			createDualWeChatOAuthPlugin({
				website: { appId: "wx-website", appSecret: "website-secret" },
				serviceAccount: {
					appId: "wx-service",
					appSecret: "service-secret",
				},
			}),
		);
		expect(configs.map((config) => config.providerId)).toEqual([
			"wechat-pc",
			"wechat-mobile",
		]);

		const mobile = configs[1];
		const profile = await mobile.getUserInfo(tokens);

		expect(profile.id).toBe(UNION_ID);
		expect(profile.linkedEmail).toBe(ORIGINAL_EMAIL);
		// 微信原始字段原样保留
		expect(profile.nickname).toBe("张三");

		const user = mobile.mapProfileToUser(profile);
		expect(user.email).toBe(ORIGINAL_EMAIL);
		expect(user.id).toBe(UNION_ID);
		expect(user.name).toBe("张三");
	});

	it("没有任何用户绑定过这个微信身份 → 仍是占位邮箱（新建临时账号的既有行为）", async () => {
		dbMock.account.findFirst.mockResolvedValue(null);
		const [pc] = providerConfigsOf(
			createWeChatOAuthPlugin({
				appId: "wx-website",
				appSecret: "website-secret",
			}),
		);

		const profile = await pc.getUserInfo(tokens);

		expect(profile).not.toHaveProperty("linkedEmail");
		expect(pc.mapProfileToUser(profile).email).toMatch(
			/^[0-9a-f]{12}@wechat\.app$/,
		);
	});

	it("反查出错 → 照常拿到微信资料，只是没有 linkedEmail", async () => {
		dbMock.account.findFirst.mockRejectedValue(new Error("db down"));
		const [pc] = providerConfigsOf(
			createWeChatOAuthPlugin({
				appId: "wx-website",
				appSecret: "website-secret",
			}),
		);

		const profile = await pc.getUserInfo(tokens);

		expect(profile.id).toBe(UNION_ID);
		expect(profile).not.toHaveProperty("linkedEmail");
	});
});
