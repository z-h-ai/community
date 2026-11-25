"use client";

import { format } from "date-fns";
import { enUS, zhCN } from "date-fns/locale";
import {
	Bookmark,
	Calendar,
	Contact,
	Heart,
	Info,
	LayoutDashboard,
	MapPin,
	MessageSquare,
	Monitor,
	MoreHorizontal,
	QrCode,
	ScanLine,
	Share2,
	Timer,
	Trophy,
} from "lucide-react";

import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import {
	getSubmissionDeadline,
	isSubmissionDeadlinePassed,
} from "@/features/event-submissions/utils/submission-deadline";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import {
	HH_BTN_GHOST,
	HH_BTN_GHOST_SM,
	HH_BTN_ICON_SM,
	HH_BTN_PRIMARY,
	HH_CARD,
} from "../hh-style";
import type { EventData } from "./types";

interface EventActionSidebarProps {
	event: EventData;
	locale: string;
	registerLabel: string;
	onRegister: () => void;
	onSubmitWork?: () => void;
	showWorksButton?: boolean;
	canCancel: boolean;
	onCancel: () => void;
	onShare: () => void;
	onToggleBookmark: () => void;
	onToggleLike: () => void;
	isBookmarked?: boolean;
	isLiked?: boolean;
	likeCount?: number;
	registerDisabled?: boolean;
	isEventAdmin?: boolean;
	eventId?: string;
	onContact?: () => void;
	onFeedback?: () => void;
	onShowSuccessInfo?: () => void;
	onShowQR?: () => void;
	canContact?: boolean;
	canFeedback?: boolean;
	canShowQr?: boolean;
	hasImportantInfo?: boolean;
}

function formatDateRange(start: string, end: string, locale: string) {
	const s = new Date(start);
	const e = new Date(end);
	const loc = locale === "zh" ? zhCN : enUS;
	if (locale === "zh") {
		return `${format(s, "M月d日 HH:mm", { locale: loc })} – ${format(e, "M月d日 HH:mm", { locale: loc })}`;
	}
	return `${format(s, "MMM d, HH:mm", { locale: loc })} – ${format(e, "MMM d, HH:mm", { locale: loc })}`;
}

export function EventActionSidebar({
	event,
	locale,
	registerLabel,
	onRegister,
	onSubmitWork,
	showWorksButton,
	canCancel,
	onCancel,
	onShare,
	onToggleBookmark,
	onToggleLike,
	isBookmarked,
	isLiked,
	registerDisabled,
	isEventAdmin,
	eventId,
	onContact,
	onFeedback,
	onShowSuccessInfo,
	onShowQR,
	canContact,
	canFeedback,
	canShowQr,
	hasImportantInfo,
}: EventActionSidebarProps) {
	// 报名进度（值表 §10.9 .progress/.num，event.js:50 rail 口径）：
	// num 30px/800 en 剩余名额 + 6px fill 槽橙填充；不限席时不渲染
	const participantCount =
		(event.registrations ?? []).filter((reg) => reg.status === "APPROVED")
			.length ||
		event.approvedRegistrationCount ||
		0;
	const hasSeats = typeof event.maxAttendees === "number";
	const seatsLeft = hasSeats
		? Math.max(0, (event.maxAttendees ?? 0) - participantCount)
		: null;
	const progressPct = hasSeats
		? Math.min(
				100,
				Math.round(
					(participantCount / (event.maxAttendees ?? 1)) * 100,
				),
			)
		: 0;
	// DEF-EVENTS-021（B4）：投稿截止时间前端感知——有投稿能力且配置了截止
	// 时间时在信息区直出（截止前显示时间，截止后显示「已截止」），
	// 服务端投稿门（projectSubmissionDeadline）同源字段，仅提示不改闸。
	const submissionDeadline = getSubmissionDeadline(event);
	const submissionDeadlinePassed = isSubmissionDeadlinePassed(event);
	const showSubmissionDeadline =
		isEventSubmissionsEnabled(event as any) && Boolean(submissionDeadline);

	return (
		<div className="flex flex-col gap-4">
			<div className={`p-5 ${HH_CARD}`}>
				{/* 时间 & 地点 */}
				<div className="mb-4 space-y-3">
					<div className="flex items-start gap-2.5">
						<Calendar className="mt-0.5 h-4 w-4 shrink-0 text-hh-orange-d" />
						<div className="text-sm leading-[1.6] text-hh-ink">
							{formatDateRange(
								event.startTime,
								event.endTime,
								locale,
							)}
						</div>
					</div>
					<div className="flex items-start gap-2.5">
						{event.isOnline ? (
							<Monitor className="mt-0.5 h-4 w-4 shrink-0 text-hh-orange-d" />
						) : (
							<MapPin className="mt-0.5 h-4 w-4 shrink-0 text-hh-orange-d" />
						)}
						<div className="text-sm leading-[1.6] text-hh-ink">
							{event.isOnline
								? "线上活动"
								: event.address || "地点待定"}
						</div>
					</div>
					{showSubmissionDeadline ? (
						<div className="flex items-start gap-2.5">
							<Timer className="mt-0.5 h-4 w-4 shrink-0 text-hh-orange-d" />
							<div
								className={`text-sm leading-[1.6] ${submissionDeadlinePassed ? "text-hh-muted" : "text-hh-ink"}`}
							>
								投稿截止：
								{submissionDeadlinePassed
									? "已截止"
									: format(
											submissionDeadline as Date,
											"M月d日 HH:mm",
											{
												locale:
													locale === "zh"
														? zhCN
														: enUS,
											},
										)}
							</div>
						</div>
					) : null}
				</div>

				<div className="h-px bg-hh-line" />

				{hasSeats ? (
					<div className="mt-4">
						<div className="flex items-baseline gap-1.5">
							<span className="font-brand text-[30px] leading-[1.1] font-extrabold text-hh-ink">
								{seatsLeft}
							</span>
							<span className="text-[13px] text-hh-muted">
								个名额 · 已有 {participantCount} 人报名
							</span>
						</div>
						{/* .progress：6px 槽 fill 底、内条 orange（style.css:94-95） */}
						<div className="mt-2.5 h-1.5 overflow-hidden rounded-[6px] bg-hh-fill">
							<span
								className="block h-full rounded-[6px] bg-hh-orange transition-[width] duration-500"
								style={{ width: `${progressPct}%` }}
							/>
						</div>
					</div>
				) : null}

				{/* 报名区 */}
				<div className="mt-4 space-y-2.5">
					<Button
						variant="ghost"
						className={`${HH_BTN_PRIMARY} w-full`}
						onClick={onRegister}
						disabled={registerDisabled}
					>
						{registerLabel}
					</Button>

					{showWorksButton ? (
						<Button
							variant="ghost"
							className={`${HH_BTN_GHOST} w-full`}
							onClick={() => {
								if (onSubmitWork) {
									onSubmitWork();
									return;
								}
								window.location.assign(
									`/events/${event.shortId || event.id}/submissions`,
								);
							}}
						>
							提交/修改作品
						</Button>
					) : null}
				</div>

				<div className="my-4 h-px bg-hh-line" />

				<div className="flex items-center justify-between">
					<div className="flex items-center gap-0.5">
						<Button
							variant="ghost"
							size="icon"
							className={HH_BTN_ICON_SM}
							onClick={onToggleLike}
						>
							<Heart
								className={cn(
									"h-4 w-4",
									isLiked && "fill-current text-hh-orange-d",
								)}
							/>
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className={HH_BTN_ICON_SM}
							onClick={onToggleBookmark}
						>
							<Bookmark
								className={cn(
									"h-4 w-4",
									isBookmarked && "fill-current text-hh-ink",
								)}
							/>
						</Button>
						<Button
							variant="ghost"
							size="icon"
							className={HH_BTN_ICON_SM}
							onClick={onShare}
						>
							<Share2 className="h-4 w-4" />
						</Button>
					</div>

					<DropdownMenu>
						<DropdownMenuTrigger asChild>
							<Button
								variant="ghost"
								size="icon"
								className={HH_BTN_ICON_SM}
							>
								<MoreHorizontal className="h-4 w-4" />
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent align="end" className="w-52">
							{/* DEF-EVENTS-028（B3）：桌面侧栏补签到二维码入口——
								APPROVED 报名用户一键打开既有 QRGenerator 弹窗，
								与移动 MobileCTA moreActions 同口径 */}
							{canShowQr && onShowQR ? (
								<DropdownMenuItem onClick={onShowQR}>
									<QrCode className="mr-2 h-4 w-4" />
									签到二维码
								</DropdownMenuItem>
							) : null}
							{isEventAdmin ? (
								<DropdownMenuItem
									onClick={() =>
										window.location.assign(
											`/events/${eventId || event.id}/manage?scan=1`,
										)
									}
								>
									<ScanLine className="mr-2 h-4 w-4" />
									扫码验票
								</DropdownMenuItem>
							) : null}
							{hasImportantInfo && onShowSuccessInfo ? (
								<DropdownMenuItem onClick={onShowSuccessInfo}>
									<Info className="mr-2 h-4 w-4" />
									查看须知
								</DropdownMenuItem>
							) : null}
							{canContact && onContact ? (
								<DropdownMenuItem onClick={onContact}>
									<Contact className="mr-2 h-4 w-4" />
									联系主办方
								</DropdownMenuItem>
							) : null}
							{canFeedback && onFeedback ? (
								<DropdownMenuItem onClick={onFeedback}>
									<MessageSquare className="mr-2 h-4 w-4" />
									提交反馈
								</DropdownMenuItem>
							) : null}
							{canCancel ? (
								<>
									<DropdownMenuSeparator />
									<DropdownMenuItem
										onClick={onCancel}
										className="text-destructive"
									>
										取消报名
									</DropdownMenuItem>
								</>
							) : null}
						</DropdownMenuContent>
					</DropdownMenu>
				</div>
			</div>

			{isEventAdmin ? (
				<div className={`p-4 ${HH_CARD}`}>
					<h4 className="mb-2.5 text-[12px] font-bold tracking-[0.14em] text-hh-orange-d uppercase">
						Management
					</h4>
					<div className="grid grid-cols-2 gap-2">
						<Button
							variant="ghost"
							size="sm"
							asChild
							className={`${HH_BTN_GHOST_SM} w-full`}
						>
							<a href={`/events/${eventId || event.id}/manage`}>
								<LayoutDashboard className="mr-1 h-3.5 w-3.5" />
								后台管理
							</a>
						</Button>
						<Button
							variant="ghost"
							size="sm"
							asChild
							className={`${HH_BTN_GHOST_SM} w-full`}
						>
							<a
								href={`/events/${eventId || event.id}/awards-ceremony`}
							>
								<Trophy className="mr-1 h-3.5 w-3.5" />
								颁奖模式
							</a>
						</Button>
					</div>
				</div>
			) : null}
		</div>
	);
}
