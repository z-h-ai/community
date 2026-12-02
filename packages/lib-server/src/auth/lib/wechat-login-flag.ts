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
 *  - 服务端：auth.ts 在模块加载时读 process.env（动态属性读取不内联，按运行期值
 *    生效），所以「只在运行期设 NEXT_PUBLIC_*=true、构建期没有」会让服务端开着而
 *    客户端按钮仍是关闭——上线时构建期与运行期必须同值；需要临时停机时，把
 *    WECHAT_LOGIN_ENABLED 设为 false 即可在重启后强制关闭服务端。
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
	/** 微信登录总开关（构建期，客户端按钮 + 服务端路由同值） */
	NEXT_PUBLIC_WECHAT_LOGIN_ENABLED?: string;
	/**
	 * 服务端运行期紧急关闭开关（WX-LAUNCH-01）。
	 * 只用于上线后「不重打镜像就立刻关闭」：设成 false/0 等非 true 值时，容器重启即
	 * 让服务端微信登录/绑定接口全部返回 404（浏览器端按钮会暂时残留，点击失败）。
	 * 不能用它单方面打开服务端：NEXT_PUBLIC_WECHAT_LOGIN_ENABLED 未开启时恒为关闭，
	 * 避免客户端按钮关着、服务端接口却开着的状态。
	 */
	WECHAT_LOGIN_ENABLED?: string;
	/** 微信网站应用（PC 扫码） */
	WECHAT_WEBSITE_APP_ID?: string;
	WECHAT_WEBSITE_APP_SECRET?: string;
}

/**
 * auth.ts 是否注册 wechatOAuth()：网站应用凭据齐 AND 总开关开启 AND 未被运行期急停。
 *
 * 开关口径：
 *  - NEXT_PUBLIC_WECHAT_LOGIN_ENABLED 必须为 true（构建期与运行期设成同值）；
 *  - 若额外设置了非空的 WECHAT_LOGIN_ENABLED，必须也为 true，否则强制关闭。
 * 凭据口径保持 auth.ts 原样——只看 WECHAT_WEBSITE_APP_ID + WECHAT_WEBSITE_APP_SECRET。
 * 服务号那一对由 wechatOAuth() 内部决定「双 provider / 仅网站应用回退」，不在这里改。
 * 入参缺省读 process.env，即调用时的实际环境。
 */
export function shouldRegisterWeChatOAuth(
	env: WeChatOAuthPluginEnv = process.env,
): boolean {
	if (!(env.WECHAT_WEBSITE_APP_ID && env.WECHAT_WEBSITE_APP_SECRET)) {
		return false;
	}
	if (!parseWeChatLoginEnabled(env.NEXT_PUBLIC_WECHAT_LOGIN_ENABLED)) {
		return false;
	}
	const runtimeSwitch = env.WECHAT_LOGIN_ENABLED?.trim();
	if (runtimeSwitch) {
		return parseWeChatLoginEnabled(runtimeSwitch);
	}
	return true;
}
