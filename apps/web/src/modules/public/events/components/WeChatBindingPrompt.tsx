"use client";

import { WECHAT_LOGIN_ENABLED } from "@account/auth/constants/oauth-providers";
import { authClient } from "@community/lib-client/auth/client";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import "@community/lib-client/auth/plugins/wechat-oauth-client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

const isWeChatMobileEnv = (userAgent: string) => {
	const isWeChat = /MicroMessenger/i.test(userAgent);
	const isMobile =
		/Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
			userAgent,
		);
	return isWeChat && isMobile;
};

interface WeChatBindingPromptProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	message?: string | null;
}

export function WeChatBindingPrompt({
	open,
	onOpenChange,
	message,
}: WeChatBindingPromptProps) {
	const t = useTranslations("events.registration.wechatBinding");
	const [isBinding, setIsBinding] = useState(false);

	// WX-AUTH-01：组件自身闸门（放在全部 hooks 之后）。无论谁渲染、open 为何，
	// 微信登录关闭时都不产出可点的绑定 UI。
	if (!WECHAT_LOGIN_ENABLED) {
		return null;
	}

	const handleBind = async () => {
		if (isBinding) return;
		setIsBinding(true);
		try {
			const callbackURL = window.location.href;
			const userAgent = window.navigator.userAgent;
			const result = isWeChatMobileEnv(userAgent)
				? await (authClient as any).linkWeChatMobile({ callbackURL })
				: await (authClient as any).linkWeChatPC({ callbackURL });

			// WX-AUTH-01：发起请求本身失败（未登录 / provider 未配置 / 限流）不会
			// 走到微信回调，errorCallbackURL 无从生效；better-fetch 对非 2xx 不抛
			// 异常、只返回 { data: null, error }，必须在这里提示。
			if (result?.error) {
				console.error("WeChat link request failed:", result.error);
				toast.error(t("linkFailed"));
				return;
			}
			// 成功时的跳转由 better-auth 客户端内置的 redirect 插件完成（响应
			// { url, redirect: true } 即自动跳转）；返回值没有可读的 url/redirect。
		} catch (error) {
			console.error("WeChat link failed:", error);
			toast.error(t("linkFailed"));
		} finally {
			setIsBinding(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("title")}</DialogTitle>
					<DialogDescription>
						{message?.trim() || t("description")}
					</DialogDescription>
				</DialogHeader>
				<div className="rounded-md bg-muted/50 px-3 py-2 text-sm text-muted-foreground">
					{t("note")}
				</div>
				<DialogFooter>
					<Button
						variant="secondary"
						onClick={() => onOpenChange(false)}
						disabled={isBinding}
					>
						{t("cancel")}
					</Button>
					<Button onClick={handleBind} disabled={isBinding}>
						{isBinding ? t("binding") : t("bindNow")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
