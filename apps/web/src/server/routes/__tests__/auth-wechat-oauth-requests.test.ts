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
	WECHAT_OAUTH_ERROR_PARAM,
	WECHAT_OAUTH_ERROR_VALUE,
	WECHAT_OAUTH_PROVIDER_IDS,
	buildOAuthSignInRequest,
	buildWeChatLinkRequest,
	buildWeChatOAuthErrorURL,
	hasWeChatOAuthError,
	isWeChatOAuthProviderId,
	markWeChatOAuthError,
} from "@community/lib-client/auth/wechat-oauth-requests";

const CALLBACK_URL = "https://app.test/settings/security";
const ORIGIN = "https://app.test";

/** 把站内相对 URL 解析成 query 对象，便于断言而不依赖编码细节 */
const queryOf = (url: string) =>
	Object.fromEntries(new URL(url, ORIGIN).searchParams);

/**
 * 复刻 better-auth 的失败重定向（generic-oauth routes.mjs redirectOnError）：
 * 在 errorCallbackURL 之后追加 ?error=<code> 或 &error=<code>。
 */
const appendLibraryErrorCode = (errorCallbackURL: string, code: string) =>
	errorCallbackURL.includes("?")
		? `${errorCallbackURL}&error=${code}`
		: `${errorCallbackURL}?error=${code}`;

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

describe("buildWeChatOAuthErrorURL（WX-AUTH-01 · 登录失败回登录页）", () => {
	it("落点 /auth/login，带 error=wechat，并保留 redirectTo", () => {
		const url = buildWeChatOAuthErrorURL("/events/evt-1?from=wx");

		expect(new URL(url, ORIGIN).pathname).toBe("/auth/login");
		expect(queryOf(url)).toEqual({
			error: "wechat",
			redirectTo: "/events/evt-1?from=wx",
		});
	});

	it("redirectTo 原样编码进 query（可被登录页逐字读回）", () => {
		expect(buildWeChatOAuthErrorURL("/events/evt-1")).toBe(
			"/auth/login?error=wechat&redirectTo=%2Fevents%2Fevt-1",
		);
	});

	it("未给 redirectTo 时只有失败标记", () => {
		expect(buildWeChatOAuthErrorURL()).toBe("/auth/login?error=wechat");
		expect(buildWeChatOAuthErrorURL("")).toBe("/auth/login?error=wechat");
	});
});

describe("markWeChatOAuthError（WX-AUTH-01 · 绑定失败回到发起页）", () => {
	it("给回站 URL 追加 error=wechat", () => {
		expect(markWeChatOAuthError(CALLBACK_URL)).toBe(
			`${CALLBACK_URL}?error=wechat`,
		);
	});

	it("回站 URL 已有 query 时用 & 追加，原参数保留", () => {
		const marked = markWeChatOAuthError(
			"https://app.test/events/evt-1?from=wx#register",
		);

		// query 必须位于 fragment 之前：标记是 query 参数，不能落进 hash
		expect(marked).toBe(
			"https://app.test/events/evt-1?from=wx&error=wechat#register",
		);
		expect(new URL(marked).hash).toBe("#register");
		expect(queryOf(marked)).toEqual({ from: "wx", error: "wechat" });
	});

	it("标记常量固定：query 名 error、值 wechat", () => {
		expect(WECHAT_OAUTH_ERROR_PARAM).toBe("error");
		expect(WECHAT_OAUTH_ERROR_VALUE).toBe("wechat");
	});
});

describe("hasWeChatOAuthError（WX-AUTH-01 · 回站判定）", () => {
	it("better-auth 在 errorCallbackURL 后再追加一个 error=<code> 时仍判定为失败（两个 error 并存）", () => {
		const finalURL = appendLibraryErrorCode(
			buildWeChatOAuthErrorURL("/events/evt-1"),
			"oauth_code_verification_failed",
		);

		expect(finalURL).toBe(
			"/auth/login?error=wechat&redirectTo=%2Fevents%2Fevt-1&error=oauth_code_verification_failed",
		);
		expect(
			hasWeChatOAuthError(new URL(finalURL, ORIGIN).searchParams),
		).toBe(true);
	});

	it("与参数顺序无关（库内错误码在前也成立）", () => {
		expect(
			hasWeChatOAuthError(
				new URLSearchParams(
					"error=account_already_linked_to_different_user&error=wechat",
				),
			),
		).toBe(true);
	});

	it.each([
		[""],
		["error=access_denied"],
		["error=state_mismatch"],
		["error=oauth_code_verification_failed"],
		["redirect=/auth/login"],
		["wechat_error=1"],
	])("不含微信失败标记的 query %j → false", (query) => {
		expect(hasWeChatOAuthError(new URLSearchParams(query))).toBe(false);
	});
});

describe("buildOAuthSignInRequest（WX-AUTH-01 · POST /sign-in/oauth2 的 errorCallbackURL）", () => {
	it("微信 provider：默认带 /auth/login?error=wechat 并保留 redirectTo", () => {
		const request = buildOAuthSignInRequest({
			providerId: "wechat-pc",
			callbackURL: "https://app.test/events/evt-1",
			redirectTo: "/events/evt-1",
		});

		expect(request.path).toBe("/sign-in/oauth2");
		expect(request.method).toBe("POST");
		expect(request.body).toStrictEqual({
			providerId: "wechat-pc",
			callbackURL: "https://app.test/events/evt-1",
			errorCallbackURL:
				"/auth/login?error=wechat&redirectTo=%2Fevents%2Fevt-1",
		});
	});

	it("显式传入的 errorCallbackURL 优先于默认值", () => {
		const request = buildOAuthSignInRequest({
			providerId: "wechat-mobile",
			callbackURL: "https://app.test/",
			redirectTo: "/events/evt-1",
			errorCallbackURL: "https://app.test/custom-error",
		});

		expect(request.body.errorCallbackURL).toBe(
			"https://app.test/custom-error",
		);
	});

	it("disableRedirect 透传；未给则不出现在 body", () => {
		expect(
			buildOAuthSignInRequest({
				providerId: "wechat-pc",
				callbackURL: "https://app.test/",
				disableRedirect: true,
			}).body.disableRedirect,
		).toBe(true);
		expect(
			buildOAuthSignInRequest({
				providerId: "wechat-pc",
				callbackURL: "https://app.test/",
			}).body,
		).not.toHaveProperty("disableRedirect");
	});

	it("非微信 provider：不注入 errorCallbackURL（其它 provider 保持现状）", () => {
		const request = buildOAuthSignInRequest({
			providerId: "github",
			callbackURL: "https://app.test/events/evt-1",
			redirectTo: "/events/evt-1",
		});

		expect(request.body).toStrictEqual({
			providerId: "github",
			callbackURL: "https://app.test/events/evt-1",
		});
	});
});

describe("buildWeChatLinkRequest（WX-AUTH-01 · POST /oauth2/link）", () => {
	it("endpoint = /oauth2/link，method = POST，providerId 为微信", () => {
		const request = buildWeChatLinkRequest({
			providerId: "wechat-pc",
			callbackURL: CALLBACK_URL,
		});

		expect(request.path).toBe("/oauth2/link");
		expect(request.method).toBe("POST");
		expect(request.body.providerId).toBe("wechat-pc");
		expect(request.body.callbackURL).toBe(CALLBACK_URL);
	});

	it("默认 errorCallbackURL = 回站 URL + error=wechat（失败时回到发起页并带标记）", () => {
		expect(
			buildWeChatLinkRequest({
				providerId: "wechat-pc",
				callbackURL: CALLBACK_URL,
			}).body.errorCallbackURL,
		).toBe(`${CALLBACK_URL}?error=wechat`);
	});

	it("显式传入的 errorCallbackURL 优先", () => {
		expect(
			buildWeChatLinkRequest({
				providerId: "wechat-mobile",
				callbackURL: CALLBACK_URL,
				errorCallbackURL: "https://app.test/settings/security?custom=1",
			}).body.errorCallbackURL,
		).toBe("https://app.test/settings/security?custom=1");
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
