"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import {
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_NOTICE,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SEC_TITLE,
} from "@/modules/account/events/components/huahuo-events";
import { EventRegistrationForm } from "@/modules/public/events/components/EventRegistrationForm";
import { getEventRegistrationCloseReason } from "@/modules/public/events/components/registrationCloseReason";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
// import { eventKeys } from "../hooks/useEventQueries";

/**
 * P083 活动报名页壳（花火形态）· 工单 IMPL-R1-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）+ B06
 * 已签收管理页语言（huahuo-events.ts 只 import 不改）+ auth 域按钮常量：
 * - 画布（§1.1 --bg）HH_CANVAS；表单版型窄列（§正文：移动 16px/上 12px、
 *   桌面 32px/上 36px，640px 列）。
 * - 页头（§2.2 .page-head + .kicker）：12px/700/.14em 橙眉题 + 30px/800
 *   标题 + 14px muted 副题；返回为 .btn-ghost 图标钮。
 * - 活动信息（§10.2 .card）：24px 圆角 + 1px line + shadow-hh + 内距 24px；
 *   时间/地点走 §2.2 .meta（dt 12px muted / dd 600 ink，数字 tabular-nums）。
 * - 需审核提示（§10.3 .notice）：HH_NOTICE 橙浅底 + orange-d（值表唯一
 *   警告对，替换旧 yellow 底）。
 * - 不可报名守卫（§10.2 .card.dashed）HH_CARD_DASHED + 主操作橙胶囊
 *   （§10.1 大号 46px/100%）。
 * - 登录守卫、invite/gift 码持久化、可报名窗口判定、提交完成回调逻辑
 *   零改动；表单体见 EventRegistrationForm（本工单单迁移 useFormField）。
 */

interface EventRegistrationPageProps {
	event: any; // Using any to avoid type conflicts for now
}

export function EventRegistrationPage({ event }: EventRegistrationPageProps) {
	const t = useTranslations();
	const router = useRouter();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const { user } = useSession();
	const queryClient = useQueryClient();
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [inviteCode, setInviteCode] = useState<string | null>(null);
	const [giftCode, setGiftCode] = useState<string | null>(null);

	// 使用 state 来存储当前时间，避免 hydration mismatch
	const [now, setNow] = useState<Date | null>(null);

	useEffect(() => {
		setNow(new Date());
	}, []);

	useEffect(() => {
		if (typeof window === "undefined") {
			return;
		}

		const storageKey = `event-invite-${event.id}`;
		const cookieKey = storageKey;
		const inviteParam = searchParams.get("invite");
		const giftParam = searchParams.get("gift");

		if (giftParam) {
			setGiftCode(giftParam);
			return;
		}

		const persistInviteCode = (code: string) => {
			try {
				window.localStorage.setItem(storageKey, code);
			} catch (error) {
				console.warn("Failed to persist invite code", error);
			}

			try {
				window.document.cookie = `${cookieKey}=${encodeURIComponent(code)}; Path=/; Max-Age=2592000; SameSite=Lax`;
			} catch (error) {
				console.warn("Failed to write invite code cookie", error);
			}
		};

		if (inviteParam) {
			setInviteCode(inviteParam);
			persistInviteCode(inviteParam);
			return;
		}

		try {
			const storedInvite = window.localStorage.getItem(storageKey);
			setInviteCode(storedInvite);
			if (storedInvite) {
				persistInviteCode(storedInvite);
			}
		} catch (error) {
			console.warn("Failed to read stored invite code", error);
			setInviteCode(null);
		}
	}, [event.id, searchParams]);

	// Redirect to event page if user is not logged in
	useEffect(() => {
		if (!user) {
			const searchString = searchParams.toString();
			const redirectTo = searchString
				? `${pathname}?${searchString}`
				: pathname;
			router.push(
				`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`,
			);
		}
	}, [user, router, pathname, searchParams]);

	// Check if event allows registration - 使用 useMemo 避免重复计算
	// 报名关闭的原因："deadline" 截止时间已过，"eventEnded" 活动已结束
	const registrationCloseReason = useMemo(
		() => getEventRegistrationCloseReason(event, now),
		[event, now],
	);

	const canRegisterResult = useMemo(() => {
		if (event.isExternalEvent) return false;
		if (event.status === "COMPLETED") return false;
		if (event.status === "DRAFT") return false;
		// 报名截止：设了截止时间以它为准（可以晚于活动结束），否则到活动结束。
		// 在客户端 mount 前，不进行时间判断，返回 true（保守值）
		return registrationCloseReason === null;
	}, [event.isExternalEvent, event.status, registrationCloseReason]);

	// 保持原有的函数接口兼容性
	const canRegister = () => canRegisterResult;

	const handleRegistrationComplete = (registration: any) => {
		toast.success(
			registration.status === "PENDING"
				? "报名申请已提交，请等待审核"
				: "报名成功！",
		);

		// Refresh event data would go here
		// queryClient.invalidateQueries({
		// 	queryKey: eventKeys.detail(event.id),
		// });

		// Redirect back to event page with registration success parameter
		// This will trigger the success info modal to open
		const status =
			registration.status === "PENDING" ? "pending" : "success";
		router.push(
			`/events/${event.shortId || event.id}?registration=${status}`,
		);
	};

	const handleGoBack = () => {
		router.back();
	};

	if (!user) {
		return (
			<div className={cn(HH_CANVAS, "flex items-center justify-center")}>
				<div className="text-center">
					<div className="mx-auto mb-4 size-8 animate-spin rounded-full border-2 border-hh-line border-t-hh-primary" />
					<p className={HH_PAGE_SUB}>正在跳转到登录页面...</p>
				</div>
			</div>
		);
	}

	if (!canRegister()) {
		return (
			<div className={HH_CANVAS}>
				<div className="mx-auto w-full max-w-[640px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
					{/* 页头（§2.2 kicker + 标题） */}
					<div className="mb-6 flex items-center gap-3">
						<Button
							variant="ghost"
							size="icon"
							onClick={handleGoBack}
							className={cn(HH_BTN_GHOST, "size-10 shadow-none")}
							aria-label="返回"
						>
							<ArrowLeftIcon className="size-5" />
						</Button>
						<div>
							<p className="text-xs font-bold uppercase tracking-[0.14em] text-hh-primary">
								活动报名
							</p>
							<h1
								className={cn(
									HH_PAGE_TITLE,
									"mt-1 text-[22px] leading-[1.3] lg:text-[26px]",
								)}
							>
								暂不可报名
							</h1>
						</div>
					</div>

					{/* Event not available for registration（§10.2 .card.dashed） */}
					<div
						className={cn(
							HH_CARD_DASHED,
							"flex flex-col items-center gap-4 py-10 text-center",
						)}
					>
						<p className={HH_SEC_TITLE}>
							{registrationCloseReason === "deadline"
								? "报名已截止"
								: registrationCloseReason === "eventEnded"
									? "该活动已结束，无法报名"
									: event.status === "DRAFT"
										? "该活动尚未开始报名"
										: "报名已截止"}
						</p>
						<Button
							asChild
							className="h-[46px] w-full bg-none bg-hh-primary text-hh-white text-sm font-semibold shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)] sm:w-auto sm:px-8"
						>
							<Link href={`/events/${event.shortId || event.id}`}>
								返回活动详情
							</Link>
						</Button>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className={HH_CANVAS}>
			<div className="mx-auto w-full max-w-[640px] px-4 pt-3 pb-24 lg:px-8 lg:pt-9">
				{/* 页头（§2.2 kicker + 标题 + 副题） */}
				<div className="mb-6 flex items-start gap-3">
					<Button
						variant="ghost"
						size="icon"
						onClick={handleGoBack}
						className={cn(HH_BTN_GHOST, "size-10 shadow-none")}
						aria-label="返回"
					>
						<ArrowLeftIcon className="size-5" />
					</Button>
					<div className="min-w-0 flex-1">
						<p className="text-xs font-bold uppercase tracking-[0.14em] text-hh-primary">
							活动报名
						</p>
						<h1
							className={cn(
								HH_PAGE_TITLE,
								"mt-1 line-clamp-2 text-[22px] leading-[1.3] lg:text-[26px] lg:leading-[1.2]",
							)}
						>
							{event.title}
						</h1>
					</div>
				</div>

				{/* Event Info Summary（§10.2 .card + §2.2 .meta） */}
				<div className={cn(HH_CARD, "mb-6 space-y-3")}>
					<dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5">
						<dt className="text-xs text-hh-muted">时间</dt>
						<dd className="text-sm font-semibold text-hh-ink tabular-nums">
							{new Date(event.startTime).toLocaleDateString(
								"zh-CN",
								{
									year: "numeric",
									month: "long",
									day: "numeric",
									hour: "2-digit",
									minute: "2-digit",
								},
							)}
						</dd>
						{event.address && (
							<>
								<dt className="text-xs text-hh-muted">地点</dt>
								<dd className="text-sm font-semibold text-hh-ink">
									{event.address}
								</dd>
							</>
						)}
					</dl>
					{event.requireApproval && (
						<div className={HH_NOTICE}>
							<span aria-hidden>⚠️</span>
							<span>
								该活动需要审核，提交报名后请等待组织者确认
							</span>
						</div>
					)}
				</div>

				{/* Registration Form */}
				<EventRegistrationForm
					event={event}
					isSubmitting={isSubmitting}
					onSubmittingChange={setIsSubmitting}
					onRegistrationComplete={handleRegistrationComplete}
					onCancel={handleGoBack}
					inviteCode={inviteCode ?? undefined}
					giftCode={giftCode ?? undefined}
				/>
			</div>
		</div>
	);
}
