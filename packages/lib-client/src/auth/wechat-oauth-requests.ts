/**
 * 微信 OAuth 请求构造器（纯函数，WX-AUTH-01）。
 *
 * 客户端插件 ./plugins/wechat-oauth-client.ts 的全部出参都由这里生成，插件
 * 只负责把结果交给 $fetch。抽成纯函数是为了让 endpoint / body 可以脱离浏览器
 * 与 better-auth 客户端直接断言。
 *
 * 字段口径对照 better-auth 1.4.18 源码（dist/plugins/generic-oauth/routes.mjs）：
 *  - OAuth2LinkAccountBodySchema = { providerId, callbackURL, scopes?, errorCallbackURL? }
 *  - signInWithOAuth2BodySchema   = { providerId, callbackURL?, errorCallbackURL?,
 *                                     newUserCallbackURL?, disableRedirect?, ... }
 * 两个端点都以 `providerId` 识别 provider——注意核心端点 /link-social 用的是
 * `provider`，且不会把 authorizationUrlParams 拼进授权 URL。
 */

/** 微信 OAuth 的两个 provider，与服务端 wechat-oauth-plugin.ts 保持一致 */
export const WECHAT_OAUTH_PROVIDER_IDS = [
	"wechat-pc",
	"wechat-mobile",
] as const;

export type WeChatOAuthProviderId = (typeof WECHAT_OAUTH_PROVIDER_IDS)[number];

const WECHAT_OAUTH_PROVIDER_ID_SET: ReadonlySet<string> = new Set(
	WECHAT_OAUTH_PROVIDER_IDS,
);

export function isWeChatOAuthProviderId(
	value: unknown,
): value is WeChatOAuthProviderId {
	return typeof value === "string" && WECHAT_OAUTH_PROVIDER_ID_SET.has(value);
}

/** better-auth genericOAuth 的账号绑定端点（需登录态） */
export const WECHAT_OAUTH_LINK_PATH = "/oauth2/link";

export interface WeChatLinkRequestInput {
	providerId: string;
	callbackURL?: string;
	errorCallbackURL?: string;
}

export interface WeChatOAuthRequest {
	path: string;
	method: "POST";
	body: Record<string, string | boolean>;
}

/**
 * 只放行微信 provider。绑定/登录函数是「微信专用」入口，非微信 id 在这里
 * 直接拒绝，避免被当作通用 OAuth 跳板。
 */
const resolveWeChatProviderId = (providerId: string): WeChatOAuthProviderId => {
	if (!isWeChatOAuthProviderId(providerId)) {
		throw new Error(
			`[wechat-oauth] unsupported providerId ${JSON.stringify(providerId)}; expected one of ${WECHAT_OAUTH_PROVIDER_IDS.join(", ")}`,
		);
	}
	return providerId;
};

/** /oauth2/link 的 callbackURL 在端点 schema 里是必填 z.string() */
const requireCallbackURL = (callbackURL: string | undefined): string => {
	if (typeof callbackURL !== "string" || callbackURL.trim() === "") {
		throw new Error("[wechat-oauth] callbackURL is required");
	}
	return callbackURL;
};

/**
 * 账号绑定请求：POST /oauth2/link + { providerId, callbackURL, errorCallbackURL? }。
 *
 * 修复前走 /link-social：授权 URL 没有 appid、scope 为空，微信拒绝
 * （AppID 参数错误）。本端点会把 authorizationUrlParams 作为 additionalParams
 * 拼进授权 URL。
 */
export function buildWeChatLinkRequest(
	input: WeChatLinkRequestInput,
): WeChatOAuthRequest {
	const providerId = resolveWeChatProviderId(input.providerId);
	const callbackURL = requireCallbackURL(input.callbackURL);
	return {
		path: WECHAT_OAUTH_LINK_PATH,
		method: "POST",
		body: {
			providerId,
			callbackURL,
			...(input.errorCallbackURL
				? { errorCallbackURL: input.errorCallbackURL }
				: {}),
		},
	};
}
