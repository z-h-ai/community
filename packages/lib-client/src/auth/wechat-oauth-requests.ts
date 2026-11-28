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

/** better-auth genericOAuth 的登录端点 */
export const OAUTH_SIGN_IN_PATH = "/sign-in/oauth2";

/** better-auth genericOAuth 的账号绑定端点（需登录态） */
export const WECHAT_OAUTH_LINK_PATH = "/oauth2/link";

/** 登录页：微信登录失败的回站落点 */
export const WECHAT_LOGIN_PATH = "/auth/login";

/**
 * 回站 URL 上「微信 OAuth 失败」的标记（query 名与值）。
 *
 * 为什么是一个固定标记而不是直接读库内错误码：better-auth 出错时会在
 * errorCallbackURL 之后追加一个 `?error=<code>` / `&error=<code>`
 * （generic-oauth routes.mjs redirectOnError），最终 URL 上会有两个 error。
 * 页面按「出现过 error=wechat」判定，与顺序无关、也不依赖库内错误码的取值。
 */
export const WECHAT_OAUTH_ERROR_PARAM = "error";
export const WECHAT_OAUTH_ERROR_VALUE = "wechat";

/** URL 构造器必须有绝对 base；站内相对地址用它做占位，不参与返回值 */
const RELATIVE_URL_BASE = "http://relative.invalid";

/**
 * 给 URL 追加/覆盖 query 参数（值为空的键不写）。
 * 入参以 / 开头时返回 pathname + search + hash（仍是站内相对地址），否则返回
 * 完整 URL。hash 始终保持在 query 之后。
 */
function withQueryParams(
	url: string,
	params: Record<string, string | undefined>,
): string {
	const parsed = new URL(url, RELATIVE_URL_BASE);
	for (const [name, value] of Object.entries(params)) {
		if (value) {
			parsed.searchParams.set(name, value);
		}
	}
	return url.startsWith("/")
		? `${parsed.pathname}${parsed.search}${parsed.hash}`
		: parsed.toString();
}

/**
 * 登录失败的回站地址：/auth/login?error=wechat，并保留 redirectTo。
 *
 * WX-AUTH-01：此前谁都不传 errorCallbackURL，失败落到 better-auth 全局
 * /api/auth/error → 生产 302 到 /?error=<code>，登录页没有任何提示。
 */
export function buildWeChatOAuthErrorURL(redirectTo?: string): string {
	return withQueryParams(WECHAT_LOGIN_PATH, {
		[WECHAT_OAUTH_ERROR_PARAM]: WECHAT_OAUTH_ERROR_VALUE,
		redirectTo,
	});
}

/**
 * 绑定失败的回站地址：调用方原本要回到的 URL + error=wechat。
 * 绑定发起时用户已登录，不能送回登录页，所以回到发起页并带上标记。
 */
export function markWeChatOAuthError(returnURL: string): string {
	return withQueryParams(returnURL, {
		[WECHAT_OAUTH_ERROR_PARAM]: WECHAT_OAUTH_ERROR_VALUE,
	});
}

export interface WeChatOAuthErrorSearchParams {
	getAll(name: string): string[];
}

/** 回站 URL 是否带有「微信 OAuth 失败」标记（用 getAll，兼容两个 error 并存） */
export function hasWeChatOAuthError(
	searchParams: WeChatOAuthErrorSearchParams | null | undefined,
): boolean {
	return Boolean(
		searchParams
			?.getAll(WECHAT_OAUTH_ERROR_PARAM)
			.includes(WECHAT_OAUTH_ERROR_VALUE),
	);
}

export interface WeChatLinkRequestInput {
	providerId: string;
	callbackURL?: string;
	errorCallbackURL?: string;
}

export interface OAuthSignInRequestInput {
	providerId: string;
	callbackURL?: string;
	/** 登录后要回到的站内路径；失败回登录页时用它保留去向 */
	redirectTo?: string;
	errorCallbackURL?: string;
	newUserCallbackURL?: string;
	disableRedirect?: boolean;
}

export interface WeChatOAuthRequest {
	path: string;
	method: "POST";
	body: Record<string, string | boolean>;
}

/**
 * 只放行微信 provider。绑定函数是「微信专用」入口，非微信 id 在这里直接
 * 拒绝，避免被当作通用 OAuth 跳板。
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
 * 账号绑定请求：POST /oauth2/link + { providerId, callbackURL, errorCallbackURL }。
 *
 * 修复前走 /link-social：授权 URL 没有 appid、scope 为空，微信拒绝
 * （AppID 参数错误）。本端点会把 authorizationUrlParams 作为 additionalParams
 * 拼进授权 URL。
 *
 * errorCallbackURL 缺省为「回站 URL + error=wechat」：失败时用户回到发起页
 * 并带上标记，而不是被丢到 /?error=<code>。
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
			errorCallbackURL:
				input.errorCallbackURL ?? markWeChatOAuthError(callbackURL),
		},
	};
}

/**
 * OAuth 登录请求：POST /sign-in/oauth2。
 *
 * errorCallbackURL 只对微信 provider 注入默认值（/auth/login?error=wechat 并
 * 保留 redirectTo）；其它 provider 保持现状，不受影响。显式传入时一律优先。
 */
export function buildOAuthSignInRequest(
	input: OAuthSignInRequestInput,
): WeChatOAuthRequest {
	const isWeChat = isWeChatOAuthProviderId(input.providerId);
	const errorCallbackURL =
		input.errorCallbackURL ??
		(isWeChat ? buildWeChatOAuthErrorURL(input.redirectTo) : undefined);
	return {
		path: OAUTH_SIGN_IN_PATH,
		method: "POST",
		body: {
			providerId: input.providerId,
			...(input.callbackURL ? { callbackURL: input.callbackURL } : {}),
			...(errorCallbackURL ? { errorCallbackURL } : {}),
			...(input.newUserCallbackURL
				? { newUserCallbackURL: input.newUserCallbackURL }
				: {}),
			...(input.disableRedirect !== undefined
				? { disableRedirect: input.disableRedirect }
				: {}),
		},
	};
}
