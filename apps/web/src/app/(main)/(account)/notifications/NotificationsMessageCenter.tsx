"use client";

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	BellIcon,
	CheckIcon,
	ChevronDownIcon,
	ChevronUpIcon,
	Clock3Icon,
	HeartIcon,
	MailIcon,
	MegaphoneIcon,
	MessageCircleIcon,
	MoreVerticalIcon,
	ShieldIcon,
	SlidersHorizontalIcon,
	StarIcon,
	TicketIcon,
	TrashIcon,
	UserPlusIcon,
	UsersIcon,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { NotificationActions } from "./NotificationActions";

/**
 * P047 页内消息中心 · 花火化（工单 IMPL-R1-08，取值
 * docs/design-system/rules/huahuo-derived-v1.md）
 *
 * - 分类标签：§10.4 `.seg` 语言（surface 底胶囊容器、选中 ink 底白字、未读计数
 *   弱化小字），分 tab 未读计数逻辑零变化。
 * - 列表容器：§10.2 `.gcard` 语言（去内距 + 24px 圆角裁切）+ 行下边 1px line；
 *   未读行底 --fill（§1.3 顶栏项当前语言）、未读点用主橙（D-7，旧 blue-500 零保留）。
 * - 优先级标签：§10.5 `.tag` 三色映射——URGENT→orange-soft/orange-d + 橙边（D-7
 *   错误橙，旧 destructive 红零保留）、HIGH→`.tag.warn`（#FFF4D6/#8A6400）、
 *   NORMAL→surface+line、LOW→fill/muted。
 * - 图标位：未读 = ink 底白字（§10.5 `.tag.ink`/`.pill.on` 语言）、已读 = fill 底
 *   muted 字。
 * - 「全部已读」主操作：`.btn-primary` 橙胶囊（旧 brand 渐变 pill 零保留）。
 * - 空态（无通知/暂无未读）：§10.2 `.card.dashed` 空态容器（页内实现，共享
 *   EmptyState 组件不在本单白名单，其他消费方维持原状，依赖已登记）。
 * - 行为零变化：分组/未读计数/标记已读/删除/关联跳转（actionUrl 内外链分流）逻辑
 *   全部原样，仅视觉迁移。
 */

/** 值表 §10.4 `.seg`：容器 + 触发器（选中 ink 底白字，C-05 selected=ink） */
const HH_TABS_LIST =
	"flex gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh no-scrollbar";
const HH_TABS_TRIGGER =
	"h-8 flex-none rounded-full border-transparent px-4 text-sm font-bold text-hh-muted shadow-none transition-[background,color,box-shadow] duration-200 md:px-3 md:text-xs data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none hover:bg-hh-fill hover:text-hh-ink data-[state=active]:hover:bg-hh-selected";

/** 值表 §10.2 `.gcard` 语言：去内距 + 圆角裁切（通知列表壳） */
const HH_LIST_SHELL =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh divide-y divide-hh-line";

/** 值表 §10.2 `.card.dashed`：空态标准容器（虚线 + 居中 + padding 40px 24px） */
const HH_EMPTY_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.1 `.btn-primary`：40px 橙胶囊（全部已读主操作） */
const HH_BTN_MARK_ALL =
	"h-8 gap-1.5 rounded-full border-transparent bg-none bg-hh-orange px-3.5 text-[13px] font-semibold text-hh-white shadow-hh-primary hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)]";

/** 值表 §10.1 `.btn` 32px 圆形图标位（行内已读/更多） */
const HH_BTN_ICON_SM =
	"size-6 rounded-full border-transparent bg-transparent text-hh-muted shadow-none hover:bg-hh-fill hover:text-hh-ink";

/** 值表 §10.5 `.tag` 基类（优先级标签统一胶囊语言） */
const HH_PRIORITY_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full border px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 三色映射 + D-7（零红：URGENT 走错误橙，非 destructive） */
const getPriorityTone = (priority: string) => {
	const colorMap: Record<string, string> = {
		LOW: "border-transparent bg-hh-fill text-hh-muted",
		NORMAL: "border-hh-line bg-hh-surface text-hh-ink",
		HIGH: "border-transparent bg-hh-warn-bg text-hh-warn-text",
		URGENT: "border-hh-orange bg-hh-orange-soft text-hh-orange-d",
	};
	return colorMap[priority] || colorMap.NORMAL;
};

const getPriorityLabel = (priority: string) => {
	const labelMap: Record<string, string> = {
		LOW: "低",
		NORMAL: "普通",
		HIGH: "高",
		URGENT: "紧急",
	};
	return labelMap[priority] || priority;
};

const getNotificationIcon = (type: string) => {
	const iconMap: Record<
		string,
		React.ComponentType<{ className?: string }>
	> = {
		PROJECT_COMMENT: MessageCircleIcon,
		PROJECT_LIKE: HeartIcon,
		ORGANIZATION_MEMBER_APPLICATION: UsersIcon,
		ORGANIZATION_APPLICATION_RESULT: CheckIcon,
		EVENT_REGISTRATION_RESULT: TicketIcon,
		EVENT_TIME_CHANGE: Clock3Icon,
		EVENT_REMINDER: BellIcon,
		ACCOUNT_SECURITY: ShieldIcon,
		SYSTEM_ANNOUNCEMENT: MegaphoneIcon,
		USER_BOOKMARKED: StarIcon,
		USER_FOLLOWED: UserPlusIcon,
		USER_LIKED: HeartIcon,
		PRIVATE_MESSAGE: MailIcon,
	};

	const Icon = iconMap[type] || BellIcon;
	return <Icon className="h-4 w-4" />;
};

interface NotificationUser {
	id: string;
	name: string;
	image: string | null;
	username: string | null;
}

interface NotificationItem {
	id: string;
	type: string;
	title: string;
	content: string;
	read: boolean;
	readAt: string | null;
	actionUrl: string | null;
	priority: string;
	createdAt: string;
	relatedUser: NotificationUser | null;
}

interface NotificationsMessageCenterProps {
	userId: string;
	notifications: NotificationItem[];
	unreadCount: number;
}

type NotificationTab = "notice" | "interaction" | "system";

const INTERACTION_TYPES = new Set<string>([
	"PROJECT_COMMENT",
	"PROJECT_LIKE",
	"USER_BOOKMARKED",
	"USER_FOLLOWED",
	"USER_LIKED",
	"PRIVATE_MESSAGE",
	"PROFILE_VIEW_MILESTONE",
]);

const SYSTEM_TYPES = new Set<string>([
	"ACCOUNT_SECURITY",
	"ACCOUNT_BANNED",
	"SYSTEM_ANNOUNCEMENT",
	"ACHIEVEMENT_UNLOCKED",
	"DAILY_REWARD",
	"ORGANIZATION_APPLICATION_RESULT",
	"EVENT_REGISTRATION_RESULT",
]);

const getTabByType = (type: string): NotificationTab => {
	if (INTERACTION_TYPES.has(type)) {
		return "interaction";
	}
	if (SYSTEM_TYPES.has(type)) {
		return "system";
	}
	return "notice";
};

export function NotificationsMessageCenter({
	userId,
	notifications,
	unreadCount,
}: NotificationsMessageCenterProps) {
	const groupedNotifications = useMemo(
		() =>
			notifications.reduce<Record<NotificationTab, NotificationItem[]>>(
				(acc, notification) => {
					const tab = getTabByType(notification.type);
					acc[tab].push(notification);
					return acc;
				},
				{ notice: [], interaction: [], system: [] },
			),
		[notifications],
	);

	const unreadByTab = useMemo(
		() => ({
			notice: groupedNotifications.notice.filter((n) => !n.read).length,
			interaction: groupedNotifications.interaction.filter((n) => !n.read)
				.length,
			system: groupedNotifications.system.filter((n) => !n.read).length,
		}),
		[groupedNotifications],
	);

	return (
		<Tabs defaultValue="notice" className="w-full">
			<div className="mb-4 flex items-center justify-between gap-3">
				<div className={HH_TABS_LIST}>
					<TabsList className="h-auto gap-1 border-0 bg-transparent p-0 shadow-none">
						<TabsTrigger value="notice" className={HH_TABS_TRIGGER}>
							通知
							{unreadByTab.notice > 0 ? (
								<span className="ml-1 text-[10px] opacity-80">
									{unreadByTab.notice}
								</span>
							) : null}
						</TabsTrigger>
						<TabsTrigger
							value="interaction"
							className={HH_TABS_TRIGGER}
						>
							互动
							{unreadByTab.interaction > 0 ? (
								<span className="ml-1 text-[10px] opacity-80">
									{unreadByTab.interaction}
								</span>
							) : null}
						</TabsTrigger>
						<TabsTrigger value="system" className={HH_TABS_TRIGGER}>
							系统
							{unreadByTab.system > 0 ? (
								<span className="ml-1 text-[10px] opacity-80">
									{unreadByTab.system}
								</span>
							) : null}
						</TabsTrigger>
					</TabsList>
				</div>

				<div className="flex items-center gap-1.5">
					<Button
						variant="outline"
						size="sm"
						className="size-8 rounded-full border-transparent bg-hh-surface p-0 text-hh-muted shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg"
						asChild
						title="通知设置"
					>
						<Link href="/settings/notifications">
							<SlidersHorizontalIcon className="size-3.5" />
						</Link>
					</Button>
					{unreadCount > 0 ? (
						<NotificationActions
							action="markAllRead"
							userId={userId}
						>
							<Button
								size="sm"
								variant="pill"
								className={HH_BTN_MARK_ALL}
							>
								<CheckIcon className="mr-1 size-3" />
								全部已读
							</Button>
						</NotificationActions>
					) : null}
				</div>
			</div>

			<TabsContent value="notice" className="mt-0">
				<NotificationList
					notifications={groupedNotifications.notice}
					emptyTitle="暂无通知"
					emptyDescription="活动提醒、组织动态等消息会显示在这里。"
				/>
			</TabsContent>
			<TabsContent value="interaction" className="mt-0">
				<NotificationList
					notifications={groupedNotifications.interaction}
					emptyTitle="暂无互动"
					emptyDescription="点赞、评论、关注等互动消息会显示在这里。"
				/>
			</TabsContent>
			<TabsContent value="system" className="mt-0">
				<NotificationList
					notifications={groupedNotifications.system}
					emptyTitle="暂无系统消息"
					emptyDescription="系统公告与审核结果会显示在这里。"
				/>
			</TabsContent>
		</Tabs>
	);
}

function NotificationList({
	notifications,
	emptyTitle,
	emptyDescription,
}: {
	notifications: NotificationItem[];
	emptyTitle: string;
	emptyDescription: string;
}) {
	const [selectedNotification, setSelectedNotification] =
		useState<NotificationItem | null>(null);
	const [isHistoryExpanded, setIsHistoryExpanded] = useState(false);
	const router = useRouter();
	const unreadNotifications = notifications.filter(
		(notification) => !notification.read,
	);
	const readNotifications = notifications.filter(
		(notification) => notification.read,
	);

	const handleNotificationSelect = async (notification: NotificationItem) => {
		// 已读标记对两个分支都生效：无 actionUrl 的通知点开详情也计已读，
		// 否则未读 badge 永不下降（ACCOUNT-011）
		if (!notification.read) {
			try {
				await fetch(`/api/notifications/${notification.id}/read`, {
					method: "POST",
				});
			} catch (error) {
				console.error("Failed to mark notification as read:", error);
			}
		}

		if (!notification.actionUrl) {
			setSelectedNotification(notification);
			return;
		}

		const isExternalUrl = /^https?:\/\//.test(notification.actionUrl);
		if (isExternalUrl) {
			window.open(
				notification.actionUrl,
				"_blank",
				"noopener,noreferrer",
			);
			return;
		}

		router.push(notification.actionUrl);
	};

	if (notifications.length === 0) {
		return (
			<div className={HH_EMPTY_DASHED}>
				<div className="mx-auto mb-3 flex size-10 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange-d">
					<BellIcon className="size-5" />
				</div>
				<h3 className="text-base leading-[1.4] font-bold text-hh-ink">
					{emptyTitle}
				</h3>
				{emptyDescription ? (
					<p className="mx-auto mt-2 max-w-md text-[13px] leading-[1.6] text-hh-muted">
						{emptyDescription}
					</p>
				) : null}
			</div>
		);
	}

	return (
		<>
			<div className={HH_LIST_SHELL}>
				{unreadNotifications.length > 0 ? (
					unreadNotifications.map((notification) => (
						<NotificationRow
							key={notification.id}
							notification={notification}
							onSelect={handleNotificationSelect}
						/>
					))
				) : (
					<div className="px-4 py-6 text-center">
						<p className="text-sm font-bold text-hh-ink">
							暂无未读消息
						</p>
						<p className="mt-1 text-xs leading-[1.6] text-hh-muted">
							已读消息默认收起，可展开查看历史记录。
						</p>
					</div>
				)}
			</div>
			{readNotifications.length > 0 ? (
				<div className="mt-2">
					<button
						type="button"
						onClick={() => setIsHistoryExpanded((prev) => !prev)}
						className="flex w-full items-center justify-between rounded-full border border-hh-line bg-hh-surface px-4 py-2 text-xs font-medium text-hh-muted shadow-none transition-[background,color,box-shadow] duration-200 hover:bg-hh-fill hover:text-hh-ink"
					>
						<span className="text-xs font-medium text-hh-muted">
							{isHistoryExpanded
								? "收起历史消息"
								: `查看历史消息（${readNotifications.length}）`}
						</span>
						{isHistoryExpanded ? (
							<ChevronUpIcon className="size-3.5 text-hh-muted" />
						) : (
							<ChevronDownIcon className="size-3.5 text-hh-muted" />
						)}
					</button>
					{isHistoryExpanded ? (
						<div className={cn(HH_LIST_SHELL, "mt-2")}>
							{readNotifications.map((notification) => (
								<NotificationRow
									key={notification.id}
									notification={notification}
									onSelect={handleNotificationSelect}
								/>
							))}
						</div>
					) : null}
				</div>
			) : null}

			<Dialog
				open={!!selectedNotification}
				onOpenChange={(open) => !open && setSelectedNotification(null)}
			>
				<DialogContent className="max-h-[90vh] overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-6 shadow-hh-lg">
					{selectedNotification ? (
						<>
							<DialogHeader>
								<div className="mb-2 flex items-start gap-3">
									<div
										className={cn(
											"flex size-10 shrink-0 items-center justify-center rounded-[10px]",
											selectedNotification.read
												? "bg-hh-fill text-hh-muted"
												: "bg-hh-selected text-hh-white",
										)}
									>
										{getNotificationIcon(
											selectedNotification.type,
										)}
									</div>
									<div className="min-w-0 flex-1">
										<DialogTitle className="mb-1 text-base leading-[1.4] font-bold text-hh-ink">
											{selectedNotification.title}
										</DialogTitle>
										<div className="flex flex-wrap items-center gap-2">
											<span className="font-brand text-xs text-hh-muted">
												{formatDistanceToNow(
													new Date(
														selectedNotification.createdAt,
													),
													{
														addSuffix: true,
														locale: zhCN,
													},
												)}
											</span>
											{selectedNotification.priority !==
											"NORMAL" ? (
												<span
													className={cn(
														HH_PRIORITY_TAG,
														getPriorityTone(
															selectedNotification.priority,
														),
													)}
												>
													{getPriorityLabel(
														selectedNotification.priority,
													)}
												</span>
											) : null}
										</div>
									</div>
								</div>
							</DialogHeader>

							<DialogDescription className="text-sm leading-[1.6] whitespace-pre-wrap text-hh-ink">
								{selectedNotification.content}
								{selectedNotification.relatedUser ? (
									<div className="mt-3 border-t border-hh-line pt-3">
										<span className="text-xs text-hh-muted">
											来自：
										</span>
										<span className="ml-1 font-medium text-hh-ink">
											{
												selectedNotification.relatedUser
													.name
											}
										</span>
									</div>
								) : null}
							</DialogDescription>

							<DialogFooter>
								<Button
									variant="outline"
									onClick={() =>
										setSelectedNotification(null)
									}
									className="rounded-full border-transparent bg-hh-surface px-[18px] text-sm font-semibold text-hh-ink shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg"
								>
									关闭
								</Button>
							</DialogFooter>
						</>
					) : null}
				</DialogContent>
			</Dialog>
		</>
	);
}

function NotificationRow({
	notification,
	onSelect,
}: {
	notification: NotificationItem;
	onSelect: (notification: NotificationItem) => void | Promise<void>;
}) {
	return (
		<div
			className={cn(
				"group flex cursor-pointer items-start gap-3 px-3 py-3 transition-colors hover:bg-hh-fill",
				!notification.read ? "bg-hh-fill/60" : "",
			)}
			onClick={() => onSelect(notification)}
		>
			<div
				className={cn(
					"mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-[10px]",
					notification.read
						? "bg-hh-fill text-hh-muted"
						: "bg-hh-selected text-hh-white",
				)}
			>
				{getNotificationIcon(notification.type)}
			</div>

			<div className="min-w-0 flex-1">
				<div className="mb-1 flex items-start gap-1.5">
					<div className="flex min-w-0 flex-1 items-center gap-1.5">
						{!notification.read ? (
							<div className="mt-1.5 size-1.5 shrink-0 rounded-full bg-hh-orange" />
						) : null}
						<h3 className="line-clamp-1 text-sm leading-[1.4] font-bold text-hh-ink">
							{notification.title}
						</h3>
						{notification.priority !== "NORMAL" ? (
							<span
								className={cn(
									HH_PRIORITY_TAG,
									"shrink-0",
									getPriorityTone(notification.priority),
								)}
							>
								{getPriorityLabel(notification.priority)}
							</span>
						) : null}
					</div>
					<div
						className="flex shrink-0 items-center gap-1"
						onClick={(e) => e.stopPropagation()}
					>
						{!notification.read ? (
							<NotificationActions
								action="markRead"
								notificationId={notification.id}
							>
								<Button
									variant="ghost"
									size="sm"
									className={HH_BTN_ICON_SM}
									title="标记为已读"
								>
									<CheckIcon className="size-3.5" />
								</Button>
							</NotificationActions>
						) : null}
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button
									variant="ghost"
									size="sm"
									className={HH_BTN_ICON_SM}
									title="更多操作"
								>
									<MoreVerticalIcon className="size-3.5" />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent
								align="end"
								className="rounded-[14px] border-hh-line bg-hh-surface shadow-hh-lg"
							>
								<NotificationActions
									action="delete"
									notificationId={notification.id}
								>
									<DropdownMenuItem className="cursor-pointer text-xs text-hh-orange-d data-[highlighted]:bg-hh-fill">
										<TrashIcon className="mr-2 size-3.5" />
										删除
									</DropdownMenuItem>
								</NotificationActions>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
				</div>

				<p className="mb-1 line-clamp-2 text-xs leading-[1.6] text-hh-muted">
					{notification.content}
					{notification.relatedUser ? (
						<span className="ml-1.5 font-medium text-hh-muted">
							— {notification.relatedUser.name}
						</span>
					) : null}
				</p>

				<span className="font-brand text-[11px] text-hh-muted">
					{formatDistanceToNow(new Date(notification.createdAt), {
						addSuffix: true,
						locale: zhCN,
					})}
				</span>
			</div>
		</div>
	);
}
