import { wechatOAuthClient } from "@community/lib-client/auth/plugins/wechat-oauth-client";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：微信 OAuth 客户端插件的出参。
 *
 * 把插件 getActions 接到一个记录调用的假 $fetch 上，断言真实插件方法发出的
 * endpoint / method / body——而不是只测一个旁路的纯函数。
 *
 * 绑定：linkWeChatPC / linkWeChatMobile 原调核心端点 /link-social。该端点虽能
 * 按 provider 找到 genericOAuth 注册进 socialProviders 的条目，但它走的
 * createAuthorizationURL 只带 `scopes: c.scopes || []`、从不带
 * authorizationUrlParams——授权 URL 里没有 appid、scope 为空，微信直接拒绝
 * （AppID 参数错误）。/oauth2/link 才会把 authorizationUrlParams 作为
 * additionalParams 拼进授权 URL。
 *
 * 失败回站：此前谁都不传 errorCallbackURL，失败一律落到 better-auth 全局
 * /api/auth/error → 生产 302 到 /?error=<code>，页面没有任何提示。
 */
interface RecordedCall {
	path: string;
	init: { method?: string; body?: Record<string, unknown> };
}

const createClient = (response: unknown = { data: null, error: null }) => {
	const calls: RecordedCall[] = [];
	const $fetch = vi.fn(async (path: string, init: RecordedCall["init"]) => {
		calls.push({ path, init });
		return response;
	});
	const actions = wechatOAuthClient().getActions(
		$fetch as never,
		{} as never,
		{} as never,
	) as Record<string, (...args: any[]) => any>;
	return { calls, actions };
};

const CALLBACK_URL = "https://app.test/settings/security";
const SIGN_IN_CALLBACK_URL = "https://app.test/events/evt-1";
const REDIRECT_TO = "/events/evt-1";
const ERROR_CALLBACK_URL =
	"/auth/login?error=wechat&redirectTo=%2Fevents%2Fevt-1";
const NEW_USER_CALLBACK_URL = "/auth/bind-phone?redirectTo=%2Fevents%2Fevt-1";

const stubBrowser = (location: Record<string, string>) =>
	vi.stubGlobal("window", {
		location,
		// signInWithWeChat 经 getWeChatProviderId() 读 UA 自动选 provider；缺省给空 UA
		navigator: { userAgent: location.userAgent ?? "" },
	});

describe("微信绑定请求（WX-AUTH-01 · POST /oauth2/link）", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("linkWeChatPC → POST /oauth2/link，providerId = wechat-pc，带回站 URL 与失败回站 URL", async () => {
		const { calls, actions } = createClient();

		await actions.linkWeChatPC({ callbackURL: CALLBACK_URL });

		expect(calls).toHaveLength(1);
		expect(calls[0].path).toBe("/oauth2/link");
		expect(calls[0].init.method).toBe("POST");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-pc",
			callbackURL: CALLBACK_URL,
			errorCallbackURL: `${CALLBACK_URL}?error=wechat`,
		});
	});

	it("linkWeChatMobile → 同一端点，providerId = wechat-mobile", async () => {
		const { calls, actions } = createClient();

		await actions.linkWeChatMobile({ callbackURL: CALLBACK_URL });

		expect(calls[0].path).toBe("/oauth2/link");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-mobile",
			callbackURL: CALLBACK_URL,
			errorCallbackURL: `${CALLBACK_URL}?error=wechat`,
		});
	});

	it("不再出现旧端点的 provider / disableRedirect 字段", async () => {
		const { calls, actions } = createClient();

		await actions.linkWeChatPC({ callbackURL: CALLBACK_URL });

		expect(calls[0].path).not.toBe("/link-social");
		expect(calls[0].init.body).not.toHaveProperty("provider");
		expect(calls[0].init.body).not.toHaveProperty("disableRedirect");
	});

	it("默认 callbackURL = origin + pathname（沿用调用方回跳语义，不含 query）", async () => {
		stubBrowser({
			origin: "https://app.test",
			pathname: "/settings/security",
			href: "https://app.test/settings/security?tab=1",
		});
		const { calls, actions } = createClient();

		await actions.linkWeChatMobile();

		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-mobile",
			callbackURL: "https://app.test/settings/security",
			errorCallbackURL: "https://app.test/settings/security?error=wechat",
		});
	});

	it("显式传入的 errorCallbackURL 优先于默认标记", async () => {
		const { calls, actions } = createClient();

		await actions.linkWeChatPC({
			callbackURL: CALLBACK_URL,
			errorCallbackURL: "https://app.test/custom",
		});

		expect(calls[0].init.body.errorCallbackURL).toBe(
			"https://app.test/custom",
		);
	});

	it("原样返回 $fetch 的结果（页面导航由 better-auth 客户端 redirect 插件完成）", async () => {
		const response = {
			data: {
				url: "https://open.weixin.qq.com/connect/qrconnect?x=1",
				redirect: true,
			},
			error: null,
		};
		const { actions } = createClient(response);

		await expect(
			actions.linkWeChatPC({ callbackURL: CALLBACK_URL }),
		).resolves.toBe(response);
	});

	it("非微信 providerId 一律拒绝且不发请求", async () => {
		const { calls, actions } = createClient();

		for (const providerId of [
			"github",
			"wechat",
			"WECHAT-PC",
			"wechat-",
			"",
			undefined,
		]) {
			await expect(
				actions.linkWeChat(providerId, { callbackURL: CALLBACK_URL }),
			).rejects.toThrow();
		}
		expect(calls).toHaveLength(0);
	});
});

describe("微信登录请求（WX-AUTH-01 · POST /sign-in/oauth2）", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("signInWithWeChatPC：providerId、callbackURL 原样，errorCallbackURL 回登录页并保留 redirectTo", async () => {
		const { calls, actions } = createClient();

		await actions.signInWithWeChatPC({
			callbackURL: SIGN_IN_CALLBACK_URL,
			redirectTo: REDIRECT_TO,
		});

		expect(calls).toHaveLength(1);
		expect(calls[0].path).toBe("/sign-in/oauth2");
		expect(calls[0].init.method).toBe("POST");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-pc",
			callbackURL: SIGN_IN_CALLBACK_URL,
			errorCallbackURL: ERROR_CALLBACK_URL,
			newUserCallbackURL: NEW_USER_CALLBACK_URL,
		});
	});

	it("signInWithWeChatMobile：providerId = wechat-mobile", async () => {
		const { calls, actions } = createClient();

		await actions.signInWithWeChatMobile({
			callbackURL: SIGN_IN_CALLBACK_URL,
			redirectTo: REDIRECT_TO,
		});

		expect(calls[0].path).toBe("/sign-in/oauth2");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-mobile",
			callbackURL: SIGN_IN_CALLBACK_URL,
			errorCallbackURL: ERROR_CALLBACK_URL,
			newUserCallbackURL: NEW_USER_CALLBACK_URL,
		});
	});

	it("未给 callbackURL 时缺省为 origin + /（沿用历史默认值），仍带失败回站", async () => {
		stubBrowser({ origin: "https://app.test" });
		const { calls, actions } = createClient();

		await actions.signInWithWeChatPC({ redirectTo: REDIRECT_TO });

		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-pc",
			callbackURL: "https://app.test/",
			errorCallbackURL: ERROR_CALLBACK_URL,
			newUserCallbackURL: NEW_USER_CALLBACK_URL,
		});
	});

	it("signInWithWeChat：按环境自动选 provider，同样带失败回站", async () => {
		// 无 User-Agent 的环境推荐 wechat-pc
		stubBrowser({ origin: "https://app.test", userAgent: "" });
		const { calls, actions } = createClient();

		await actions.signInWithWeChat({
			callbackURL: SIGN_IN_CALLBACK_URL,
			redirectTo: REDIRECT_TO,
		});

		expect(calls[0].path).toBe("/sign-in/oauth2");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-pc",
			callbackURL: SIGN_IN_CALLBACK_URL,
			errorCallbackURL: ERROR_CALLBACK_URL,
			newUserCallbackURL: NEW_USER_CALLBACK_URL,
		});
	});
});
