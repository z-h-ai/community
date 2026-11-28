import { wechatOAuthClient } from "@community/lib-client/auth/plugins/wechat-oauth-client";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：微信账号绑定必须走 genericOAuth 自己的 POST /oauth2/link。
 *
 * 修复前 linkWeChatPC / linkWeChatMobile 调的是核心端点 /link-social。该端点
 * 虽能按 provider 找到 genericOAuth 注册进 socialProviders 的条目，但它走的
 * createAuthorizationURL 只带 `scopes: c.scopes || []`、从不带
 * authorizationUrlParams——于是授权 URL 里没有 appid、scope 为空，微信直接
 * 拒绝（AppID 参数错误）。/oauth2/link 才会把 authorizationUrlParams 作为
 * additionalParams 拼进授权 URL。
 *
 * 驱动方式：把插件 getActions 接到一个记录调用的假 $fetch 上，断言真实插件
 * 方法发出的 endpoint / method / body——而不是只测一个旁路的纯函数。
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

describe("微信绑定请求（WX-AUTH-01 · POST /oauth2/link）", () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it("linkWeChatPC → POST /oauth2/link，body.providerId = wechat-pc", async () => {
		const { calls, actions } = createClient();

		await actions.linkWeChatPC({ callbackURL: CALLBACK_URL });

		expect(calls).toHaveLength(1);
		expect(calls[0].path).toBe("/oauth2/link");
		expect(calls[0].init.method).toBe("POST");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-pc",
			callbackURL: CALLBACK_URL,
		});
	});

	it("linkWeChatMobile → 同一端点，body.providerId = wechat-mobile", async () => {
		const { calls, actions } = createClient();

		await actions.linkWeChatMobile({ callbackURL: CALLBACK_URL });

		expect(calls[0].path).toBe("/oauth2/link");
		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-mobile",
			callbackURL: CALLBACK_URL,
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
		vi.stubGlobal("window", {
			location: {
				origin: "https://app.test",
				pathname: "/settings/security",
				href: "https://app.test/settings/security?tab=1",
			},
		});
		const { calls, actions } = createClient();

		await actions.linkWeChatMobile();

		expect(calls[0].init.body).toStrictEqual({
			providerId: "wechat-mobile",
			callbackURL: "https://app.test/settings/security",
		});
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
