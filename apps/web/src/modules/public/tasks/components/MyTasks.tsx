"use client";

import { EventAdminInvitations } from "@/modules/account/events/components/EventAdminInvitations";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { useSession } from "@community/lib-client/auth/client";
import { cn } from "@community/lib-shared/utils";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogFooter,
	AlertDialogHeader,
	AlertDialogTitle,
} from "@community/ui/ui/alert-dialog";
import { format, formatDistanceToNow } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	AlertCircle,
	Calendar,
	CheckCircle,
	Clock,
	Coins,
	FileText,
	Plus,
	XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_CARD_INTERACTIVE,
	HH_CARD_LABEL,
	HH_DANGER_TEXT,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_TITLE,
	HH_H3,
	HH_MUTED_TEXT,
	HH_PROGRESS_BAR,
	HH_PROGRESS_TRACK,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_STAT_NUM_SM,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
	HH_TAG_MUTED,
	HH_TASK_PRIORITY_TAG,
	HH_TASK_STATUS_TAG,
} from "./huahuo-tasks";

interface Task {
	id: string;
	title: string;
	description: string;
	category: string;
	cpReward: number;
	status: string;
	deadline?: string;
	priority: string;
	featured: boolean;
	tags: string[];
	createdAt: string;
	claimedAt?: string;
	submittedAt?: string;
	reviewedAt?: string;
	reviewNote?: string;
	isUserTask: boolean;
	publisher: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	assignee?: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
}

interface TaskStats {
	published: number;
	assigned: number;
	completed: number;
}

const TASK_CATEGORIES: Record<string, string> = {
	COMMUNITY_SERVICE: "社区服务",
	CONTENT_CREATION: "内容创作",
	PRODUCT_TECH: "产品技术",
	OPERATION_PROMOTION: "运营推广",
	OTHER: "其他",
};

const TASK_STATUS: Record<string, { label: string; icon: typeof AlertCircle }> =
	{
		PUBLISHED: { label: "待认领", icon: AlertCircle },
		CLAIMED: { label: "进行中", icon: Clock },
		SUBMITTED: { label: "已提交", icon: FileText },
		COMPLETED: { label: "已完成", icon: CheckCircle },
		REJECTED: { label: "已驳回", icon: XCircle },
		CANCELLED: { label: "已取消", icon: XCircle },
	};

const TASK_PRIORITY: Record<string, string> = {
	LOW: "低",
	NORMAL: "普通",
	HIGH: "高",
	URGENT: "紧急",
};

/** 优先级标签展示口径（与原实现一致：仅 HIGH/URGENT 出标签，NORMAL 不出） */
function showPriorityTag(priority: string): boolean {
	return priority === "HIGH" || priority === "URGENT";
}

function MyTaskCard({
	task,
	type,
	canCancel = false,
	cancelling = false,
	onCancel,
}: {
	task: Task;
	type: "published" | "assigned";
	/** 发布者取消入口：仅发布者本人 + PUBLISHED/CLAIMED 时由父组件给出 */
	canCancel?: boolean;
	cancelling?: boolean;
	onCancel?: (task: Task) => void;
}) {
	const categoryLabel = TASK_CATEGORIES[task.category] || task.category;
	const statusInfo = TASK_STATUS[task.status];
	const statusTag = HH_TASK_STATUS_TAG[task.status] || HH_TAG_MUTED;
	const StatusIcon = statusInfo?.icon || AlertCircle;
	const priorityTag = HH_TASK_PRIORITY_TAG[task.priority];
	const priorityLabel = TASK_PRIORITY[task.priority];

	const isExpired = task.deadline && new Date(task.deadline) < new Date();
	const isExpiringSoon =
		task.deadline &&
		!isExpired &&
		new Date(task.deadline) <
			new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

	return (
		<div
			className={cn(
				HH_CARD_FLUSH,
				HH_CARD_INTERACTIVE,
				"group flex min-h-[44px] flex-col",
			)}
		>
			<Link href={`/tasks/${task.id}`} className="flex flex-1 flex-col">
				{/* Badges row */}
				<div className="flex flex-wrap items-center gap-1 border-b border-hh-line px-2.5 pt-2.5 pb-1.5 sm:gap-1.5 sm:px-3 sm:pt-3 sm:pb-2">
					<span className={HH_TAG_MUTED}>{categoryLabel}</span>
					{statusInfo && (
						<span className={statusTag}>
							<StatusIcon className="h-3 w-3" />
							{statusInfo.label}
						</span>
					)}
					{showPriorityTag(task.priority) && (
						<span className={priorityTag}>{priorityLabel}</span>
					)}
					<span className="ml-auto flex items-center gap-1 font-brand text-xs font-bold tabular-nums text-hh-orange-d">
						<Coins className="h-3 w-3" />
						{task.cpReward}积分
					</span>
				</div>

				{/* Content */}
				<div className="flex flex-1 flex-col p-2.5 sm:p-3">
					<h3
						className={cn(
							HH_H3,
							"mb-1 line-clamp-1 transition-colors duration-200 group-hover:text-hh-ink/70",
						)}
					>
						{task.title}
					</h3>

					<p className="mb-2 line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
						{task.description}
					</p>

					{/* Time info */}
					<div className="mb-2 space-y-1 font-brand text-xs tabular-nums text-hh-muted">
						<div className="flex items-center gap-1">
							<Calendar className="h-3 w-3" />
							<span>
								创建于{" "}
								{formatDistanceToNow(new Date(task.createdAt), {
									addSuffix: true,
									locale: zhCN,
								})}
							</span>
						</div>
						{task.deadline && (
							<div
								className={cn(
									"flex items-center gap-1",
									isExpired
										? "text-hh-orange-d"
										: isExpiringSoon
											? "text-hh-orange-d"
											: "",
								)}
							>
								<Clock className="h-3 w-3" />
								<span>
									截止{" "}
									{formatDistanceToNow(
										new Date(task.deadline),
										{
											addSuffix: true,
											locale: zhCN,
										},
									)}
									{isExpired && " (已过期)"}
								</span>
							</div>
						)}
					</div>

					{/* Review note */}
					{task.reviewNote &&
						(task.status === "COMPLETED" ||
							task.status === "REJECTED") && (
							<div className="mb-2 rounded-[14px] bg-hh-fill p-2 text-xs text-hh-muted">
								<span className="font-bold">审核反馈：</span>
								{task.reviewNote}
							</div>
						)}

					{/* Footer */}
					<div className="mt-auto flex items-center justify-between border-t border-hh-line pt-2">
						{type === "published" && task.assignee ? (
							<div className="flex items-center gap-2 truncate">
								<UserAvatar
									name={task.assignee.name}
									avatarUrl={task.assignee.image}
									userId={task.assignee.id}
									className="h-5 w-5"
								/>
								<span className="truncate text-xs font-medium text-hh-muted">
									认领者：{task.assignee.name}
								</span>
							</div>
						) : type === "assigned" ? (
							<div className="flex items-center gap-2 truncate">
								<UserAvatar
									name={task.publisher.name}
									avatarUrl={task.publisher.image}
									userId={task.publisher.id}
									className="h-5 w-5"
								/>
								<span className="truncate text-xs font-medium text-hh-muted">
									发布者：{task.publisher.name}
								</span>
							</div>
						) : (
							<span />
						)}
						<span className="font-brand text-xs tabular-nums text-hh-muted">
							{task.reviewedAt
								? format(
										new Date(task.reviewedAt),
										"MM-dd HH:mm",
									)
								: task.submittedAt
									? format(
											new Date(task.submittedAt),
											"MM-dd HH:mm",
										)
									: format(
											new Date(task.createdAt),
											"MM-dd HH:mm",
										)}
						</span>
					</div>
				</div>
			</Link>
			{canCancel && onCancel && (
				<div className="flex justify-end border-t border-hh-line px-2.5 py-2 sm:px-3">
					<button
						type="button"
						onClick={() => onCancel(task)}
						disabled={cancelling}
						className={cn(HH_BTN_GHOST, HH_BTN_SM, HH_DANGER_TEXT)}
					>
						{cancelling ? "取消中..." : "取消任务"}
					</button>
				</div>
			)}
		</div>
	);
}

function LoadingSkeleton() {
	return (
		<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
			{[1, 2, 3].map((i) => (
				<div key={i} className={cn(HH_SKELETON_CARD, "h-48")}>
					<div className="animate-pulse space-y-3">
						<div className="flex gap-1.5">
							<div className={cn(HH_SKELETON_BAR, "h-4 w-12")} />
							<div className={cn(HH_SKELETON_BAR, "h-4 w-16")} />
						</div>
						<div className={cn(HH_SKELETON_BAR, "h-5 w-3/4")} />
						<div className={HH_SKELETON_BAR} />
						<div className={cn(HH_SKELETON_BAR, "w-2/3")} />
					</div>
				</div>
			))}
		</div>
	);
}

/** 列表加载失败态（与空态区分，样式对齐 PostFeed 错误块：dashed 容器 + 重试） */
function LoadErrorState({ onRetry }: { onRetry: () => void }) {
	return (
		<div className={cn(HH_CARD_DASHED, "py-12")}>
			<AlertCircle className="mx-auto mb-4 h-10 w-10 text-hh-muted" />
			<h3 className={cn(HH_H3, "mb-2")}>任务加载失败</h3>
			<p className={cn(HH_MUTED_TEXT, "mb-6")}>
				网络异常或服务暂不可用，请稍后重试
			</p>
			<button
				type="button"
				onClick={onRetry}
				className={cn(HH_BTN_GHOST, HH_BTN_SM)}
			>
				重试
			</button>
		</div>
	);
}

export function MyTasks() {
	const t = useTranslations();
	const { data: session } = useSession();
	const [loading, setLoading] = useState(true);
	const [publishedTasks, setPublishedTasks] = useState<Task[]>([]);
	const [assignedTasks, setAssignedTasks] = useState<Task[]>([]);
	const [stats, setStats] = useState<TaskStats>({
		published: 0,
		assigned: 0,
		completed: 0,
	});
	// 列表加载失败态（接口失败 ≠ 没有任务，不再静默置空）
	const [loadError, setLoadError] = useState(false);
	// 发布者取消任务进行中的 taskId（对应卡片按钮禁用）
	const [cancellingId, setCancellingId] = useState<string | null>(null);
	// 取消确认弹窗的目标任务（防误触确认后再调接口）
	const [cancelTarget, setCancelTarget] = useState<Task | null>(null);

	const fetchMyTasks = async () => {
		try {
			setLoading(true);
			setLoadError(false);
			const response = await fetch("/api/tasks/mine");
			if (response.ok) {
				const data = await response.json();
				if (data.tasks.published && data.tasks.assigned) {
					setPublishedTasks(data.tasks.published || []);
					setAssignedTasks(data.tasks.assigned || []);
				} else {
					setPublishedTasks([]);
					setAssignedTasks(data.tasks || []);
				}
				setStats(
					data.stats || { published: 0, assigned: 0, completed: 0 },
				);
			} else {
				setLoadError(true);
			}
		} catch (error) {
			console.error("Failed to fetch my tasks:", error);
			setLoadError(true);
		} finally {
			setLoading(false);
		}
	};

	// 发布者取消任务（POST /api/tasks/:id/cancel，成功后刷新列表）
	const handleCancelTask = async (taskId: string) => {
		try {
			setCancellingId(taskId);
			const response = await fetch(`/api/tasks/${taskId}/cancel`, {
				method: "POST",
			});

			if (response.ok) {
				toast.success("任务已取消，预扣积分已返还");
				await fetchMyTasks();
			} else {
				const error = await response.json();
				toast.error(error.error || "取消任务失败");
			}
		} catch (error) {
			console.error("取消任务失败:", error);
			toast.error("取消任务失败");
		} finally {
			setCancellingId(null);
			setCancelTarget(null);
		}
	};

	useEffect(() => {
		if (session?.user) {
			fetchMyTasks();
		}
	}, [session]);

	const currentUserId = session?.user?.id;
	const canCancelTask = (task: Task) =>
		currentUserId === task.publisher.id &&
		(task.status === "PUBLISHED" || task.status === "CLAIMED");

	if (!session?.user) {
		return (
			<div className="py-12 text-center">
				<h2 className={cn(HH_H3, "mb-2 text-xl")}>
					{t("tasks.myTasks.pleaseLogin")}
				</h2>
				<p className={cn(HH_MUTED_TEXT, "mb-6")}>
					{t("tasks.myTasks.loginRequired")}
				</p>
				<Link href="/auth/login" className={HH_BTN_PRIMARY}>
					{t("tasks.myTasks.loginNow")}
				</Link>
			</div>
		);
	}

	return (
		<div className="space-y-3 sm:space-y-4">
			{/* Stats row（§10.2 `.card` + §2.2 `.num` 30/800 tabular） */}
			<div className="grid grid-cols-3 gap-1.5 sm:gap-3">
				<div className="rounded-[24px] border border-hh-line bg-hh-surface p-2 shadow-hh sm:p-3">
					<div className={cn(HH_CARD_LABEL, "mb-0.5 sm:mb-1")}>
						{t("tasks.myTasks.stats.publishedTasks")}
					</div>
					<div className={cn(HH_STAT_NUM_SM, "sm:text-[30px]")}>
						{stats.published}
					</div>
				</div>
				<div className="rounded-[24px] border border-hh-line bg-hh-surface p-2 shadow-hh sm:p-3">
					<div className={cn(HH_CARD_LABEL, "mb-0.5 sm:mb-1")}>
						{t("tasks.myTasks.stats.claimedTasks")}
					</div>
					<div className={cn(HH_STAT_NUM_SM, "sm:text-[30px]")}>
						{stats.assigned}
					</div>
				</div>
				<div className="rounded-[24px] border border-hh-line bg-hh-surface p-2 shadow-hh sm:p-3">
					<div className={cn(HH_CARD_LABEL, "mb-0.5 sm:mb-1")}>
						{t("tasks.myTasks.stats.completedTasks")}
					</div>
					<div className={cn(HH_STAT_NUM_SM, "sm:text-[30px]")}>
						{stats.completed}
					</div>
					{stats.assigned > 0 && (
						<div className="mt-1.5">
							{/* 值表 §10.9 `.progress`：fill 底 + orange 填充（替换共享 Progress 的 bg-primary 靛蓝） */}
							<div className={HH_PROGRESS_TRACK}>
								<div
									className={HH_PROGRESS_BAR}
									style={{
										width: `${Math.min(
											100,
											(stats.completed / stats.assigned) *
												100,
										)}%`,
									}}
								/>
							</div>
							<p className="mt-0.5 font-brand text-xs tabular-nums text-hh-muted">
								{Math.round(
									(stats.completed / stats.assigned) * 100,
								)}
								%
							</p>
						</div>
					)}
				</div>
			</div>

			{/* Task tabs（§10.4 分段器选中语言：选中 ink 底白字 C-05） */}
			<Tabs defaultValue="assigned" className="space-y-3 sm:space-y-4">
				<div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
					<TabsList
						className={cn(
							HH_TABS_LIST,
							"grid h-10 w-full grid-cols-3 sm:w-fit",
						)}
					>
						<TabsTrigger
							value="assigned"
							className={cn(
								HH_TABS_TRIGGER,
								"text-xs sm:text-sm",
							)}
						>
							{t("tasks.myTasks.claimedTasks")}
						</TabsTrigger>
						<TabsTrigger
							value="published"
							className={cn(
								HH_TABS_TRIGGER,
								"text-xs sm:text-sm",
							)}
						>
							{t("tasks.myTasks.publishedTasks")}
						</TabsTrigger>
						<TabsTrigger
							value="invitations"
							className={cn(
								HH_TABS_TRIGGER,
								"text-xs whitespace-nowrap sm:text-sm",
							)}
						>
							活动邀请
						</TabsTrigger>
					</TabsList>
					<Link
						href="/tasks/create"
						className={cn(
							HH_BTN_PRIMARY,
							HH_BTN_SM,
							"hidden sm:inline-flex sm:w-auto",
						)}
					>
						<Plus className="h-3.5 w-3.5" />
						{t("tasks.myTasks.publishNewTask")}
					</Link>
				</div>

				<TabsContent
					value="assigned"
					className="space-y-3 sm:space-y-4"
				>
					{loading ? (
						<LoadingSkeleton />
					) : loadError ? (
						<LoadErrorState onRetry={() => fetchMyTasks()} />
					) : assignedTasks.length > 0 ? (
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
							{assignedTasks.map((task) => (
								<MyTaskCard
									key={task.id}
									task={task}
									type="assigned"
								/>
							))}
						</div>
					) : (
						/* 空列表 = §10.2 `.card.dashed` */
						<div className={cn(HH_CARD_DASHED, "py-12")}>
							<Clock className="mx-auto mb-4 h-10 w-10 text-hh-muted" />
							<h3 className={cn(HH_H3, "mb-2")}>
								{t("tasks.myTasks.emptyStates.noClaimedTasks")}
							</h3>
							<p className={cn(HH_MUTED_TEXT, "mb-6")}>
								{t("tasks.myTasks.emptyStates.goToTaskHall")}
							</p>
							<Link href="/tasks" className={HH_BTN_GHOST}>
								{t("tasks.myTasks.emptyStates.browseTasks")}
							</Link>
						</div>
					)}
				</TabsContent>

				<TabsContent
					value="published"
					className="space-y-3 sm:space-y-4"
				>
					{loading ? (
						<LoadingSkeleton />
					) : loadError ? (
						<LoadErrorState onRetry={() => fetchMyTasks()} />
					) : publishedTasks.length > 0 ? (
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
							{publishedTasks.map((task) => (
								<MyTaskCard
									key={task.id}
									task={task}
									type="published"
									canCancel={canCancelTask(task)}
									cancelling={cancellingId === task.id}
									onCancel={setCancelTarget}
								/>
							))}
						</div>
					) : (
						<div className={cn(HH_CARD_DASHED, "py-12")}>
							<Plus className="mx-auto mb-4 h-10 w-10 text-hh-muted" />
							<h3 className={cn(HH_H3, "mb-2")}>
								{t(
									"tasks.myTasks.emptyStates.noPublishedTasks",
								)}
							</h3>
							<p className={cn(HH_MUTED_TEXT, "mb-6")}>
								{t(
									"tasks.myTasks.emptyStates.publishTasksDesc",
								)}
							</p>
							<Link href="/tasks/create" className={HH_BTN_GHOST}>
								{t(
									"tasks.myTasks.emptyStates.publishFirstTask",
								)}
							</Link>
						</div>
					)}
				</TabsContent>

				<TabsContent value="invitations" className="space-y-4">
					<EventAdminInvitations />
				</TabsContent>
			</Tabs>

			{/* 取消任务确认弹窗（发布者防误触；确认后调 cancel 接口并刷新列表） */}
			<AlertDialog
				open={cancelTarget !== null}
				onOpenChange={(open) => {
					if (!open) {
						setCancelTarget(null);
					}
				}}
			>
				{/* MODAL-FIT-R1 确认类 → sm:max-w-md */}
				<AlertDialogContent
					className={cn(HH_DIALOG_CONTENT, "sm:max-w-md")}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							取消任务
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_MUTED_TEXT}>
							确认取消「{cancelTarget?.title}
							」？取消后任务不再可认领，预扣的{" "}
							{cancelTarget?.cpReward}{" "}
							积分会返还到你的账户。该操作不可撤销。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							再想想
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (cancelTarget) {
									handleCancelTask(cancelTarget.id);
								}
							}}
							disabled={cancellingId !== null}
							className={cn(
								HH_DIALOG_ACTION,
								"bg-transparent text-hh-orange-d shadow-none hover:bg-hh-fill",
							)}
						>
							{cancellingId ? "取消中..." : "确认取消任务"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
