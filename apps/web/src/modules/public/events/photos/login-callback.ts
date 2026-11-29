import { toSameOriginRelativePath } from "@/lib/safe-redirect-path";

/**
 * 相册页「去登录」入口：回跳参数用站内相对路径（path + query）。
 *
 * TEAM-QR-01 回归修复：此前这里传的是 window.location.href（带 origin 的站内
 * 绝对地址）。proxy 的登录回跳白名单只收相对路径，已登录用户点「去登录」会被
 * 回落到默认落点 /events，回不到相册页。现在先把当前页地址归一成相对路径；
 * 归一失败（当前页不是本站地址，不应发生）则不带参数。
 *
 * 参数名沿用 callbackUrl（已登录访客由 proxy 直接回跳）。注意登录表单只读
 * redirectTo，匿名访客登录后仍落默认页——这是既有行为，本次不改。
 */
export function buildPhotosLoginHref(
	currentHref: string,
	origin: string,
): string {
	const callbackUrl = toSameOriginRelativePath(currentHref, origin);
	return callbackUrl
		? `/auth/login?callbackUrl=${encodeURIComponent(callbackUrl)}`
		: "/auth/login";
}
