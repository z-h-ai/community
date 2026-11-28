"use client";
import { authClient } from "@community/lib-client/auth/client";
import "@community/lib-client/auth/plugins/wechat-oauth-client";
import {
	type OAuthProvider,
	getEnabledOAuthProviders,
	oAuthProviders,
} from "@account/auth/constants/oauth-providers";
import { useUserAccountsQuery } from "@account/auth/lib/api";
import { Button } from "@community/ui/ui/button";
import { Skeleton } from "@community/ui/ui/skeleton";
import { SettingsItem } from "@shared/components/SettingsItem";
import { CheckCircle2Icon, LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { HH_BTN_GHOST, HH_BTN_SM, HH_TAG_HOT } from "./huahuo-settings";

export function ConnectedAccountsBlock() {
	const t = useTranslations();

	const { data, isPending } = useUserAccountsQuery();
	const accounts = (data ?? []) as Array<{ provider?: string | null }>;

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
							callbackURL: callbackURL,
						});
					} else {
						// 其他环境 -> 使用PC端扫码
						result = await (authClient as any).linkWeChatPC({
							callbackURL: callbackURL,
						});
					}

					// 重定向到微信授权页面
					if (result.redirect && result.url) {
						window.location.href = result.url;
					}
				} catch (error) {
					console.error("WeChat link failed:", error);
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
