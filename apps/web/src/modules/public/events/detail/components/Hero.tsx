"use client";

import {
	ArrowLeft,
	Bookmark,
	Contact,
	Heart,
	Info,
	LayoutDashboard,
	MessageSquare,
	MoreHorizontal,
	ScanLine,
	Share2,
	Trophy,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { HH_BTN_ICON_SM, HH_GLASS_PANEL } from "../hh-style";
import { ManagementButton } from "./ManagementButton";
import type { EventData } from "./types";

interface HeroProps {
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
	canContact?: boolean;
	canFeedback?: boolean;
	hasImportantInfo?: boolean;
	onViewParticipants?: () => void;
}

export function Hero({
	event,
	canCancel,
	onCancel,
	onShare,
	onToggleBookmark,
	onToggleLike,
	isBookmarked,
	isLiked,
	likeCount,
	isEventAdmin,
	eventId,
	onContact,
	onFeedback,
	onShowSuccessInfo,
	canContact,
	canFeedback,
	hasImportantInfo,
}: HeroProps) {
	const t = useTranslations();

	return (
		<nav
			className={`${HH_GLASS_PANEL} spring-press sticky top-0 z-50 mx-3 mt-3 flex h-14 items-center justify-between rounded-[24px] px-4 lg:mx-auto lg:max-w-[1120px] lg:px-5`}
		>
			<div className="flex items-center gap-3">
				<Link
					href="/events"
					className="spring-press flex h-9 w-9 items-center justify-center rounded-full bg-hh-fill text-hh-ink transition-colors duration-200 ease-hh hover:bg-hh-orange-soft hover:text-hh-orange-d"
					aria-label={t("events.backToEventsList")}
				>
					<ArrowLeft className="h-4 w-4" />
				</Link>
				<span className="max-w-[180px] truncate font-brand text-sm font-bold text-hh-ink sm:max-w-xs lg:text-base">
					{event.title}
				</span>
			</div>

			<div className="flex items-center gap-1">
				{/* Desktop: Admin buttons */}
				{isEventAdmin ? (
					<>
						<Button
							asChild
							variant="ghost"
							size="sm"
							className="hidden sm:inline-flex lg:hidden"
						>
							<a
								href={`/events/${eventId || event.id}/awards-ceremony`}
							>
								颁奖墙
							</a>
						</Button>
						<ManagementButton
							eventId={eventId || event.id}
							isEventAdmin
							variant="ghost"
							size="sm"
							className="hidden sm:inline-flex lg:hidden"
						/>
					</>
				) : null}

				{/* Desktop: Full action buttons */}
				<div className="hidden lg:flex lg:items-center lg:gap-1">
					<Button
						variant="ghost"
						size="sm"
						className="!h-9 !rounded-full !px-3 !text-xs !font-semibold !text-hh-muted hover:!bg-hh-fill hover:!text-hh-ink"
						onClick={onToggleLike}
					>
						<Heart
							className={cn(
								"h-3.5 w-3.5",
								isLiked && "fill-current text-hh-orange-d",
							)}
						/>
						<span>
							{typeof likeCount === "number"
								? likeCount
								: t("common.like")}
						</span>
					</Button>
					<Button
						variant="ghost"
						size="sm"
						className="!h-9 !rounded-full !px-3 !text-xs !font-semibold !text-hh-muted hover:!bg-hh-fill hover:!text-hh-ink"
						onClick={onToggleBookmark}
					>
						<Bookmark
							className={cn(
								"h-3.5 w-3.5",
								isBookmarked && "fill-current text-hh-ink",
							)}
						/>
						<span>{t("common.save")}</span>
					</Button>
					<Button
						variant="ghost"
						size="sm"
						className="!h-9 !rounded-full !px-3 !text-xs !font-semibold !text-hh-muted hover:!bg-hh-fill hover:!text-hh-ink"
						onClick={onShare}
					>
						<Share2 className="h-3.5 w-3.5" />
						<span>{t("common.share")}</span>
					</Button>

					{/* Desktop: More menu */}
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
							{isEventAdmin ? (
								<>
									{/* DEF-EVENTS-016（B3）：≥lg 桌面顶栏补颁奖墙/活动管理
										入口——Hero 快捷按钮为 hidden sm:inline-flex lg:hidden
										（仅 [sm,lg) 可见），≥lg 此前只剩「扫码验票」，顶栏管理
										动线断；桌面主入口仍是右栏 Management 卡（后台管理/颁奖
										模式），本项为顶栏口径对齐 */}
									<DropdownMenuItem
										onClick={() =>
											window.location.assign(
												`/events/${eventId || event.id}/manage`,
											)
										}
									>
										<LayoutDashboard className="mr-2 h-4 w-4" />
										活动管理
									</DropdownMenuItem>
									<DropdownMenuItem
										onClick={() =>
											window.location.assign(
												`/events/${eventId || event.id}/awards-ceremony`,
											)
										}
									>
										<Trophy className="mr-2 h-4 w-4" />
										颁奖墙
									</DropdownMenuItem>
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
								</>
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

				{/* Mobile: Compact icon buttons - only like and bookmark, rest in bottom CTA */}
				<div className="flex items-center gap-0.5 lg:hidden">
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
				</div>
			</div>
		</nav>
	);
}
