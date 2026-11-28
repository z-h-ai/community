import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：微信登录总开关 · 服务端解析，以及与客户端解析的口径一致性。
 *
 * 客户端开关在 apps/web/src/modules/account/auth/constants/oauth-providers.tsx
 * （parseWeChatLoginEnabled），此前只负责藏 UI；服务端只要 WECHAT_*
 * 凭据齐就注册微信 OAuth 插件，/sign-in/oauth2、/oauth2/callback、/oauth2/link
 * 在生产一直是活的。现在服务端注册也要看同一个开关。
 *
 * `@community/lib-server` 不能反向 import `apps/web`，所以两端各留一份纯函数；
 * 口径必须逐字一致（trim + 小写后严格等于 "true" 才启用，其余一律关闭），
 * 否则会出现「按钮显示、接口 404」或更糟的反向情形。这里用一张输入表做契约：
 * 两端对每个输入的结论必须相同，且等于预期值（防止两边一起写错）。
 */
const loadServerModule = async () =>
	await import("@community/lib-server/auth/lib/wechat-login-flag");

/** 两端必须一致的输入表（WX-AUTH-01） */
const CONTRACT_TABLE: Array<[string, string | undefined, boolean]> = [
	["unset", undefined, false],
	['""', "", false],
	['"false"', "false", false],
	['"true"', "true", true],
	['"TRUE"', "TRUE", true],
	['" true "', " true ", true],
	['"yes"', "yes", false],
	['"1"', "1", false],
];

const CREDENTIALS = {
	WECHAT_WEBSITE_APP_ID: "wx-website-appid",
	WECHAT_WEBSITE_APP_SECRET: "wx-website-secret",
} as const;

describe("服务端 parseWeChatLoginEnabled（WX-AUTH-01）", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it.each(CONTRACT_TABLE)("输入 %s → %j", async (_label, raw, expected) => {
		const { parseWeChatLoginEnabled } = await loadServerModule();

		expect(parseWeChatLoginEnabled(raw)).toBe(expected);
	});

	it("签名与客户端一致：只接受 string | undefined", async () => {
		const { parseWeChatLoginEnabled } = await loadServerModule();

		// 非字符串一律按「未设置」处理，不抛错
		expect((parseWeChatLoginEnabled as (v: unknown) => boolean)(null)).toBe(
			false,
		);
		expect((parseWeChatLoginEnabled as (v: unknown) => boolean)(123)).toBe(
			false,
		);
	});
});

describe("契约：服务端与客户端解析器对同一输入结论一致（WX-AUTH-01）", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it.each(CONTRACT_TABLE)(
		"输入 %s：两端均为 %j",
		async (_label, raw, expected) => {
			const { parseWeChatLoginEnabled: parseServer } =
				await loadServerModule();
			const { parseWeChatLoginEnabled: parseClient } = await import(
				"@/modules/account/auth/constants/oauth-providers"
			);

			expect(parseServer(raw)).toBe(expected);
			expect(parseClient(raw)).toBe(expected);
			expect(parseServer(raw)).toBe(parseClient(raw));
		},
	);

	it("客户端常量与服务端函数读的是同一个环境变量名", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		vi.resetModules();
		const { parseWeChatLoginEnabled: parseServer } =
			await loadServerModule();
		const clientConstants = await import(
			"@/modules/account/auth/constants/oauth-providers"
		);

		expect(clientConstants.WECHAT_LOGIN_ENABLED).toBe(true);
		expect(parseServer(process.env.NEXT_PUBLIC_WECHAT_LOGIN_ENABLED)).toBe(
			true,
		);
	});
});

/**
 * 四种「凭据 × 开关」组合决定 wechatOAuth() 是否注册。
 * 凭据口径沿用 auth.ts 既有写法：只看网站应用一对；服务号那一对由
 * wechatOAuth() 内部决定「双 provider / 仅网站应用回退」，这里不改。
 */
describe("shouldRegisterWeChatOAuth（WX-AUTH-01 · 是否注册微信 OAuth 插件）", () => {
	const DECISION_TABLE: Array<{
		label: string;
		env: Record<string, string | undefined>;
		expected: boolean;
	}> = [
		{
			label: "凭据齐 + 开关开 → 注册",
			env: { ...CREDENTIALS, NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: "true" },
			expected: true,
		},
		{
			label: "凭据齐 + 开关关（生产现状）→ 不注册",
			env: {
				...CREDENTIALS,
				NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: undefined,
			},
			expected: false,
		},
		{
			label: "无凭据 + 开关开 → 不注册（不能凭空变出 provider）",
			env: { NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: "true" },
			expected: false,
		},
		{
			label: "无凭据 + 开关关 → 不注册",
			env: {},
			expected: false,
		},
	];

	it.each(DECISION_TABLE)("$label", async ({ env, expected }) => {
		const { shouldRegisterWeChatOAuth } = await loadServerModule();

		expect(shouldRegisterWeChatOAuth(env)).toBe(expected);
	});

	it("开关取值口径与解析器一致：TRUE 算开，yes / false / 空串算关", async () => {
		const { shouldRegisterWeChatOAuth } = await loadServerModule();

		for (const [flag, expected] of [
			["TRUE", true],
			[" true ", true],
			["yes", false],
			["false", false],
			["", false],
		] as const) {
			expect(
				shouldRegisterWeChatOAuth({
					...CREDENTIALS,
					NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: flag,
				}),
			).toBe(expected);
		}
	});

	it("凭据必须成对：缺 secret、或只有服务号那一对 → 不注册", async () => {
		const { shouldRegisterWeChatOAuth } = await loadServerModule();

		expect(
			shouldRegisterWeChatOAuth({
				WECHAT_WEBSITE_APP_ID: "wx-id",
				NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: "true",
			}),
		).toBe(false);
		expect(
			shouldRegisterWeChatOAuth({
				WECHAT_SERVICE_ACCOUNT_APP_ID: "wx-svc-id",
				WECHAT_SERVICE_ACCOUNT_APP_SECRET: "wx-svc-secret",
				NEXT_PUBLIC_WECHAT_LOGIN_ENABLED: "true",
			}),
		).toBe(false);
	});

	it("未传入 env 时读取 process.env（auth.ts 的调用方式）", async () => {
		const { shouldRegisterWeChatOAuth } = await loadServerModule();

		vi.stubEnv("WECHAT_WEBSITE_APP_ID", "wx-website-appid");
		vi.stubEnv("WECHAT_WEBSITE_APP_SECRET", "wx-website-secret");

		expect(shouldRegisterWeChatOAuth()).toBe(false);

		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");

		expect(shouldRegisterWeChatOAuth()).toBe(true);
	});
});
