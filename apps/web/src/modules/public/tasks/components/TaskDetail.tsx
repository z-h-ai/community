"use client";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { useSession } from "@community/lib-client/auth/client";
import { cn } from "@community/lib-shared/utils";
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
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { Textarea } from "@community/ui/ui/textarea";
import { format } from "date-fns";
import { zhCN } from "date-fns/locale";
import {
	AlertCircle,
	Building,
	Calendar,
	CheckCircle,
	Clock,
	Coins,
	FileText,
	Link as LinkIcon,
	Star,
	XCircle,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_CARD_LABEL,
	HH_DANGER_TEXT,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_TITLE,
	HH_H3,
	HH_INPUT,
	HH_MUTED_TEXT,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_WARN,
	HH_TASK_PRIORITY_TAG,
	HH_TASK_STATUS_TAG,
	HH_TEXTAREA,
} from "./huahuo-tasks";

// 类型定义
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
	submittedAt?: string;
	submissionNote?: string;
	evidenceUrls?: string[];
	reviewedAt?: string;
	reviewNote?: string;
	isUserTask: boolean;
	publisher: {
		id: string;
		name: string;
		image?: string;
		username?: string;
		role?: string;
	};
	assignee?: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	organization?: {
		id: string;
		name: string;
		slug: string;
	};
}

const TASK_CATEGORIES: Record<string, string> = {
	COMMUNITY_SERVICE: "社区服务",
	CONTENT_CREATION: "内容创作",
	PRODUCT_TECH: "产品技术",
	OPERATION_PROMOTION: "运营推广",
	OTHER: "其他",
};

const TASK_PRIORITY: Record<string, string> = {
	LOW: "低",
	NORMAL: "普通",
	HIGH: "高",
	URGENT: "紧急",
};

const TASK_STATUS: Record<string, string> = {
	PUBLISHED: "待认领",
	CLAIMED: "进行中",
	SUBMITTED: "待审核",
	COMPLETED: "已完成",
	REJECTED: "已拒绝",
	CANCELLED: "已取消",
};

interface TaskDetailProps {
	taskId: string;
}

export function TaskDetail({ taskId }: TaskDetailProps) {
	const { data: session } = useSession();
	const router = useRouter();
	const t = useTranslations();
	const [task, setTask] = useState<Task | null>(null);
	const [loading, setLoading] = useState(true);
	const [actionLoading, setActionLoading] = useState(false);

	// 提交相关状态
	const [showSubmitDialog, setShowSubmitDialog] = useState(false);
	const [submissionNote, setSubmissionNote] = useState("");
	const [evidenceUrls, setEvidenceUrls] = useState<string[]>([""]);

	// 审核相关状态
	const [showReviewDialog, setShowReviewDialog] = useState(false);
	const [reviewAction, setReviewAction] = useState<"approve" | "reject">(
		"approve",
	);
	const [reviewNote, setReviewNote] = useState("");

	// 取消相关状态（发布者取消入口：PUBLISHED/CLAIMED 可取消，预扣 CP 随接口返还）
	const [showCancelDialog, setShowCancelDialog] = useState(false);

	// 获取任务详情
	const fetchTask = async () => {
		try {
			setLoading(true);
			const response = await fetch(`/api/tasks/${taskId}`);
			if (response.ok) {
				const data = await response.json();
				setTask(data.task);
			} else if (response.status === 404) {
				toast.error("任务不存在");
				router.push("/tasks");
			}
		} catch (error) {
			console.error("获取任务详情失败:", error);
			toast.error("获取任务详情失败");
		} finally {
			setLoading(false);
		}
	};

	useEffect(() => {
		if (taskId) {
			fetchTask();
		}
	}, [taskId]);

	// 认领任务
	const handleClaimTask = async () => {
		if (!session?.user) {
			toast.error("请先登录");
			return;
		}

		try {
			setActionLoading(true);
			const response = await fetch(`/api/tasks/${taskId}/claim`, {
				method: "POST",
			});

			if (response.ok) {
				toast.success("任务认领成功！");
				await fetchTask();
			} else {
				const error = await response.json();
				toast.error(error.error || "认领失败");
			}
		} catch (error) {
			console.error("认领任务失败:", error);
			toast.error("认领任务失败");
		} finally {
			setActionLoading(false);
		}
	};

	// 提交任务
	const handleSubmitTask = async () => {
		if (!submissionNote.trim()) {
			toast.error("请填写提交说明");
			return;
		}

		if (submissionNote.trim().length < 10) {
			toast.error("提交说明至少需要10个字符");
			return;
		}

		try {
			setActionLoading(true);
			const validUrls = evidenceUrls
				.filter((url) => url.trim())
				.filter((url) => {
					try {
						new URL(url);
						return true;
					} catch {
						return false;
					}
				});

			const response = await fetch(`/api/tasks/${taskId}/submit`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					submissionNote: submissionNote.trim(),
					evidenceUrls: validUrls,
				}),
			});

			if (response.ok) {
				toast.success("任务提交成功！");
				setShowSubmitDialog(false);
				setSubmissionNote("");
				setEvidenceUrls([""]);
				await fetchTask();
			} else {
				const error = await response.json();
				toast.error(error.error || "提交失败");
			}
		} catch (error) {
			console.error("提交任务失败:", error);
			toast.error("提交任务失败");
		} finally {
			setActionLoading(false);
		}
	};

	// 审核任务
	const handleReviewTask = async () => {
		try {
			setActionLoading(true);
			const response = await fetch(`/api/tasks/${taskId}/review`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					status:
						reviewAction === "approve" ? "COMPLETED" : "REJECTED",
					reviewNote: reviewNote.trim() || undefined,
				}),
			});

			if (response.ok) {
				toast.success(
					reviewAction === "approve"
						? "任务审核通过！"
						: "任务已拒绝",
				);
				setShowReviewDialog(false);
				setReviewNote("");
				await fetchTask();
			} else {
				const error = await response.json();
				toast.error(error.error || "审核失败");
			}
		} catch (error) {
			console.error("审核任务失败:", error);
			toast.error("审核任务失败");
		} finally {
			setActionLoading(false);
		}
	};

	// 取消任务（发布者：POST /api/tasks/:id/cancel，服务端锁 publisherId + PUBLISHED/CLAIMED）
	const handleCancelTask = async () => {
		try {
			setActionLoading(true);
			const response = await fetch(`/api/tasks/${taskId}/cancel`, {
				method: "POST",
			});

			if (response.ok) {
				toast.success("任务已取消，预扣积分已返还");
				setShowCancelDialog(false);
				await fetchTask();
			} else {
				const error = await response.json();
				toast.error(error.error || "取消任务失败");
			}
		} catch (error) {
			console.error("取消任务失败:", error);
			toast.error("取消任务失败");
		} finally {
			setActionLoading(false);
		}
	};

	// 添加证据链接输入框
	const addEvidenceUrl = () => {
		if (evidenceUrls.length < 5) {
			setEvidenceUrls([...evidenceUrls, ""]);
		}
	};

	// 更新证据链接
	const updateEvidenceUrl = (index: number, value: string) => {
		const newUrls = [...evidenceUrls];
		newUrls[index] = value;
		setEvidenceUrls(newUrls);
	};

	// 移除证据链接
	const removeEvidenceUrl = (index: number) => {
		if (evidenceUrls.length > 1) {
			setEvidenceUrls(evidenceUrls.filter((_, i) => i !== index));
		}
	};

	if (loading) {
		return (
			<div className="animate-pulse">
				<div className={cn(HH_SKELETON_BAR, "mb-4 h-8 w-3/4")} />
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
					<div className="space-y-4 lg:col-span-2">
						<div className={HH_SKELETON_CARD}>
							<div className="mb-2 h-6 w-1/2 rounded-full bg-hh-fill" />
							<div className="h-4 w-3/4 rounded-full bg-hh-fill" />
						</div>
					</div>
					<div className="space-y-4">
						<div className={HH_SKELETON_CARD}>
							<div className="mb-2 h-5 w-1/2 rounded-full bg-hh-fill" />
							<div className="space-y-3">
								<div className={HH_SKELETON_BAR} />
								<div className={cn(HH_SKELETON_BAR, "w-3/4")} />
							</div>
						</div>
					</div>
				</div>
			</div>
		);
	}

	if (!task) {
		return (
			/* 未知任务 404 形态 = §10.2 `.card.dashed`（值链路：fetch 404 → toast+redirect 保留） */
			<div className={cn(HH_CARD_DASHED, "py-12")}>
				<h1 className={cn(HH_H3, "mb-2")}>
					{t("tasks.detail.taskNotFound")}
				</h1>
				<p className={cn(HH_MUTED_TEXT, "mx-auto mb-6 max-w-md")}>
					{t("tasks.detail.taskNotFoundDesc")}
				</p>
				<Link href="/tasks" className={HH_BTN_GHOST}>
					{t("tasks.detail.backToTasks")}
				</Link>
			</div>
		);
	}

	const categoryLabel = TASK_CATEGORIES[task.category] || task.category;
	const priorityLabel = TASK_PRIORITY[task.priority] || task.priority;
	const statusLabel = TASK_STATUS[task.status] || task.status;
	const statusTag = HH_TASK_STATUS_TAG[task.status] || HH_TAG_MUTED;
	const priorityTag = HH_TASK_PRIORITY_TAG[task.priority] || HH_TAG_MUTED;
	const isExpiringSoon =
		task.deadline &&
		new Date(task.deadline) <
			new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);
	const isExpired = task.deadline && new Date(task.deadline) < new Date();

	// 判断用户权限
	const isPublisher = session?.user?.id === task.publisher.id;
	const isAssignee = session?.user?.id === task.assignee?.id;
	const canClaim =
		session?.user && task.status === "PUBLISHED" && !isPublisher;
	const canSubmit = isAssignee && task.status === "CLAIMED";
	const canReview = isPublisher && task.status === "SUBMITTED";
	const canCancel =
		isPublisher &&
		(task.status === "PUBLISHED" || task.status === "CLAIMED");

	return (
		<div>
			<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
				<div className="space-y-4 lg:col-span-2">
					<div className={HH_CARD_FLUSH}>
						{/* 详情头（§10.2 `.gcard` 去内距壳 + 1px line 分区） */}
						<div className="border-b border-hh-line p-5">
							<div className="mb-3 flex items-start justify-between">
								<div className="flex-1">
									<div className="mb-2 flex flex-wrap items-center gap-1.5">
										{task.featured && (
											<span className={HH_TAG_INK}>
												<Star className="h-3 w-3" />
												精选
											</span>
										)}
										<span className={HH_TAG_MUTED}>
											{t(
												`tasks.detail.categories.${task.category}`,
												{
													defaultValue: categoryLabel,
												},
											)}
										</span>
										<span className={statusTag}>
											{t(
												`tasks.detail.status.${task.status}`,
												{
													defaultValue: statusLabel,
												},
											)}
										</span>
										<span className={priorityTag}>
											{t(
												`tasks.detail.priority.${task.priority}`,
												{
													defaultValue: priorityLabel,
												},
											)}
										</span>
									</div>
									<h1
										className={cn(
											HH_H3,
											"mb-1 text-xl leading-tight",
										)}
									>
										{task.title}
									</h1>
									{task.isUserTask && (
										<span
											className={cn(HH_TAG_MUTED, "mt-2")}
										>
											用户发布
										</span>
									)}
								</div>
								<div className="text-right">
									<div className="flex items-center gap-1 font-brand text-lg font-bold tabular-nums text-hh-orange-d">
										<Coins className="h-5 w-5" />
										<span>{task.cpReward}积分</span>
									</div>
								</div>
							</div>

							<div className="flex flex-wrap gap-3 font-brand text-xs tabular-nums text-hh-muted">
								<div className="flex items-center gap-1">
									<Calendar className="h-3.5 w-3.5" />
									<span>
										发布于{" "}
										{format(
											new Date(task.createdAt),
											"yyyy-MM-dd HH:mm",
											{ locale: zhCN },
										)}
									</span>
								</div>
								{task.deadline && (
									<div
										className={cn(
											"flex items-center gap-1",
											isExpired
												? "text-hh-orange-d"
												: isExpiringSoon
													? "text-hh-ink"
													: "",
										)}
									>
										<Clock className="h-3.5 w-3.5" />
										<span>
											截止时间：
											{format(
												new Date(task.deadline),
												"yyyy-MM-dd HH:mm",
												{ locale: zhCN },
											)}
											{isExpired && " (已过期)"}
											{!isExpired &&
												isExpiringSoon &&
												" (即将截止)"}
										</span>
									</div>
								)}
							</div>
						</div>

						<div className="p-5">
							<div>
								<h2 className={cn(HH_CARD_LABEL, "mb-2")}>
									任务描述
								</h2>
								<div className="text-sm leading-[1.6] whitespace-pre-wrap text-hh-muted">
									{task.description}
								</div>
							</div>

							{task.tags?.length > 0 && (
								<div className="mt-4">
									<h2 className={cn(HH_CARD_LABEL, "mb-2")}>
										标签
									</h2>
									<div className="flex flex-wrap gap-1.5">
										{task.tags.map((tag) => (
											<span
												key={tag}
												className={HH_TAG_MUTED}
											>
												{tag}
											</span>
										))}
									</div>
								</div>
							)}
						</div>
					</div>

					{task.status === "SUBMITTED" ||
					task.status === "COMPLETED" ||
					task.status === "REJECTED" ? (
						<div className={HH_CARD}>
							<h2
								className={cn(
									HH_H3,
									"mb-3 flex items-center gap-2 text-sm",
								)}
							>
								<FileText className="h-4 w-4" />
								提交内容
							</h2>
							{task.submissionNote && (
								<div className="mb-3">
									<h3 className={cn(HH_CARD_LABEL, "mb-1.5")}>
										提交说明
									</h3>
									<div className="rounded-[14px] bg-hh-fill p-3 text-sm whitespace-pre-wrap text-hh-ink">
										{task.submissionNote}
									</div>
								</div>
							)}
							{task.evidenceUrls &&
								task.evidenceUrls.length > 0 && (
									<div>
										<h3
											className={cn(
												HH_CARD_LABEL,
												"mb-1.5",
											)}
										>
											证据链接
										</h3>
										<div className="space-y-1.5">
											{task.evidenceUrls.map(
												(url, index) => (
													<div
														key={index}
														className="flex items-center gap-2"
													>
														<LinkIcon className="h-3.5 w-3.5 text-hh-muted" />
														<a
															href={url}
															target="_blank"
															rel="noopener noreferrer"
															className="text-sm break-all text-hh-ink underline hover:text-hh-ink/80"
														>
															{url}
														</a>
													</div>
												),
											)}
										</div>
									</div>
								)}
							{task.submittedAt && (
								<div className="mt-3 font-brand text-xs tabular-nums text-hh-muted">
									提交时间：
									{format(
										new Date(task.submittedAt),
										"yyyy-MM-dd HH:mm",
										{ locale: zhCN },
									)}
								</div>
							)}
						</div>
					) : null}

					{task.status === "COMPLETED" ||
					task.status === "REJECTED" ? (
						<div className={HH_CARD}>
							<h2
								className={cn(
									HH_H3,
									"mb-3 flex items-center gap-2 text-sm",
								)}
							>
								{task.status === "COMPLETED" ? (
									<CheckCircle className="h-4 w-4" />
								) : (
									<XCircle className="h-4 w-4 text-hh-orange-d" />
								)}
								审核结果
							</h2>
							<div
								className={cn(
									"mb-3 rounded-[14px] p-3",
									task.status === "COMPLETED"
										? "border border-hh-line bg-hh-fill"
										: HH_TAG_WARN,
								)}
							>
								<div
									className={cn(
										"text-sm font-semibold",
										task.status === "COMPLETED"
											? "text-hh-ink"
											: "text-hh-warn-text",
									)}
								>
									{task.status === "COMPLETED"
										? "任务已通过审核"
										: "任务审核未通过"}
								</div>
							</div>
							{task.reviewNote && (
								<div>
									<h3 className={cn(HH_CARD_LABEL, "mb-1.5")}>
										审核备注
									</h3>
									<div className="rounded-[14px] bg-hh-fill p-3 text-sm whitespace-pre-wrap text-hh-ink">
										{task.reviewNote}
									</div>
								</div>
							)}
							{task.reviewedAt && (
								<div className="mt-3 font-brand text-xs tabular-nums text-hh-muted">
									审核时间：
									{format(
										new Date(task.reviewedAt),
										"yyyy-MM-dd HH:mm",
										{ locale: zhCN },
									)}
								</div>
							)}
						</div>
					) : null}
				</div>

				<div className="space-y-4">
					<div className={HH_CARD}>
						<h2 className={cn(HH_CARD_LABEL, "mb-3")}>操作</h2>
						<div className="space-y-2">
							{canClaim && !isExpired && (
								<button
									type="button"
									onClick={handleClaimTask}
									disabled={actionLoading}
									className={cn(HH_BTN_PRIMARY, "w-full")}
								>
									{actionLoading ? "认领中..." : "认领任务"}
								</button>
							)}
							{canSubmit && (
								<button
									type="button"
									onClick={() => setShowSubmitDialog(true)}
									className={cn(HH_BTN_PRIMARY, "w-full")}
								>
									提交任务
								</button>
							)}
							{canReview && (
								<div className="space-y-2">
									<button
										type="button"
										onClick={() => {
											setReviewAction("approve");
											setShowReviewDialog(true);
										}}
										className={cn(HH_BTN_PRIMARY, "w-full")}
									>
										通过审核
									</button>
									<button
										type="button"
										onClick={() => {
											setReviewAction("reject");
											setShowReviewDialog(true);
										}}
										className={cn(
											HH_BTN_GHOST,
											HH_DANGER_TEXT,
											"w-full",
										)}
									>
										拒绝任务
									</button>
								</div>
							)}
							{canCancel && (
								<button
									type="button"
									onClick={() => setShowCancelDialog(true)}
									disabled={actionLoading}
									className={cn(
										HH_BTN_GHOST,
										HH_DANGER_TEXT,
										"w-full",
									)}
								>
									取消任务
								</button>
							)}
							{isExpired && task.status === "PUBLISHED" && (
								<div className="text-center">
									<AlertCircle className="mx-auto mb-2 h-8 w-8 text-hh-orange-d" />
									<p
										className={cn(
											HH_DANGER_TEXT,
											"text-xs",
										)}
									>
										任务已过期
									</p>
								</div>
							)}
						</div>
					</div>

					<div className={HH_CARD}>
						<h2 className={cn(HH_CARD_LABEL, "mb-3")}>发布者</h2>
						<div className="flex items-center gap-3">
							<UserAvatar
								name={task.publisher.name}
								avatarUrl={task.publisher.image}
								userId={task.publisher.id}
								className="h-10 w-10"
							/>
							<div>
								<div className="text-sm font-medium text-hh-ink">
									{task.publisher.name}
								</div>
								{task.publisher.username && (
									<div className="text-xs text-hh-muted">
										@{task.publisher.username}
									</div>
								)}
								{task.publisher.role === "admin" && (
									<span className={cn(HH_TAG_INK, "mt-1")}>
										管理员
									</span>
								)}
							</div>
						</div>
						{task.organization && (
							<div className="mt-3 border-t border-hh-line pt-3">
								<div className="flex items-center gap-2 text-xs text-hh-muted">
									<Building className="h-3.5 w-3.5" />
									<span>{task.organization.name}</span>
								</div>
							</div>
						)}
					</div>

					{task.assignee && (
						<div className={HH_CARD}>
							<h2 className={cn(HH_CARD_LABEL, "mb-3")}>
								认领者
							</h2>
							<div className="flex items-center gap-3">
								<Avatar className="h-10 w-10">
									<AvatarImage src={task.assignee.image} />
									<AvatarFallback>
										{task.assignee.name.charAt(0)}
									</AvatarFallback>
								</Avatar>
								<div>
									<div className="text-sm font-medium text-hh-ink">
										{task.assignee.name}
									</div>
									{task.assignee.username && (
										<div className="text-xs text-hh-muted">
											@{task.assignee.username}
										</div>
									)}
								</div>
							</div>
						</div>
					)}
				</div>
			</div>

			{/* 提交任务对话框 */}
			<AlertDialog
				open={showSubmitDialog}
				onOpenChange={setShowSubmitDialog}
			>
				{/* MODAL-FIT-R1 表单类 → sm:max-w-2xl（补 sm: 前缀：无前缀 max-w 会被基类 sm:max-w-lg 变体覆盖，桌面从未生效） */}
				<AlertDialogContent
					className={cn(HH_DIALOG_CONTENT, "sm:max-w-2xl")}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							提交任务
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_MUTED_TEXT}>
							请详细说明任务完成情况，并提供相关证据链接
						</AlertDialogDescription>
					</AlertDialogHeader>
					<div className="space-y-4">
						<div>
							<Label htmlFor="submissionNote">提交说明 *</Label>
							<Textarea
								id="submissionNote"
								placeholder="请详细描述任务完成情况、遇到的问题及解决方案..."
								value={submissionNote}
								onChange={(e) =>
									setSubmissionNote(e.target.value)
								}
								rows={6}
								className={cn(HH_TEXTAREA, "mt-1")}
							/>
						</div>
						<div>
							<Label>证据链接（可选）</Label>
							<div className="mt-1 space-y-2">
								{evidenceUrls.map((url, index) => (
									<div key={index} className="flex gap-2">
										<Input
											placeholder="https://..."
											value={url}
											onChange={(e) =>
												updateEvidenceUrl(
													index,
													e.target.value,
												)
											}
											className={cn(HH_INPUT, "flex-1")}
										/>
										{evidenceUrls.length > 1 && (
											<button
												type="button"
												onClick={() =>
													removeEvidenceUrl(index)
												}
												className={cn(
													HH_BTN_GHOST,
													"h-8 gap-1.5 px-3.5 text-[13px]",
												)}
											>
												移除
											</button>
										)}
									</div>
								))}
								{evidenceUrls.length < 5 && (
									<button
										type="button"
										onClick={addEvidenceUrl}
										className={cn(
											HH_BTN_GHOST,
											"h-8 gap-1.5 px-3.5 text-[13px]",
										)}
									>
										添加链接
									</button>
								)}
							</div>
						</div>
					</div>
					<AlertDialogFooter>
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleSubmitTask}
							disabled={actionLoading || !submissionNote.trim()}
							className={HH_DIALOG_ACTION}
						>
							{actionLoading ? "提交中..." : "确认提交"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* 审核任务对话框 */}
			<AlertDialog
				open={showReviewDialog}
				onOpenChange={setShowReviewDialog}
			>
				{/* MODAL-FIT-R1 确认类 → sm:max-w-md */}
				<AlertDialogContent
					className={cn(HH_DIALOG_CONTENT, "sm:max-w-md")}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							{reviewAction === "approve"
								? "通过任务审核"
								: "拒绝任务"}
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_MUTED_TEXT}>
							{reviewAction === "approve"
								? "确认任务已按要求完成，将发放CP奖励给认领者"
								: "任务未达到要求，将拒绝此次提交"}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<div className="space-y-4">
						<div>
							<Label htmlFor="reviewNote">
								审核备注{" "}
								{reviewAction === "reject"
									? "(请说明拒绝原因)"
									: "(可选)"}
							</Label>
							<Textarea
								id="reviewNote"
								placeholder={
									reviewAction === "approve"
										? "可以添加一些鼓励或建议..."
										: "请说明任务不符合要求的具体原因..."
								}
								value={reviewNote}
								onChange={(e) => setReviewNote(e.target.value)}
								rows={4}
								className={cn(HH_TEXTAREA, "mt-1")}
							/>
						</div>
					</div>
					<AlertDialogFooter>
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleReviewTask}
							disabled={
								actionLoading ||
								(reviewAction === "reject" &&
									!reviewNote.trim())
							}
							className={cn(
								HH_DIALOG_ACTION,
								reviewAction === "reject" &&
									"bg-transparent text-hh-orange-d shadow-none hover:bg-hh-fill",
							)}
						>
							{actionLoading
								? "处理中..."
								: reviewAction === "approve"
									? "确认通过"
									: "确认拒绝"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* 取消任务对话框（发布者防误触确认） */}
			<AlertDialog
				open={showCancelDialog}
				onOpenChange={setShowCancelDialog}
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
							取消后任务将不再可认领，预扣的 {task.cpReward}{" "}
							积分会返还到你的账户。该操作不可撤销。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							再想想
						</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleCancelTask}
							disabled={actionLoading}
							className={cn(
								HH_DIALOG_ACTION,
								"bg-transparent text-hh-orange-d shadow-none hover:bg-hh-fill",
							)}
						>
							{actionLoading ? "取消中..." : "确认取消任务"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
