"use client";

import {
	HH_BTN,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/account/events/components/huahuo-events";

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
	ArrowPathIcon,
	EllipsisVerticalIcon,
	FlagIcon,
	PencilIcon,
	PlayIcon,
	QrCodeIcon,
	ShareIcon,
	StopIcon,
	TrashIcon,
} from "@heroicons/react/24/outline";
import { useConfirmationAlert } from "@shared/components/ConfirmationAlertProvider";
import { MessageSquare } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";

interface EventManageHeaderProps {
	event: {
		id: string;
		shortId?: string;
		title: string;
		status: string;
	};
	onQRScannerOpen: () => void;
	onEventQRGeneratorOpen: () => void;
	onShareOpen: () => void;
	onRefresh: () => void;
	onDelete: () => void;
	onToggleRegistration: (action: "close" | "open") => void;
	/** DEF-EVENTS-006（B2）：生命周期推进（PUT status，带迁移守卫） */
	onUpdateStatus: (status: string) => void;
}

export function EventManageHeader({
	event,
	onQRScannerOpen,
	onEventQRGeneratorOpen,
	onShareOpen,
	onRefresh,
	onDelete,
	onToggleRegistration,
	onUpdateStatus,
}: EventManageHeaderProps) {
	const t = useTranslations("events.manage");
	const { confirm } = useConfirmationAlert();

	const handleDelete = () => {
		confirm({
			title: "确认删除活动",
			message: `您确定要删除活动"${event.title}"吗？此操作无法撤消，将删除所有相关数据包括报名信息、签到记录等。`,
			confirmLabel: "删除",
			cancelLabel: "取消",
			destructive: true,
			onConfirm: onDelete,
		});
	};

	const handleToggleRegistration = () => {
		const isRegistrationClosed = event.status === "REGISTRATION_CLOSED";
		const action = isRegistrationClosed ? "open" : "close";
		const actionText = isRegistrationClosed ? "开启" : "关闭";

		confirm({
			title: `确认${actionText}报名`,
			message: `您确定要${actionText}活动"${event.title}"的报名吗？${!isRegistrationClosed ? "关闭后用户将无法继续报名。" : "开启后用户可以继续报名。"}`,
			confirmLabel: actionText,
			cancelLabel: "取消",
			destructive: !isRegistrationClosed,
			onConfirm: () => onToggleRegistration(action),
		});
	};

	// DEF-EVENTS-006（B2）：生命周期推进按钮——按当前状态出可用动作。
	// 合法迁移（与后端 PUT /api/events/:id 守卫同矩阵）：
	// PUBLISHED/REGISTRATION_CLOSED → ONGOING（开始活动）
	// ONGOING → COMPLETED（结束活动）
	// PUBLISHED/REGISTRATION_CLOSED/ONGOING → CANCELLED（取消活动）
	const canStartEvent =
		event.status === "PUBLISHED" || event.status === "REGISTRATION_CLOSED";
	const canCompleteEvent = event.status === "ONGOING";
	const canCancelEvent = [
		"PUBLISHED",
		"REGISTRATION_CLOSED",
		"ONGOING",
	].includes(event.status);
	const canToggleRegistration =
		event.status === "PUBLISHED" || event.status === "REGISTRATION_CLOSED";

	const confirmStatusChange = (
		nextStatus: string,
		title: string,
		message: string,
		confirmLabel: string,
		destructive = false,
	) => {
		confirm({
			title,
			message,
			confirmLabel,
			cancelLabel: "取消",
			destructive,
			onConfirm: () => onUpdateStatus(nextStatus),
		});
	};

	const handleStartEvent = () =>
		confirmStatusChange(
			"ONGOING",
			"确认开始活动",
			`您确定要将活动"${event.title}"标记为进行中吗？`,
			"开始活动",
		);
	const handleCompleteEvent = () =>
		confirmStatusChange(
			"COMPLETED",
			"确认结束活动",
			`您确定要结束活动"${event.title}"吗？结束后活动进入已完成状态，不再可推进。`,
			"结束活动",
		);
	const handleCancelEvent = () =>
		confirmStatusChange(
			"CANCELLED",
			"确认取消活动",
			`您确定要取消活动"${event.title}"吗？已报名用户将收到取消通知，此操作不可撤消。`,
			"取消活动",
			true,
		);

	return (
		<div className="mb-5 md:mb-8">
			<div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
				<div className="flex-1 min-w-0">
					<h1 className={cn(HH_PAGE_TITLE, "break-words")}>
						{event.title}
					</h1>
					<p className={cn(HH_PAGE_SUB, "md:mt-2")}>
						{t("manageEvent")}
					</p>
				</div>
				<div className="flex flex-col gap-2 md:shrink-0">
					{/* Mobile layout: simplified with dropdown */}
					<div className="grid grid-cols-[1.15fr_1fr_auto] items-center gap-2 rounded-[14px] bg-hh-fill p-1.5 lg:hidden">
						<Button
							size="sm"
							onClick={onEventQRGeneratorOpen}
							className={cn(
								HH_BTN_PRIMARY,
								"h-9 touch-manipulation",
							)}
						>
							<QrCodeIcon className="w-4 h-4 mr-1" />
							签到二维码
						</Button>
						<Button
							variant="secondary"
							size="sm"
							asChild
							className={cn(
								HH_BTN_GHOST,
								"h-9 touch-manipulation shadow-none",
							)}
						>
							<Link
								href={`/events/${event.shortId || event.id}/edit`}
							>
								<PencilIcon className="w-4 h-4 mr-1" />
								编辑
							</Link>
						</Button>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="outline"
									size="icon"
									className={cn(
										HH_BTN_GHOST,
										"h-9 w-9 touch-manipulation",
									)}
								>
									<EllipsisVerticalIcon className="w-5 h-5" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="w-52">
								<DropdownMenuItem onClick={onRefresh}>
									<ArrowPathIcon className="w-4 h-4 mr-2" />
									{t("refresh")}
								</DropdownMenuItem>
								<DropdownMenuItem onClick={onShareOpen}>
									<ShareIcon className="w-4 h-4 mr-2" />
									{t("share")}
								</DropdownMenuItem>
								<DropdownMenuItem onClick={onQRScannerOpen}>
									<QrCodeIcon className="w-4 h-4 mr-2" />
									扫码签到
								</DropdownMenuItem>
								<DropdownMenuItem
									onClick={onEventQRGeneratorOpen}
								>
									<QrCodeIcon className="w-4 h-4 mr-2" />
									{t("eventQRCode")}
								</DropdownMenuItem>
								<DropdownMenuItem asChild>
									<Link
										href={`/events/${event.shortId || event.id}`}
									>
										{t("viewPublicPage")}
									</Link>
								</DropdownMenuItem>
								<DropdownMenuSeparator />
								{canToggleRegistration && (
									<DropdownMenuItem
										onClick={handleToggleRegistration}
									>
										{event.status ===
										"REGISTRATION_CLOSED" ? (
											<>
												<PlayIcon className="w-4 h-4 mr-2" />
												开启报名
											</>
										) : (
											<>
												<StopIcon className="w-4 h-4 mr-2" />
												停止报名
											</>
										)}
									</DropdownMenuItem>
								)}
								{canStartEvent && (
									<DropdownMenuItem
										onClick={handleStartEvent}
									>
										<PlayIcon className="w-4 h-4 mr-2" />
										开始活动
									</DropdownMenuItem>
								)}
								{canCompleteEvent && (
									<DropdownMenuItem
										onClick={handleCompleteEvent}
									>
										<FlagIcon className="w-4 h-4 mr-2" />
										结束活动
									</DropdownMenuItem>
								)}
								{canCancelEvent && (
									<DropdownMenuItem
										onClick={handleCancelEvent}
										className="text-hh-orange-d focus:text-hh-orange-d"
									>
										<StopIcon className="w-4 h-4 mr-2" />
										取消活动
									</DropdownMenuItem>
								)}
								<DropdownMenuSeparator />
								<DropdownMenuItem
									onClick={handleDelete}
									className="text-hh-orange-d focus:text-hh-orange-d"
								>
									<TrashIcon className="w-4 h-4 mr-2" />
									删除活动
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>

					{/* Desktop layout: two rows */}
					<div className="hidden lg:flex flex-col items-end gap-2">
						{/* First row: refresh, share, QR codes */}
						<div className="flex flex-wrap justify-end gap-2">
							<Button
								size="sm"
								onClick={onEventQRGeneratorOpen}
								className={cn(HH_BTN_PRIMARY, "h-9 px-3")}
							>
								<QrCodeIcon className="w-4 h-4" />
								<span>签到二维码</span>
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={onRefresh}
								className={cn(HH_BTN_GHOST, "h-9 px-3")}
							>
								<ArrowPathIcon className="w-4 h-4" />
								<span>{t("refresh")}</span>
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={onShareOpen}
								className={cn(HH_BTN_GHOST, "h-9 px-3")}
							>
								<ShareIcon className="w-4 h-4" />
								<span>{t("share")}</span>
							</Button>
							<Button
								variant="outline"
								size="sm"
								onClick={onQRScannerOpen}
								className={cn(HH_BTN_GHOST, "h-9 px-3")}
							>
								<QrCodeIcon className="w-4 h-4" />
								<span>{t("scanUserQR")}</span>
							</Button>
						</div>

						{/* Second row: lifecycle + registration controls, notifications, view, edit, delete */}
						<div className="flex flex-wrap justify-end gap-2">
							{/* DEF-EVENTS-006（B2）：生命周期推进（开始/结束/取消，带确认） */}
							{canToggleRegistration && (
								<Button
									variant={
										event.status === "REGISTRATION_CLOSED"
											? "outline"
											: "destructive"
									}
									size="sm"
									onClick={handleToggleRegistration}
									className={cn(
										HH_BTN,
										HH_BTN_DANGER,
										"h-9 px-3",
									)}
								>
									{event.status === "REGISTRATION_CLOSED" ? (
										<PlayIcon className="w-4 h-4" />
									) : (
										<StopIcon className="w-4 h-4" />
									)}
									<span>
										{event.status === "REGISTRATION_CLOSED"
											? "开启报名"
											: "停止报名"}
									</span>
								</Button>
							)}
							{canStartEvent && (
								<Button
									variant="outline"
									size="sm"
									onClick={handleStartEvent}
									className={cn(HH_BTN_GHOST, "h-9 px-3")}
								>
									<PlayIcon className="w-4 h-4" />
									<span>开始活动</span>
								</Button>
							)}
							{canCompleteEvent && (
								<Button
									variant="outline"
									size="sm"
									onClick={handleCompleteEvent}
									className={cn(HH_BTN_GHOST, "h-9 px-3")}
								>
									<FlagIcon className="w-4 h-4" />
									<span>结束活动</span>
								</Button>
							)}
							{canCancelEvent && (
								<Button
									variant="destructive"
									size="sm"
									onClick={handleCancelEvent}
									className={cn(
										HH_BTN,
										HH_BTN_DANGER,
										"h-9 px-3",
									)}
								>
									<StopIcon className="w-4 h-4" />
									<span>取消活动</span>
								</Button>
							)}
							{/* 暂时隐藏发送通知按钮 */}
							{false && (
								<Button
									variant="outline"
									size="sm"
									asChild
									className={cn(HH_BTN_GHOST, "h-9 px-3")}
								>
									<Link
										href={`/events/${event.shortId || event.id}/communications`}
									>
										<MessageSquare className="w-4 h-4" />
										<span>发送通知</span>
									</Link>
								</Button>
							)}
							<Button
								variant="outline"
								size="sm"
								asChild
								className={cn(HH_BTN_GHOST, "h-9 px-3")}
							>
								<Link
									href={`/events/${event.shortId || event.id}`}
								>
									<span>{t("viewPublicPage")}</span>
								</Link>
							</Button>
							<Button
								size="sm"
								asChild
								className={cn(HH_BTN_PRIMARY, "h-9 px-3")}
							>
								<Link
									href={`/events/${event.shortId || event.id}/edit`}
								>
									<PencilIcon className="w-4 h-4 mr-2" />
									<span>{t("editEvent")}</span>
								</Link>
							</Button>
							<Button
								variant="destructive"
								size="sm"
								onClick={handleDelete}
								className={cn(
									HH_BTN,
									HH_BTN_DANGER,
									"h-9 px-3",
								)}
							>
								<TrashIcon className="w-4 h-4" />
								<span>删除活动</span>
							</Button>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
