"use client";

import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import { cn } from "@community/lib-shared/utils";
import { AlertTriangleIcon, CheckCircleIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";

/**
 * P002 · 邮箱验证结果 · 工单 IMPL-R2-02
 *
 * StatusState 同语言（视觉真值 docs/design-system/rules/huahuo-derived-v1.md，
 * 组件基准 @/modules/public/shared/components/StatusState.tsx）：徽章图标圆
 * （§10.5 orange-soft/orange-d）、眉题 .kicker（§2.2 12px/700/.14em/uppercase/
 * orange）、标题 .h1（§2.2 30px/800/-.01em）、说明 14px --muted、动作按钮
 * .btn 40px 胶囊（§10.1 primary=orange 投影/--shadow-primary，ghost=surface+
 * --shadow）。不直接复用 StatusState 组件的原因：其根节点 min-h-screen 画布与
 * 内嵌卡片在 auth 卡壳（AuthWrapper max-w-md 卡片）内会形成双层卡片，故按同一
 * 值表落地；壳层迁移后可整体替换为 StatusState（登记依赖）。
 *
 * 三分支（页卡 P002「成功与无效回执」）：
 * 1. 失效回执 —— better-auth `/verify-email` 校验失败时重定向到
 *    `${callbackURL}?error=token_expired|invalid_token|user_not_found|unauthorized`
 *    （packages/lib-server auth.ts:478/523 设定 callbackURL）。本组件只读该
 *    展示参数决定分支，token 校验仍全部发生在服务端，零改动（ISOLATE）。
 * 2. 成功 · 已登录 —— 原 useSession 自动跳转倒计时行为原样保留（间隔、秒数、
 *    router.push 目标不变）。
 * 3. 成功 · 未登录 —— 手动登录/返回首页两条去向不变。
 * 失效分支文案为中文常量：i18n 词条位于 packages/lib-shared（本单禁改），
 * 且 StatusState 语言口径已登记「四页正文统一中文」。
 */

const ACTION_BASE = cn(
	"inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-[18px] text-sm font-semibold",
	"transition-[box-shadow,transform] duration-200 ease-hh outline-none",
	"focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 active:scale-[0.97]",
);
const ACTION_VARIANT = {
	primary:
		"bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
	ghost: "bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
} as const;

type ResultAction =
	| { label: string; href: string; variant?: "primary" | "ghost" }
	| { label: string; onClick: () => void; variant?: "primary" | "ghost" };

function ResultActions({ actions }: { actions: ResultAction[] }) {
	return (
		<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
			{actions.map((action) => {
				const actionClass = cn(
					ACTION_BASE,
					ACTION_VARIANT[action.variant ?? "primary"],
				);

				if ("href" in action) {
					return (
						<Link
							key={action.label}
							href={action.href}
							className={actionClass}
						>
							{action.label}
						</Link>
					);
				}

				return (
					<button
						key={action.label}
						type="button"
						onClick={action.onClick}
						className={actionClass}
					>
						{action.label}
					</button>
				);
			})}
		</div>
	);
}

/** 失效回执的展示文案映射（不参与校验，仅呈现 better-auth 的 error 码） */
const ERROR_RECEIPT_COPY: Record<string, { title: string; message: string }> = {
	token_expired: {
		title: "链接已过期",
		message: "验证链接已超过有效期，请重新获取验证邮件后再登录。",
	},
	invalid_token: {
		title: "链接无效",
		message: "验证链接无效或已被使用，请重新获取验证邮件。",
	},
	user_not_found: {
		title: "账户不存在",
		message: "未找到与该链接对应的账户，请确认后重试。",
	},
	unauthorized: {
		title: "链接无效",
		message: "当前登录账户与验证链接不匹配，请使用对应账户登录后再试。",
	},
};

export function EmailVerifiedClient() {
	const t = useTranslations();
	const router = useRouter();
	const searchParams = useSearchParams();
	const { user, loaded } = useSession();
	const [countdown, setCountdown] = useState(5);

	// 回跳目标走统一读取口（站内白名单），缺失或不合法 → "/"（TEAM-QR-01 安全跟进）
	const redirectTo = useSafeRedirectTarget({ fallback: "/" });
	const errorReceipt = searchParams.get("error");
	const errorCopy = errorReceipt
		? (ERROR_RECEIPT_COPY[errorReceipt] ?? {
				title: "验证未完成",
				message: "验证链接无效或已过期，请重新获取验证邮件。",
			})
		: null;

	useEffect(() => {
		// 失效回执不进入自动跳转流程（原逻辑本就只对已登录用户计时）
		if (errorReceipt) {
			return;
		}

		// 如果用户已登录，自动跳转
		if (loaded && user) {
			// 倒计时跳转
			const timer = setInterval(() => {
				setCountdown((prev) => {
					if (prev <= 1) {
						clearInterval(timer);
						router.push(redirectTo);
						return 0;
					}
					return prev - 1;
				});
			}, 1000);

			return () => clearInterval(timer);
		}
	}, [user, loaded, router, redirectTo, errorReceipt]);

	// 分支 1：失效回执（?error= 由 better-auth verify-email 重定向携带）
	if (errorCopy) {
		return (
			<div className="flex flex-col items-center text-center">
				<div className="mb-4 flex size-14 items-center justify-center rounded-full bg-hh-warn-bg text-hh-warn-text">
					<AlertTriangleIcon className="size-7" />
				</div>

				<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
					邮箱验证
				</p>
				<h1 className="mt-2 text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
					{errorCopy.title}
				</h1>
				<p className="mt-2 text-sm text-hh-muted">
					{errorCopy.message}
				</p>

				<ResultActions
					actions={[
						{
							label: t("auth.emailVerified.backToLogin"),
							href: "/auth/login",
							variant: "primary",
						},
						{
							label: t("auth.emailVerified.goHome"),
							href: "/",
							variant: "ghost",
						},
					]}
				/>
			</div>
		);
	}

	// 分支 2 / 3：验证成功（服务端 verify-email 通过后重定向落地）
	return (
		<div className="flex flex-col items-center text-center">
			<div className="mb-4 flex size-14 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange-d">
				<CheckCircleIcon className="size-7" />
			</div>

			<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
				邮箱验证
			</p>
			<h1 className="mt-2 text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.emailVerified.title")}
			</h1>
			<p className="mt-2 text-sm text-hh-muted">
				{t("auth.emailVerified.message")}
			</p>

			{loaded && user ? (
				<div className="w-full">
					<div className="mt-5 flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d">
						<Loader2Icon className="mt-0.5 size-4 shrink-0 animate-spin" />
						<div>
							<div className="font-semibold">
								{t("auth.emailVerified.autoRedirecting")}
							</div>
							<p className="mt-1 opacity-80">
								{countdown > 0
									? t("auth.emailVerified.redirectIn", {
											countdown,
										})
									: t("auth.emailVerified.autoRedirecting")}
							</p>
						</div>
					</div>

					<ResultActions
						actions={[
							{
								label: t("auth.emailVerified.redirectToApp"),
								onClick: () => router.push(redirectTo),
								variant: "primary",
							},
							{
								label: t("auth.emailVerified.backToLogin"),
								href: "/auth/login",
								variant: "ghost",
							},
						]}
					/>
				</div>
			) : (
				<ResultActions
					actions={[
						{
							label: t("auth.emailVerified.signIn"),
							href: `/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`,
							variant: "primary",
						},
						{
							label: t("auth.emailVerified.goHome"),
							href: "/",
							variant: "ghost",
						},
					]}
				/>
			)}
		</div>
	);
}
