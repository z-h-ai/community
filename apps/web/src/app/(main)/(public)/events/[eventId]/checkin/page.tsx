"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_SOFT,
	HH_H3,
	HH_NOTICE,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SEC_TITLE,
} from "@/modules/account/events/components/huahuo-events";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	CheckCircleIcon,
	ExclamationTriangleIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
	useParams,
	usePathname,
	useRouter,
	useSearchParams,
} from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/**
 * P078 活动签到（花火形态）· 工单 IMPL-R1-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）+ B06 已签收
 * 管理页语言（huahuo-events.ts 只 import 不改）+ auth 域按钮常量（只 import）：
 * - 画布（§1.1 --bg）：HH_CANVAS；表单版型窄列（§正文 .main/.page：移动 16px/
 *   上 12px、桌面 32px/上 36px，640px 列）。
 * - 页头（§2.2 .page-head + .kicker）：12px/700/.14em 橙眉题 + 标题 30px/800。
 * - 状态卡（§10.2 .card）：24px 圆角 + 1px line + shadow-hh + 内距 24px；
 *   状态徽记图标圆走 §10.2 .badge 语言（56px 圆、orange-soft/fill/warn 底）：
 *   已签到 = fill/ink、可签到 = orange-soft/orange-d（§10.5 .tag hot 同源）、
 *   不可签/未报名 = warn 对（#FFF4D6/#8A6400 唯一警告色）；
 *   花火无红绿蓝色系，旧 green/blue/amber/yellow 全部不保留。
 * - 未报名引导（§10.3 .notice）：orange-soft 底 + orange-d 字 + 46px 宽 100%
 *   主操作（§11.3 推导）；活动信息（§10.2 .card.soft）+ §2.2 .meta dt/dd。
 * - 按钮（§10.1）：主操作橙胶囊 46px、次操作 .btn-ghost（surface+shadow）。
 * - 取数/自动签到/登录跳转/toast 逻辑零改动（不写真实签到）。
 */
const HH_ICON_CIRCLE =
	"mx-auto flex size-14 items-center justify-center rounded-full";

/** 签到状态 → 图标圆 + 三色标签（§10.2 .badge / §10.5 .tag，无红绿蓝） */
function hhCheckInVisual(status: {
	isAlreadyCheckedIn: boolean;
	canCheckIn: boolean;
}) {
	if (status.isAlreadyCheckedIn) {
		return {
			icon: <CheckCircleIcon className="size-7" />,
			circle: "bg-hh-fill text-hh-ink",
		};
	}
	if (status.canCheckIn) {
		return {
			icon: <CheckCircleIcon className="size-7" />,
			circle: "bg-hh-orange-soft text-hh-orange-d",
		};
	}
	return {
		icon: <ExclamationTriangleIcon className="size-7" />,
		circle: "bg-hh-warn-bg text-hh-warn-text",
	};
}

interface Event {
	id: string;
	title: string;
	description: string;
	startTime: string;
	endTime: string;
	address?: string;
	isOnline: boolean;
}

interface CheckInStatus {
	canCheckIn: boolean;
	isAlreadyCheckedIn: boolean;
	message: string;
	event?: Event;
	statusCode?: string;
}

export default function EventCheckInPage() {
	const params = useParams();
	const pathname = usePathname();
	const searchParams = useSearchParams();
	const router = useRouter();
	const eventId = params.eventId as string;
	const t = useTranslations("events.checkIn");
	const [checkInStatus, setCheckInStatus] = useState<CheckInStatus | null>(
		null,
	);
	const [loading, setLoading] = useState(true);
	const [isCheckingIn, setIsCheckingIn] = useState(false);
	const hasAutoCheckInTriggeredRef = useRef(false);
	const hasAutoLoginRedirectRef = useRef(false);
	const searchString = searchParams.toString();
	const redirectTo = searchString ? `${pathname}?${searchString}` : pathname;

	const fetchCheckInStatus = useCallback(async () => {
		try {
			const response = await fetch(
				`/api/events/${eventId}/checkin/status`,
			);
			if (response.ok) {
				const data = await response.json();
				setCheckInStatus(data.data);
			} else if (response.status === 401) {
				// User is not logged in
				toast.error(t("pleaseLoginFirst"));
				setCheckInStatus({
					canCheckIn: false,
					isAlreadyCheckedIn: false,
					message: t("loginRequiredMessage"),
					statusCode: "LOGIN_REQUIRED",
				});
			} else {
				toast.error(t("errorLoadCheckInStatus"));
			}
		} catch (error) {
			console.error("Error fetching check-in status:", error);
			toast.error(t("errorLoadCheckInStatus"));
		} finally {
			setLoading(false);
		}
	}, [eventId, t]);

	useEffect(() => {
		hasAutoCheckInTriggeredRef.current = false;
		hasAutoLoginRedirectRef.current = false;
		void fetchCheckInStatus();
	}, [fetchCheckInStatus]);

	const handleCheckIn = useCallback(async () => {
		if (!checkInStatus?.canCheckIn || isCheckingIn) {
			return;
		}

		setIsCheckingIn(true);
		try {
			const response = await fetch(`/api/events/${eventId}/checkin`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					eventId: eventId,
				}),
			});

			if (response.ok) {
				toast.success(t("successfullyCheckedIn"));
				// Refresh status
				await fetchCheckInStatus();
			} else {
				const error = await response.json();
				toast.error(error.error || t("checkInError"));
			}
		} catch (error) {
			console.error("Error checking in:", error);
			toast.error(t("checkInError"));
		} finally {
			setIsCheckingIn(false);
		}
	}, [
		checkInStatus?.canCheckIn,
		isCheckingIn,
		eventId,
		t,
		fetchCheckInStatus,
	]);

	const statusMessageLower = checkInStatus?.message?.toLowerCase() ?? "";
	const isLoginRequired = checkInStatus?.statusCode === "LOGIN_REQUIRED";

	const isNotRegistered =
		checkInStatus?.statusCode === "NOT_REGISTERED" ||
		statusMessageLower.includes("not registered");

	const isRegistrationPending =
		checkInStatus?.statusCode === "REGISTRATION_PENDING" ||
		statusMessageLower.includes("not approved");

	useEffect(() => {
		if (!isLoginRequired || hasAutoLoginRedirectRef.current) return;
		hasAutoLoginRedirectRef.current = true;
		router.replace(
			`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`,
		);
	}, [isLoginRequired, redirectTo, router]);

	useEffect(() => {
		if (!checkInStatus?.canCheckIn || checkInStatus.isAlreadyCheckedIn)
			return;
		if (isCheckingIn || hasAutoCheckInTriggeredRef.current) return;
		hasAutoCheckInTriggeredRef.current = true;
		void handleCheckIn();
	}, [
		checkInStatus?.canCheckIn,
		checkInStatus?.isAlreadyCheckedIn,
		isCheckingIn,
		handleCheckIn,
	]);

	if (loading) {
		return (
			<div className={cn(HH_CANVAS, "flex items-center justify-center")}>
				<div className="text-center">
					<div className="mx-auto mb-4 size-8 animate-spin rounded-full border-2 border-hh-line border-t-hh-primary" />
					<p className="text-sm text-hh-muted">
						{t("loadingCheckIn")}
					</p>
				</div>
			</div>
		);
	}

	if (!checkInStatus) {
		return (
			<div className={cn(HH_CANVAS, "flex items-center justify-center")}>
				<div className={cn(HH_CARD_DASHED, "w-full max-w-md px-6")}>
					<p className={cn(HH_SEC_TITLE, "text-hh-orange-d")}>
						{t("error")}
					</p>
					<p className={cn(HH_PAGE_SUB, "mt-2")}>
						{t("unableToLoadCheckIn")}
					</p>
					<Button
						asChild
						variant="outline"
						className={cn(HH_BTN_GHOST, "mt-6 w-full")}
					>
						<Link href="/events">{t("backToEvents")}</Link>
					</Button>
				</div>
			</div>
		);
	}

	const visual = hhCheckInVisual(checkInStatus);

	return (
		<div className={HH_CANVAS}>
			<div className="mx-auto w-full max-w-[640px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
				{checkInStatus.event && (
					<div className="mb-6">
						<p className="text-xs font-bold uppercase tracking-[0.14em] text-hh-primary">
							{t("eventCheckIn")}
						</p>
						<h1
							className={cn(
								HH_PAGE_TITLE,
								"mt-2 line-clamp-2",
								"text-[22px] leading-[1.3] lg:text-[30px] lg:leading-[1.2]",
							)}
						>
							{checkInStatus.event.title}
						</h1>
					</div>
				)}

				<div
					className={cn(
						HH_CARD,
						"flex flex-col items-center gap-4 text-center",
					)}
				>
					<div className={cn(HH_ICON_CIRCLE, visual.circle)}>
						{visual.icon}
					</div>
					<h2 className={HH_SEC_TITLE}>
						{checkInStatus.isAlreadyCheckedIn
							? t("alreadyCheckedIn")
							: checkInStatus.canCheckIn
								? t("readyToCheckIn")
								: isNotRegistered
									? t("notRegisteredTitle")
									: t("cannotCheckIn")}
					</h2>
					<div className="space-y-1">
						<p className={HH_PAGE_SUB}>
							{isNotRegistered
								? t("notRegisteredDescription")
								: checkInStatus.message}
						</p>
						{isRegistrationPending && (
							<p className="text-xs leading-[1.6] text-hh-muted">
								{t("registrationPendingHelp")}
							</p>
						)}
					</div>
				</div>

				<div className="mt-4 flex flex-col gap-4">
					{isNotRegistered && (
						<div className="space-y-3 rounded-[14px] bg-hh-orange-soft p-4">
							<div
								className={cn(
									HH_NOTICE,
									"items-start bg-transparent p-0",
								)}
							>
								<span
									className={cn(
										HH_ICON_CIRCLE,
										"mx-0 size-10 shrink-0 bg-hh-surface text-base",
									)}
									aria-hidden
								>
									📝
								</span>
								<div className="space-y-1">
									<p className="text-sm font-bold text-hh-orange-d">
										{t("notRegisteredTitle")}
									</p>
									<p className="text-[13px] leading-[1.6] text-hh-orange-d">
										{t("notRegisteredGuide")}
									</p>
								</div>
							</div>
							<Button
								asChild
								className="h-[46px] w-full bg-none bg-hh-primary text-hh-white text-sm font-semibold shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
							>
								<Link
									href={`/events/${eventId}?openRegistration=1`}
								>
									{t("goToRegistration")}
								</Link>
							</Button>
							<p className="text-center text-xs leading-[1.6] text-hh-orange-d">
								{t("notRegisteredCtaHint")}
							</p>
						</div>
					)}

					{checkInStatus.event && (
						<div className={cn(HH_CARD_SOFT, "space-y-3")}>
							<h3 className={HH_H3}>{t("eventDetails")}</h3>
							<dl className="grid grid-cols-[auto_1fr] items-baseline gap-x-4 gap-y-1.5">
								<dt className="text-xs text-hh-muted">
									{t("date")}
								</dt>
								<dd className="text-sm font-semibold text-hh-ink tabular-nums">
									{new Date(
										checkInStatus.event.startTime,
									).toLocaleDateString()}
								</dd>
								<dt className="text-xs text-hh-muted">
									{t("time")}
								</dt>
								<dd className="text-sm font-semibold text-hh-ink tabular-nums">
									{new Date(
										checkInStatus.event.startTime,
									).toLocaleTimeString()}{" "}
									-{" "}
									{new Date(
										checkInStatus.event.endTime,
									).toLocaleTimeString()}
								</dd>
								<dt className="text-xs text-hh-muted">
									{t("location")}
								</dt>
								<dd className="text-sm font-semibold text-hh-ink">
									{checkInStatus.event.isOnline
										? t("onlineEvent")
										: checkInStatus.event.address}
								</dd>
							</dl>
						</div>
					)}

					<div className="flex flex-col gap-3">
						{checkInStatus.canCheckIn &&
							!checkInStatus.isAlreadyCheckedIn && (
								<Button
									onClick={handleCheckIn}
									disabled={isCheckingIn}
									size="lg"
									className="h-[46px] w-full bg-none bg-hh-primary text-hh-white text-sm font-semibold shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
								>
									{isCheckingIn
										? t("checkingIn")
										: t("checkInNow")}
								</Button>
							)}

						{!checkInStatus.canCheckIn &&
							!checkInStatus.isAlreadyCheckedIn &&
							isLoginRequired && (
								<Button
									size="lg"
									className="h-[46px] w-full bg-none bg-hh-primary text-hh-white text-sm font-semibold shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
									asChild
								>
									<Link
										href={`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`}
									>
										{t("goToLogin")}
									</Link>
								</Button>
							)}

						<Button
							size="lg"
							variant="outline"
							className={cn(HH_BTN_GHOST, "h-[46px] w-full")}
							asChild
						>
							<Link href={`/events/${eventId}`}>
								{t("viewEventDetails")}
							</Link>
						</Button>

						<Button
							size="lg"
							variant="outline"
							className={cn(
								HH_BTN_GHOST,
								HH_BTN_SM,
								"h-10 w-full",
							)}
							asChild
						>
							<Link href="/events">{t("backToEvents")}</Link>
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}
