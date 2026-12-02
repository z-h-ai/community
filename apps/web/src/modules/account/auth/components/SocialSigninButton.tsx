"use client";

import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import "@community/lib-client/auth/plugins/wechat-oauth-client";
import {
	buildWeChatOAuthErrorURL,
	toSitePath,
} from "@community/lib-client/auth/wechat-oauth-requests";
import {
	AppErrorHandler,
	ErrorType,
} from "@community/lib-client/error/handler";
import { getWeChatEnvironmentInfo } from "@community/lib-shared/utils/wechat-environment";
import { Button } from "@community/ui/ui/button";
import { useQueryState } from "nuqs";
import { parseAsString } from "nuqs";
import {
	WECHAT_LOGIN_ENABLED,
	oAuthProviders,
} from "../constants/oauth-providers";

export function SocialSigninButton({
	provider,
	className,
	disabled = false,
	acceptedAgreements = false,
	onAgreementRequired,
}: {
	provider: keyof typeof oAuthProviders;
	className?: string;
	disabled?: boolean;
	acceptedAgreements?: boolean;
	onAgreementRequired?: (context: {
		provider: keyof typeof oAuthProviders;
		trigger: () => Promise<unknown>;
	}) => void;
}) {
	const [invitationId] = useQueryState("invitationId", parseAsString);
	const [redirectTo] = useQueryState("redirectTo", parseAsString);
	const providerData = oAuthProviders[provider];

	// WX-AUTH-01：redirectTo 取自 URL query，只接受站内路径，否则回落默认去向。
	// 它会同时成为登录后的 callbackURL、新用户绑定手机号页的回跳、失败回登录页
	// 的去向，三处同源；不收敛就是一个可被构造链接利用的开放重定向。
	const redirectPath = invitationId
		? `/orgs/organization-invitation/${invitationId}`
		: (toSitePath(redirectTo) ?? config.auth.redirectAfterSignIn);

	const performSignIn = async () => {
		const callbackURL = new URL(redirectPath, window.location.origin);

		// 微信登录使用智能设备检测
		if (provider === "wechat") {
			// dev 无微信开放平台凭据：走本地模拟授权（真实 session、真实入库）。
			// 要在 dev 下走真实 OAuth 链路（配合 WECHAT_API_BASE_URL 指向本地假微信
			// 服务）时，设 NEXT_PUBLIC_WECHAT_DEV_MOCK=false。
			if (
				process.env.NODE_ENV !== "production" &&
				process.env.NEXT_PUBLIC_WECHAT_DEV_MOCK !== "false"
			) {
				window.location.href = "/api/dev-auth/wechat-mock";
				return;
			}
			try {
				// 使用新的微信环境检测工具
				const wechatInfo = getWeChatEnvironmentInfo();

				let result;
				// 根据环境类型选择合适的登录方式
				if (
					wechatInfo.isMiniProgram ||
					(wechatInfo.isWeChat && wechatInfo.isMobile)
				) {
					// 小程序webview 或 微信移动端浏览器 -> 使用服务号配置（移动端）
					result = await (authClient as any).signInWithWeChatMobile({
						callbackURL: callbackURL.toString(),
						redirectTo: redirectPath,
					});
				} else {
					// 其他环境（包括PC端浏览器） -> 使用网站应用配置（PC端扫码）
					result = await (authClient as any).signInWithWeChatPC({
						callbackURL: callbackURL.toString(),
						redirectTo: redirectPath,
					});
				}

				// WX-AUTH-01：发起请求本身失败（provider 未配置 / 限流等）不会走到
				// 微信回调，errorCallbackURL 无从生效；而 better-fetch 对非 2xx 不抛
				// 异常、只返回 { data: null, error }，try/catch 捕不到。这里主动把
				// 用户送回带失败标记的登录页，由登录页给出提示。
				if (result?.error) {
					console.error("WeChat login request failed:", result.error);
					window.location.href =
						buildWeChatOAuthErrorURL(redirectPath);
					return;
				}
				// 成功时的跳转由 better-auth 客户端内置的 redirect 插件完成（响应
				// { url, redirect: true } 即自动跳转）。better-fetch 的返回值只有
				// { data, error }，没有可读的 url / redirect。
			} catch (error) {
				// 抛异常的失败同样不得静默：同样回到带失败标记的登录页
				console.error("WeChat login failed:", error);
				window.location.href = buildWeChatOAuthErrorURL(redirectPath);
			}
		} else {
			// 其他社交登录使用Better Auth
			const { error } = await authClient.signIn.social({
				provider: provider as any,
				callbackURL: callbackURL.toString(),
			});

			if (error) {
				const rateLimitError =
					AppErrorHandler.handleRateLimitError(error);
				if (rateLimitError) {
					AppErrorHandler.showErrorToast(rateLimitError);
				} else {
					AppErrorHandler.showErrorToast(
						AppErrorHandler.createError(
							ErrorType.AUTHENTICATION,
							error.message || "Login failed",
							error.message || "登录失败，请稍后重试",
						),
					);
				}
			}
		}
	};

	// 获取显示文本，微信按钮统一显示"微信登录"
	const getDisplayText = () => {
		if (provider === "wechat") {
			return "微信登录";
		}
		return providerData.name;
	};

	const handleClick = async () => {
		if (!acceptedAgreements) {
			onAgreementRequired?.({
				provider,
				trigger: performSignIn,
			});
			return;
		}
		await performSignIn();
	};

	// 微信登录随 WECHAT_LOGIN_ENABLED 总开关隐藏（WX-AUTH-01）：闸门放在组件
	// 自身，未来新增社交登录入口自动受同一开关约束（放在所有 hooks 之后，合规）
	if (provider === "wechat" && !WECHAT_LOGIN_ENABLED) {
		return null;
	}

	return (
		<Button
			onClick={handleClick}
			variant="outline"
			type="button"
			className={className}
			disabled={disabled}
		>
			{providerData.icon && (
				<div className="mr-2 flex items-center justify-center">
					<providerData.icon className="size-7" />
				</div>
			)}
			{getDisplayText()}
		</Button>
	);
}
