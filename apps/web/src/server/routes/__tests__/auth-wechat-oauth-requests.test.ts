import { describe, expect, it } from "vitest";

/**
 * WX-AUTH-01：微信 OAuth 请求构造器（纯函数）。
 *
 * 客户端插件 packages/lib-client/src/auth/plugins/wechat-oauth-client.ts 的
 * 全部出参都由这里的纯函数生成，插件只负责把它们交给 $fetch。这样
 * endpoint / body 可以脱离浏览器与 better-auth 客户端直接断言。
 *
 * 字段口径对照 better-auth 1.4.18 源码（dist/plugins/generic-oauth/routes.mjs）：
 *  - OAuth2LinkAccountBodySchema = { providerId, callbackURL, scopes?, errorCallbackURL? }
 *  - signInWithOAuth2BodySchema   = { providerId, callbackURL?, errorCallbackURL?,
 *                                     newUserCallbackURL?, disableRedirect?, ... }
 */
import {
	WECHAT_OAUTH_PROVIDER_IDS,
	buildWeChatLinkRequest,
	isWeChatOAuthProviderId,
} from "@community/lib-client/auth/wechat-oauth-requests";

const CALLBACK_URL = "https://app.test/settings/security";

describe("isWeChatOAuthProviderId（WX-AUTH-01）", () => {
	it("只认 wechat-pc / wechat-mobile 两个 provider", () => {
		expect([...WECHAT_OAUTH_PROVIDER_IDS]).toEqual([
			"wechat-pc",
			"wechat-mobile",
		]);
		expect(isWeChatOAuthProviderId("wechat-pc")).toBe(true);
		expect(isWeChatOAuthProviderId("wechat-mobile")).toBe(true);
	});

	it.each([
		"github",
		"wechat",
		"WECHAT-PC",
		"wechat-mini",
		"wechat-",
		"",
		undefined,
		null,
		123,
	])("非微信 providerId %j → false", (providerId) => {
		expect(isWeChatOAuthProviderId(providerId)).toBe(false);
	});
});

describe("buildWeChatLinkRequest（WX-AUTH-01 · POST /oauth2/link）", () => {
	it("endpoint = /oauth2/link，method = POST，body 仅含 providerId + callbackURL", () => {
		expect(
			buildWeChatLinkRequest({
				providerId: "wechat-pc",
				callbackURL: CALLBACK_URL,
			}),
		).toStrictEqual({
			path: "/oauth2/link",
			method: "POST",
			body: {
				providerId: "wechat-pc",
				callbackURL: CALLBACK_URL,
			},
		});
	});

	it("透传调用方给的 errorCallbackURL", () => {
		const request = buildWeChatLinkRequest({
			providerId: "wechat-mobile",
			callbackURL: CALLBACK_URL,
			errorCallbackURL: "https://app.test/settings/security?error=wechat",
		});

		expect(request.body).toStrictEqual({
			providerId: "wechat-mobile",
			callbackURL: CALLBACK_URL,
			errorCallbackURL: "https://app.test/settings/security?error=wechat",
		});
	});

	it("callbackURL 必填：缺失/空串/空白 → 抛错（端点 schema 为必填 z.string()）", () => {
		for (const callbackURL of [undefined, "", "   "]) {
			expect(() =>
				buildWeChatLinkRequest({
					providerId: "wechat-pc",
					callbackURL,
				}),
			).toThrow(/callbackURL/);
		}
	});

	it.each(["github", "wechat", "WECHAT-PC", ""])(
		"非微信 providerId %j → 抛错，不产出请求",
		(providerId) => {
			expect(() =>
				buildWeChatLinkRequest({
					providerId,
					callbackURL: CALLBACK_URL,
				}),
			).toThrow(/providerId|provider/);
		},
	);
});
