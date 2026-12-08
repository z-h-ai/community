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

import { manageStatusBadge } from "@/modules/account/events/utils/manage-status-badge";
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
	PencilIcon,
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
		startTime: string;
		endTime: string;
	};
	onQRScannerOpen: () => void;
	onEventQRGeneratorOpen: () => void;
	onShareOpen: () => void;
	onRefresh: () => void;
	onDelete: () => void;
	/** DEF-EVENTS-006（B2）：生命周期推进（PUT status，带迁移守卫）；HH-ITER-R1-A1 后仅剩「取消活动」入口 */
	onUpdateStatus: (status: string) => void;
}

export function EventManageHeader({
	event,
	onQRScannerOpen,
	onEventQRGeneratorOpen,
	onShareOpen,
	onRefresh,
	onDelete,
	onUpdateStatus,
}: EventManageHeaderProps) {
	const t = useTranslations("events.manage");
	const { confirm } = useConfirmationAlert();

	// HH-ITER-R2-B1：取消/删除两步走——删除入口仅 DRAFT/CANCELLED 可见
	//（与服务端 DELETE 状态闸同口径），确认文案按两语义区分。
	const canDeleteEvent = ["DRAFT", "CANCELLED"].includes(event.status);

	const handleDelete = () => {
		confirm({
			title: "确认彻底删除",
			message:
				event.status === "DRAFT"
					? `您确定要删除草稿"${event.title}"吗？草稿将被永久删除，不可恢复。`
					: `您确定要彻底删除"${event.title}"吗？将永久删除该活动的全部数据（报名、签到、作品、订单），不可恢复。已取消的活动才会显示此按钮。`,
			confirmLabel: "彻底删除",
			cancelLabel: "取消",
			destructive: true,
			onConfirm: onDelete,
		});
	};

	// HH-ITER-R1-A1：状态徽章改时间推导口径（进行中/已结束/未开始；
	// DRAFT/CANCELLED 人工终态优先）——「开始/结束/停止报名」手动按钮下线，
	// 存储状态只由发布/取消写入，展示层不再依赖存储态。
	const statusBadge = manageStatusBadge({
		status: event.status,
		startTime: event.startTime,
		endTime: event.endTime,
	});

	// DEF-EVENTS-006（B2）：生命周期推进——HH-ITER-R1-A1 后仅保留「取消活动」
	//（人工决策不可自动）；开始/结束由时间推导接管。
	const canCancelEvent = [
		"PUBLISHED",
		"REGISTRATION_CLOSED",
		"ONGOING",
	].includes(event.status);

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

	const handleCancelEvent = () =>
		confirmStatusChange(
			"CANCELLED",
			"确认取消活动",
			`取消后活动"${event.title}"立即下架，报名者将收到取消通知。所有报名、签到、作品记录将保留，可随时回看。此操作不可撤消。`,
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
								{canCancelEvent && (
									<DropdownMenuItem
										onClick={handleCancelEvent}
										className="text-hh-orange-d focus:text-hh-orange-d"
									>
										<StopIcon className="w-4 h-4 mr-2" />
										取消活动
									</DropdownMenuItem>
								)}
								{canDeleteEvent && (
									<>
										<DropdownMenuSeparator />
										<DropdownMenuItem
											onClick={handleDelete}
											className="text-hh-orange-d focus:text-hh-orange-d"
										>
											<TrashIcon className="w-4 h-4 mr-2" />
											删除活动
										</DropdownMenuItem>
									</>
								)}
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

						{/* Second row: status badge, lifecycle (cancel), notifications, view, edit, delete */}
						<div className="flex flex-wrap justify-end gap-2">
							{/* HH-ITER-R1-A1：状态徽章按时间推导（进行中/已结束/未开始；草稿/已取消人工态优先） */}
							<span
								className={cn(
									"inline-flex h-9 items-center rounded-full px-3 text-xs font-semibold whitespace-nowrap",
									statusBadge.className,
								)}
								data-testid="manage-status-badge"
							>
								{statusBadge.label}
							</span>
							{/* DEF-EVENTS-006（B2）：生命周期推进——仅保留取消（人工决策）；开始/结束由时间推导接管 */}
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
							{canDeleteEvent ? (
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
							) : (
								// HH-ITER-R2-B1：非可删态不再出现删除入口，
								// 原位说明两步语义（先取消 → 再删除）
								<span
									className="inline-flex h-9 items-center rounded-full bg-hh-fill px-3 text-xs text-hh-muted"
									data-testid="delete-gated-note"
								>
									已发布活动请先取消后再删除
								</span>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
