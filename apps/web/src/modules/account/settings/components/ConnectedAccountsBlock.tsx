"use client";
import { authClient } from "@community/lib-client/auth/client";
import "@community/lib-client/auth/plugins/wechat-oauth-client";
import {
	type OAuthProvider,
	getEnabledOAuthProviders,
	oAuthProviders,
} from "@account/auth/constants/oauth-providers";
import { useUserAccountsQuery } from "@account/auth/lib/api";
import {
	hasWeChatOAuthError,
	hasWeChatOAuthLinkConflict,
} from "@community/lib-client/auth/wechat-oauth-requests";
import { cn } from "@community/lib-shared/utils";
import { Alert } from "@community/ui/ui/alert";
import { Button } from "@community/ui/ui/button";
import { Skeleton } from "@community/ui/ui/skeleton";
import { SettingsItem } from "@shared/components/SettingsItem";
import { AlertTriangleIcon, CheckCircle2Icon, LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_NOTICE,
	HH_TAG_HOT,
} from "./huahuo-settings";

export function ConnectedAccountsBlock() {
	const t = useTranslations();
	const searchParams = useSearchParams();

	const { data, isPending } = useUserAccountsQuery();
	const accounts = (data ?? []) as Array<{ provider?: string | null }>;

	// WX-AUTH-01：绑定失败回站。绑定请求的 errorCallbackURL 默认为「当前页 +
	// error=wechat」，better-auth 出错时重定向回该地址并再追加一个 &error=<码>；
	// 按「出现过 error=wechat」判定并就地提示，而不是让用户毫无反馈。
	const linkFailed = hasWeChatOAuthError(searchParams);
	// WX-LAUNCH-01：这个微信身份还挂在一个没完成绑定的临时账号上——单独说明并
	// 给出能走通的路，而不是让用户对着「请重试」反复试
	const linkConflict = hasWeChatOAuthLinkConflict(searchParams);

	// WX-AUTH-01：按微信登录总开关过滤 provider。开关关闭（且没有其它
	// provider）时整块不渲染——此前只看 config.auth.enableSocialLogin（恒
	// true），登录关闭仍露出可点的「连接微信」。放在全部 hooks 之后。
	const enabledProviders = getEnabledOAuthProviders();
	if (enabledProviders.length === 0) {
		return null;
	}

	const isProviderLinked = (provider: OAuthProvider) => {
		if (provider === "wechat") {
			// 微信可能通过 wechat-pc 或 wechat-mobile 任一 provider 连接
			return accounts.some(
				(account) =>
					account.provider === "wechat-pc" ||
					account.provider === "wechat-mobile" ||
					account.provider === "wechat",
			);
		}
		return accounts.some((account) => account.provider === provider);
	};

	const linkProvider = async (provider: OAuthProvider) => {
		const callbackURL = window.location.href;
		if (!isProviderLinked(provider)) {
			// 微信登录需要特殊处理，使用设备检测逻辑
			if (provider === "wechat") {
				try {
					// 检查设备类型和浏览器环境
					const userAgent = window.navigator.userAgent;
					const isWeChat = /MicroMessenger/i.test(userAgent);
					const isMobile =
						/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
							userAgent,
						);

					let result;
					if (isWeChat && isMobile) {
						// 微信内置浏览器 -> 使用服务号直接授权
						result = await (authClient as any).linkWeChatMobile({
							callbackURL,
						});
					} else {
						// 其他环境 -> 使用PC端扫码
						result = await (authClient as any).linkWeChatPC({
							callbackURL,
						});
					}

					// WX-AUTH-01：发起请求本身失败（未登录 / provider 未配置 / 限流）
					// 不会走到微信回调，errorCallbackURL 无从生效；better-fetch 对非
					// 2xx 不抛异常、只返回 { data: null, error }，必须在这里提示。
					if (result?.error) {
						console.error(
							"WeChat link request failed:",
							result.error,
						);
						toast.error(
							t(
								"settings.account.security.connectedAccounts.linkFailed",
							),
						);
						return;
					}
					// 成功时的跳转由 better-auth 客户端内置的 redirect 插件完成（响应
					// { url, redirect: true } 即自动跳转）；返回值没有可读的 url/redirect。
				} catch (error) {
					console.error("WeChat link failed:", error);
					toast.error(
						t(
							"settings.account.security.connectedAccounts.linkFailed",
						),
					);
				}
			} else {
				authClient.linkSocial({
					provider: provider as any,
					callbackURL,
				});
			}
		}
	};

	return (
		<SettingsItem
			title={t("settings.account.security.connectedAccounts.title")}
		>
			{linkFailed && (
				// 值表 §10.3 `.notice`：橙浅底提示条（D-7 错误橙口径，非红）
				<Alert variant="default" className={cn(HH_NOTICE, "mb-4")}>
					<AlertTriangleIcon />
					{t(
						linkConflict
							? "settings.account.security.connectedAccounts.linkConflictUnfinishedWeChatLogin"
							: "settings.account.security.connectedAccounts.linkFailed",
					)}
				</Alert>
			)}
			<div className="grid grid-cols-1 divide-y divide-hh-line">
				{enabledProviders.map((provider) => {
					const providerData = oAuthProviders[provider];
					const isLinked = isProviderLinked(provider);

					// 值表 §10.5 `.tag.hot`：orange-soft/orange-d（花火无 success 绿）
					return (
						<div
							key={provider}
							className="flex h-14 items-center justify-between gap-2 py-2"
						>
							<div className="flex items-center gap-2">
								<providerData.icon className="size-4 text-hh-muted" />
								<span className="text-sm text-hh-ink">
									{providerData.name}
								</span>
							</div>
							{isPending ? (
								<Skeleton className="h-10 w-28" />
							) : isLinked ? (
								<span className={HH_TAG_HOT}>
									<CheckCircle2Icon className="h-3.5 w-3.5" />
								</span>
							) : (
								<Button
									variant="outline"
									className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
									onClick={() => linkProvider(provider)}
								>
									<LinkIcon className="mr-1.5 size-4" />
									<span>
										{t(
											"settings.account.security.connectedAccounts.connect",
										)}
									</span>
								</Button>
							)}
						</div>
					);
				})}
			</div>
		</SettingsItem>
	);
}
