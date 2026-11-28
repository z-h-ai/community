/**
 * 微信登录总开关 · 服务端（WX-AUTH-01）。
 *
 * 同一个开关的客户端解析在
 * apps/web/src/modules/account/auth/constants/oauth-providers.tsx
 * （parseWeChatLoginEnabled）。`apps/web` 依赖 `@community/lib-server`，服务端
 * 模块不能反向 import 应用代码，所以两端各留一份纯函数，口径必须逐字一致：
 * 仅当取值 trim + 小写后严格等于 "true" 才启用，未设置或其它任意值一律关闭。
 * 一致性由 apps/web/src/server/routes/__tests__/auth-wechat-login-flag.test.ts
 * 用同一张输入表做契约锁定。
 *
 * 为什么服务端也要看这个开关：此前 auth.ts 只要 WECHAT_WEBSITE_APP_ID +
 * WECHAT_WEBSITE_APP_SECRET 齐就注册微信 OAuth 插件，而生产四个 WECHAT_* 都配了。
 * 开关只藏 UI 时，POST /api/auth/sign-in/oauth2 与回调、绑定路由一直活着，直接
 * 调接口即可绕过 UI，走进「手机号用户扫码 → 另建一个微信用户」的路径，而防
 * 重复账号的合并方案并不存在。开关关闭时整个插件不注册，这些路由返回 404。
 *
 * 变量在两处生效、时机不同：
 *  - 客户端包：NEXT_PUBLIC_* 在构建期内联，必须构建时就设置；
 *  - 服务端：auth.ts 在模块加载时读 process.env。Next 同样会把构建期已有的
 *    NEXT_PUBLIC_* 内联进服务端包，所以「只在运行期设置、构建期没有」会让
 *    服务端读到 true 而客户端仍是关闭——必须避免：两处设成同一个值，且绝不
 *    只在运行期打开。
 */

/**
 * 与客户端 parseWeChatLoginEnabled 逐字一致。
 * 非字符串（null / 数字等）一律按「未设置」处理。
 */
export const parseWeChatLoginEnabled = (raw: string | undefined): boolean =>
	typeof raw === "string" && raw.trim().toLowerCase() === "true";

/**
 * 「环境变量」形态的对象：任意键 + 下列具名键。
 * 必须带索引签名才能直接接 process.env（其键都经由索引签名声明）；只有可选
 * 具名键的接口是弱类型，TS 会拒绝把 process.env 作为默认实参传入。
 */
export interface WeChatOAuthPluginEnv {
	[key: string]: string | undefined;
	/** 微信登录总开关 */
	NEXT_PUBLIC_WECHAT_LOGIN_ENABLED?: string;
	/** 微信网站应用（PC 扫码） */
	WECHAT_WEBSITE_APP_ID?: string;
	WECHAT_WEBSITE_APP_SECRET?: string;
}

/**
 * auth.ts 是否注册 wechatOAuth()：网站应用凭据齐 AND 开关开启。
 *
 * 凭据口径保持 auth.ts 原样——只看 WECHAT_WEBSITE_APP_ID + WECHAT_WEBSITE_APP_SECRET。
 * 服务号那一对由 wechatOAuth() 内部决定「双 provider / 仅网站应用回退」，不在这里改。
 * 入参缺省读 process.env，即 auth.ts 模块加载时的实际环境。
 */
export function shouldRegisterWeChatOAuth(
	env: WeChatOAuthPluginEnv = process.env,
): boolean {
	return (
		Boolean(env.WECHAT_WEBSITE_APP_ID && env.WECHAT_WEBSITE_APP_SECRET) &&
		parseWeChatLoginEnabled(env.NEXT_PUBLIC_WECHAT_LOGIN_ENABLED)
	);
}
