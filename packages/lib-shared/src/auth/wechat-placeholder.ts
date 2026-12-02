/**
 * 微信首次登录产生的「临时账号」标记（WX-LAUNCH-01）。
 *
 * better-auth 的微信插件给新建用户分配的邮箱是 `<hash>@wechat.app`
 * （packages/lib-server/src/auth/plugins/wechat-oauth-plugin.ts）。服务端据此
 * 判断一个登录用户是否为可合并的临时账号，客户端据此切换绑定页的文案与流程。
 * 两端共用这一份判定，避免各写一套后口径漂移。
 */

export const WECHAT_PLACEHOLDER_EMAIL_SUFFIX = "@wechat.app";

export function isWeChatPlaceholderEmail(
	email?: string | null,
): email is string {
	return (
		typeof email === "string" &&
		email.trim().toLowerCase().endsWith(WECHAT_PLACEHOLDER_EMAIL_SUFFIX)
	);
}
