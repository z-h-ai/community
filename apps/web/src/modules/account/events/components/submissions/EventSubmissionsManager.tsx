"use client";

import {
	HH_BTN,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_BODY,
	HH_CARD_DASHED,
	HH_CARD_HEAD,
	HH_DANGER_TEXT,
	HH_H3,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import {
	Camera,
	ClipboardCheck,
	FileDown,
	Pencil,
	RefreshCw,
	SlidersHorizontal,
	Trash2,
	UserPlus,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";

import {
	useAdjustSubmissionVotes,
	useDeleteSubmission,
	useEventSubmissions,
	useReviewSubmission,
	useUpdateSubmission,
} from "@/features/event-submissions/hooks";
import type {
	EventSubmission,
	SubmissionFormConfig,
	SubmissionPageSnapshot,
} from "@/features/event-submissions/types";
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
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import { Textarea } from "@community/ui/ui/textarea";
import { PageSnapshotField } from "./PageSnapshotField";
import { UserSearchCombobox } from "./UserSearchCombobox";

interface EventSubmissionsManagerProps {
	eventId: string;
	eventTitle?: string;
	submissionFormConfig?: SubmissionFormConfig | null;
}

const STATUS_LABELS: Record<string, string> = {
	SUBMITTED: "已提交",
	UNDER_REVIEW: "审核中",
	APPROVED: "已通过",
	REJECTED: "已拒绝",
	AWARDED: "已获奖",
};

// 审核结论保存成功提示（DEF-EVENTS-005：AWARDED=评奖语义单独文案）
const REVIEW_TOAST_LABELS: Record<"APPROVED" | "REJECTED" | "AWARDED", string> =
	{
		APPROVED: "已通过该作品",
		REJECTED: "已拒绝该作品",
		AWARDED: "已将该作品评奖",
	};

export function EventSubmissionsManager({
	eventId,
	eventTitle,
	submissionFormConfig,
}: EventSubmissionsManagerProps) {
	const router = useRouter();
	const { data, isLoading, isFetching, refetch } = useEventSubmissions(
		eventId,
		{
			includeVotes: true,
			includePrivateFields: true,
		},
	);
	const submissions = data?.submissions ?? [];
	const [statusFilter, setStatusFilter] = useState<string>("all");
	const [submissionToAdjust, setSubmissionToAdjust] =
		useState<EventSubmission | null>(null);
	const [submissionToDelete, setSubmissionToDelete] =
		useState<EventSubmission | null>(null);
	const [submissionToReview, setSubmissionToReview] =
		useState<EventSubmission | null>(null);
	// 网页快照重截（tasks 4.7）：行内「网页快照」入口的对话框目标
	const [submissionForSnapshot, setSubmissionForSnapshot] =
		useState<EventSubmission | null>(null);
	// HH-ITER-R1-A5：管理员代提交——选人弹层；选中后跳代提交态投稿表单
	const [isProxyDialogOpen, setIsProxyDialogOpen] = useState(false);
	// 组织者移除快照需二次确认：PageSnapshotField 的 onChange(null) 在这里
	// 先落确认框，点「确认移除」才真正 PATCH（表单侧移除只改表单状态，不走这里）
	const [submissionForSnapshotRemoval, setSubmissionForSnapshotRemoval] =
		useState<EventSubmission | null>(null);
	const [reviewStatus, setReviewStatus] = useState<
		"APPROVED" | "REJECTED" | "AWARDED"
	>("APPROVED");
	const [reviewNote, setReviewNote] = useState<string>("");
	const [reviewScore, setReviewScore] = useState<string>("");
	const [voteInput, setVoteInput] = useState<string>("0");

	const adjustMutation = useAdjustSubmissionVotes(
		submissionToAdjust?.id || "",
	);
	const deleteMutation = useDeleteSubmission(
		submissionToDelete?.id || "",
		eventId,
	);
	const reviewMutation = useReviewSubmission(submissionToReview?.id || "");
	// tasks 4.7：重截/移除快照只传 pageSnapshot 一个字段；成功后
	// useUpdateSubmission 会失效 submissionKeys.all，列表数据自动刷新
	const snapshotMutation = useUpdateSubmission(
		submissionForSnapshot?.id || "",
	);

	const filteredSubmissions = useMemo(() => {
		if (statusFilter === "all") return submissions;
		return submissions.filter(
			(submission) => submission.status === statusFilter,
		);
	}, [submissions, statusFilter]);
	const sortedCustomFields = useMemo(
		() =>
			submissionFormConfig?.fields
				? [...submissionFormConfig.fields]
						.filter((field) => field.enabled !== false)
						.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
				: [],
		[submissionFormConfig],
	);
	// 活动表单关闭「项目链接」时，网页快照随之无意义（服务端创建/PATCH 都
	// 会忽略非空快照），行内「网页快照」入口一并隐藏
	const snapshotEntryEnabled =
		submissionFormConfig?.baseFields?.demoUrl?.enabled !== false;

	const handleOpenAdjust = (submission: EventSubmission) => {
		setSubmissionToAdjust(submission);
		setVoteInput(
			String(
				submission.voteCount ??
					submission.baseVoteCount ??
					submission.manualVoteAdjustment ??
					0,
			),
		);
	};

	const handleSaveAdjust = async () => {
		if (!submissionToAdjust) return;

		const targetVotes = Number.parseInt(voteInput, 10);
		if (Number.isNaN(targetVotes) || targetVotes < 0) {
			toast.error("请输入合法的票数");
			return;
		}

		try {
			await adjustMutation.mutateAsync(targetVotes);
			toast.success("票数已更新");
			setSubmissionToAdjust(null);
		} catch (error) {
			console.error(error);
			toast.error(
				error instanceof Error ? error.message : "票数调整失败",
			);
		}
	};

	const handleConfirmDelete = async () => {
		if (!submissionToDelete) return;
		try {
			await deleteMutation.mutateAsync();
			toast.success("作品已删除");
		} catch (error) {
			console.error(error);
			toast.error(error instanceof Error ? error.message : "删除失败");
		} finally {
			setSubmissionToDelete(null);
		}
	};

	// DEF-EVENTS-001（B1）：作品审核——接通 PUT /api/submissions/:id/review。
	// DEF-EVENTS-005（B2）：状态选择器扩为三值 APPROVED/REJECTED/AWARDED，
	// 与端点 zod 枚举对齐（AWARDED=评奖语义）；judgeScore 与端点一致限 0-100。
	const handleOpenReview = (submission: EventSubmission) => {
		setSubmissionToReview(submission);
		setReviewStatus("APPROVED");
		setReviewNote("");
		setReviewScore("");
	};

	const handleSaveReview = async () => {
		if (!submissionToReview) return;

		const trimmedNote = reviewNote.trim();
		let judgeScore: number | undefined;
		if (reviewScore.trim()) {
			const parsed = Number.parseFloat(reviewScore);
			if (Number.isNaN(parsed) || parsed < 0 || parsed > 100) {
				toast.error("评分需在 0-100 之间");
				return;
			}
			judgeScore = parsed;
		}

		try {
			await reviewMutation.mutateAsync({
				status: reviewStatus,
				...(trimmedNote ? { reviewNote: trimmedNote } : {}),
				...(judgeScore !== undefined ? { judgeScore } : {}),
			});
			toast.success(REVIEW_TOAST_LABELS[reviewStatus]);
			setSubmissionToReview(null);
		} catch (error) {
			console.error(error);
			toast.error(error instanceof Error ? error.message : "审核失败");
		}
	};

	// tasks 4.7：PageSnapshotField 确认/移除后立即持久化（只传 pageSnapshot 一个字段，
	// 服务端不会因此重置审核状态）。next 为 null 时先弹确认框（A5），
	// 确认后才以 pageSnapshot=null 调 PATCH。
	const handleSnapshotChange = async (
		next: SubmissionPageSnapshot | null,
	) => {
		if (!submissionForSnapshot) return;
		if (next === null) {
			setSubmissionForSnapshotRemoval(submissionForSnapshot);
			return;
		}
		try {
			await snapshotMutation.mutateAsync({ pageSnapshot: next });
			toast.success("网页快照已更新");
			setSubmissionForSnapshot(null);
		} catch (error) {
			console.error(error);
			toast.error(
				error instanceof Error ? error.message : "快照更新失败",
			);
		}
	};

	const handleConfirmSnapshotRemoval = async () => {
		if (!submissionForSnapshotRemoval) return;
		try {
			await snapshotMutation.mutateAsync({ pageSnapshot: null });
			toast.success("网页快照已移除");
			setSubmissionForSnapshot(null);
		} catch (error) {
			console.error(error);
			toast.error(
				error instanceof Error ? error.message : "快照移除失败",
			);
		} finally {
			setSubmissionForSnapshotRemoval(null);
		}
	};

	const renderActionButtons = (
		submission: EventSubmission,
		options?: { isMobile?: boolean },
	) => {
		const containerClasses = options?.isMobile
			? "flex flex-col gap-2"
			: "flex flex-wrap justify-end gap-2";
		const buttonClasses = options?.isMobile ? "w-full" : undefined;

		return (
			<div className={containerClasses}>
				<Button
					size="sm"
					variant="outline"
					asChild
					className={buttonClasses}
				>
					<Link
						href={`/events/${submission.eventId}/submissions/${submission.id}`}
					>
						查看
					</Link>
				</Button>
				<Button
					size="sm"
					variant="secondary"
					asChild
					className={buttonClasses}
				>
					<Link
						href={`/events/${submission.eventId}/submissions/${submission.id}/edit`}
					>
						<Pencil className="mr-1 h-4 w-4" />
						编辑
					</Link>
				</Button>
				{snapshotEntryEnabled && (
					<Button
						size="sm"
						variant="secondary"
						className={buttonClasses}
						onClick={() => setSubmissionForSnapshot(submission)}
					>
						<Camera className="mr-1 h-4 w-4" />
						网页快照
					</Button>
				)}
				<Button
					size="sm"
					variant="secondary"
					className={buttonClasses}
					onClick={() => handleOpenReview(submission)}
				>
					<ClipboardCheck className="mr-1 h-4 w-4" />
					审核
				</Button>
				<Button
					size="sm"
					variant="secondary"
					className={buttonClasses}
					onClick={() => handleOpenAdjust(submission)}
				>
					<SlidersHorizontal className="mr-1 h-4 w-4" />
					调整票数
				</Button>
				<Button
					size="sm"
					variant="ghost"
					className={cn(
						HH_BTN_GHOST,
						HH_DANGER_TEXT,
						HH_BTN_SM,
						buttonClasses,
					)}
					onClick={() => setSubmissionToDelete(submission)}
				>
					<Trash2 className="mr-1 h-4 w-4" />
					删除
				</Button>
			</div>
		);
	};

	const handleExport = () => {
		if (!submissions.length) {
			toast.info("暂无作品可导出");
			return;
		}

		const hasCustomFieldData = submissions.some((submission) => {
			const customFields = normalizeCustomFields(submission.customFields);
			return customFields && Object.keys(customFields).length > 0;
		});

		const headers = [
			"ID",
			"作品",
			"状态",
			"票数",
			"基础票数",
			"手动调整",
			"提交人",
			"提交人邮箱",
			"提交人手机号",
			"提交人微信",
			"提交人用户名",
			"用户角色",
			"所在城市",
			"团队人数",
			"提交时间",
			"Demo URL",
			"附件链接",
			"图片链接",
			...sortedCustomFields.map((field) => field.label),
			...(!sortedCustomFields.length && hasCustomFieldData
				? ["自定义问卷"]
				: []),
		];

		const rows = submissions.map((submission) => {
			const contactUser = submission.teamLeader || submission.submitter;
			const customFields = normalizeCustomFields(submission.customFields);
			const customFieldValues = sortedCustomFields.map((field) =>
				formatCustomFieldValue(customFields?.[field.key]),
			);
			const rawCustomFieldValues =
				!sortedCustomFields.length && hasCustomFieldData
					? [formatCustomFieldValue(customFields ?? "")]
					: [];

			// 附件与图片链接（使用绝对可访问链接）
			const allAttachmentUrls = (submission.attachments || [])
				.map((a) => a.fileUrl)
				.filter(Boolean)
				.join(" | ");
			const imageAttachmentUrls = (submission.attachments || [])
				.filter((a) => a.fileType === "image")
				.map((a) => a.fileUrl)
				.filter(Boolean)
				.join(" | ");

			return [
				submission.id,
				submission.name,
				STATUS_LABELS[submission.status] ?? submission.status,
				submission.voteCount ?? 0,
				submission.baseVoteCount ?? "",
				submission.manualVoteAdjustment ?? "",
				contactUser?.name || submission.submitter?.name || "",
				contactUser?.email || "",
				contactUser?.phoneNumber || "",
				contactUser?.wechatId || "",
				contactUser?.username || "",
				contactUser?.userRoleString || "",
				contactUser?.region || "",
				submission.teamSize ?? "",
				submission.submittedAt
					? new Date(submission.submittedAt).toISOString()
					: "",
				submission.demoUrl || "",
				allAttachmentUrls,
				imageAttachmentUrls,
				...customFieldValues,
				...rawCustomFieldValues,
			];
		});

		const csv = [headers, ...rows]
			.map((row) => row.map((value) => formatCsvValue(value)).join(","))
			.join("\n");

		const blob = new Blob([csv], {
			type: "text/csv;charset=utf-8;",
		});
		const url = URL.createObjectURL(blob);
		const link = document.createElement("a");
		link.href = url;
		link.download = `${eventTitle || "event"}-submissions.csv`;
		document.body.appendChild(link);
		link.click();
		document.body.removeChild(link);
		URL.revokeObjectURL(url);
		toast.success("导出成功");
	};

	const renderSkeleton = () => (
		<div className="space-y-3">
			{Array.from({ length: 4 }).map((_, index) => (
				<div
					key={index}
					className="grid grid-cols-6 items-center gap-4"
				>
					<Skeleton className="col-span-2 h-10 rounded-[14px] bg-hh-fill" />
					<Skeleton className="h-10 rounded-[14px] bg-hh-fill" />
					<Skeleton className="h-10 rounded-[14px] bg-hh-fill" />
					<Skeleton className="h-10 rounded-[14px] bg-hh-fill" />
					<Skeleton className="h-10 rounded-[14px] bg-hh-fill" />
				</div>
			))}
		</div>
	);

	return (
		<Card className={cn(HH_CARD, "p-0")}>
			<CardHeader
				className={cn(
					HH_CARD_HEAD,
					"flex-col gap-2 md:flex-row md:items-center md:justify-between",
				)}
			>
				<div className="space-y-1">
					<CardTitle className={HH_H3}>作品管理</CardTitle>
					<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
						审核作品（通过/拒绝）、导出、删除或手动调整作品票数。
					</CardDescription>
				</div>
				<div className="flex flex-wrap gap-2">
					<Button
						variant="outline"
						size="sm"
						onClick={() => setIsProxyDialogOpen(true)}
					>
						<UserPlus className="mr-2 h-4 w-4" />
						代用户提交
					</Button>
					<Button
						variant="outline"
						size="sm"
						onClick={() => refetch()}
						disabled={isFetching}
					>
						<RefreshCw className="mr-2 h-4 w-4" />
						刷新
					</Button>
					<Button
						variant="secondary"
						size="sm"
						onClick={handleExport}
					>
						<FileDown className="mr-2 h-4 w-4" />
						导出 CSV
					</Button>
					<Select
						value={statusFilter}
						onValueChange={setStatusFilter}
					>
						<SelectTrigger className="w-full md:w-[180px]">
							<SelectValue placeholder="按状态筛选" />
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="all">全部</SelectItem>
							<SelectItem value="SUBMITTED">
								{STATUS_LABELS.SUBMITTED}
							</SelectItem>
							<SelectItem value="UNDER_REVIEW">
								{STATUS_LABELS.UNDER_REVIEW}
							</SelectItem>
							<SelectItem value="APPROVED">
								{STATUS_LABELS.APPROVED}
							</SelectItem>
							<SelectItem value="REJECTED">
								{STATUS_LABELS.REJECTED}
							</SelectItem>
							<SelectItem value="AWARDED">
								{STATUS_LABELS.AWARDED}
							</SelectItem>
						</SelectContent>
					</Select>
				</div>
			</CardHeader>
			<CardContent className={HH_CARD_BODY}>
				{isLoading ? (
					renderSkeleton()
				) : filteredSubmissions.length === 0 ? (
					<div className={HH_CARD_DASHED}>
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							暂时还没有作品提交
						</p>
						<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
							有人提交后会显示在这里。
						</p>
					</div>
				) : (
					<>
						<div className="space-y-4 md:hidden">
							{filteredSubmissions.map((submission) => (
								<div
									key={submission.id}
									className="rounded-[14px] border border-hh-line bg-hh-surface p-4 shadow-hh"
								>
									<div className="flex items-start justify-between gap-3">
										<div className="flex-1">
											<p className="text-[15px] font-semibold text-hh-ink">
												{submission.name}
											</p>
											{submission.tagline ||
											submission.description ? (
												<p className="mt-1 line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
													{submission.tagline ||
														submission.description}
												</p>
											) : null}
										</div>
										<Badge
											variant="outline"
											className={cn(
												hhStatusTagClass(
													submission.status,
												),
												"flex-shrink-0",
											)}
										>
											{STATUS_LABELS[submission.status] ??
												submission.status}
										</Badge>
									</div>

									<div className="mt-4 space-y-3 text-sm">
										<div>
											<p className="text-xs leading-[1.6] text-hh-muted">
												票数
											</p>
											<p className="text-[15px] font-semibold text-hh-ink tabular-nums">
												{submission.voteCount ?? 0}
											</p>
											<p className="text-xs leading-[1.6] text-hh-muted">
												基础{" "}
												{submission.baseVoteCount ?? 0}
												{submission.manualVoteAdjustment
													? ` / 手动 ${
															submission.manualVoteAdjustment >
															0
																? `+${submission.manualVoteAdjustment}`
																: submission.manualVoteAdjustment
														}`
													: ""}
											</p>
										</div>
										<div>
											<p className="text-xs leading-[1.6] text-hh-muted">
												提交人
											</p>
											<p className="text-sm font-semibold text-hh-ink">
												{submission.teamLeader?.name ||
													submission.submitter
														?.name ||
													"-"}
											</p>
											{submission.teamSize ? (
												<p className="text-xs leading-[1.6] text-hh-muted">
													团队人数：
													{submission.teamSize}
												</p>
											) : null}
										</div>
										<div>
											<p className="text-xs leading-[1.6] text-hh-muted">
												提交时间
											</p>
											<p>
												{formatSubmissionDate(
													submission.submittedAt,
												)}
											</p>
										</div>
									</div>

									<div className="mt-4">
										{renderActionButtons(submission, {
											isMobile: true,
										})}
									</div>
								</div>
							))}
						</div>

						<div className="hidden md:block">
							<Table>
								<TableHeader>
									<TableRow>
										<TableHead className="w-[22%]">
											作品
										</TableHead>
										<TableHead>状态</TableHead>
										<TableHead>票数</TableHead>
										<TableHead>提交人</TableHead>
										<TableHead className="hidden md:table-cell">
											提交时间
										</TableHead>
										<TableHead className="text-right">
											操作
										</TableHead>
									</TableRow>
								</TableHeader>
								<TableBody>
									{filteredSubmissions.map((submission) => (
										<TableRow key={submission.id}>
											<TableCell className="space-y-1">
												<div className="text-[15px] font-semibold text-hh-ink">
													{submission.name}
												</div>
												<div className="text-xs leading-[1.6] text-hh-muted">
													{submission.tagline ||
														submission.description}
												</div>
											</TableCell>
											<TableCell>
												<Badge variant="outline">
													{STATUS_LABELS[
														submission.status
													] ?? submission.status}
												</Badge>
											</TableCell>
											<TableCell>
												<div className="text-[15px] font-semibold text-hh-ink">
													{submission.voteCount ?? 0}
												</div>
												<div className="text-xs leading-[1.6] text-hh-muted">
													基础{" "}
													{submission.baseVoteCount ??
														0}
													{submission.manualVoteAdjustment ? (
														<>
															{" "}
															/ 手动{" "}
															{submission.manualVoteAdjustment >
															0
																? `+${submission.manualVoteAdjustment}`
																: submission.manualVoteAdjustment}
														</>
													) : null}
												</div>
											</TableCell>
											<TableCell>
												<div className="flex flex-col text-sm">
													<span className="text-sm font-semibold text-hh-ink">
														{submission.teamLeader
															?.name ||
															submission.submitter
																?.name ||
															"-"}
													</span>
													{submission.teamSize ? (
														<span className="text-[13px] leading-[1.6] text-hh-muted">
															团队人数：
															{
																submission.teamSize
															}
														</span>
													) : null}
												</div>
											</TableCell>
											<TableCell className="hidden text-[13px] leading-[1.6] text-hh-muted md:table-cell">
												{formatSubmissionDate(
													submission.submittedAt,
												)}
											</TableCell>
											<TableCell className="text-right">
												{renderActionButtons(
													submission,
												)}
											</TableCell>
										</TableRow>
									))}
								</TableBody>
							</Table>
						</div>
					</>
				)}
			</CardContent>

			<Dialog
				open={Boolean(submissionToAdjust)}
				onOpenChange={(open) => {
					if (!open) setSubmissionToAdjust(null);
				}}
			>
				<DialogContent className="sm:max-w-md rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							调整票数
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{submissionToAdjust?.name}
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-3">
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							设定最终显示的票数（不会影响真实投票记录）。
						</p>
						<div className="grid gap-2">
							<label className="text-[13px] font-bold text-hh-ink">
								目标票数
							</label>
							<Input
								type="number"
								min={0}
								value={voteInput}
								onChange={(event) =>
									setVoteInput(event.target.value)
								}
							/>
							{submissionToAdjust ? (
								<p className="text-xs leading-[1.6] text-hh-muted">
									基础 {submissionToAdjust.baseVoteCount ?? 0}{" "}
									/ 手动{" "}
									{submissionToAdjust.manualVoteAdjustment ??
										0}
								</p>
							) : null}
						</div>
						<DialogFooter>
							<Button
								onClick={handleSaveAdjust}
								disabled={adjustMutation.isPending}
								className={cn(HH_BTN_PRIMARY)}
							>
								<SlidersHorizontal className="mr-2 h-4 w-4" />
								保存
							</Button>
						</DialogFooter>
					</div>
				</DialogContent>
			</Dialog>

			{/* DEF-EVENTS-001（B1）：审核弹窗——通过/拒绝/评奖 + 审核意见 + 评分 */}
			<Dialog
				open={Boolean(submissionToReview)}
				onOpenChange={(open) => {
					if (!open) setSubmissionToReview(null);
				}}
			>
				{/* MODAL-FIT-R1：审核表单（结论/意见/评分）2xl 档 */}
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-2xl">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							审核作品
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{submissionToReview?.name}
						</DialogDescription>
					</DialogHeader>
					<div className="space-y-3">
						<div className="grid gap-2">
							<label className="text-[13px] font-bold text-hh-ink">
								审核结论
							</label>
							<Select
								value={reviewStatus}
								onValueChange={(value) =>
									setReviewStatus(
										value === "REJECTED"
											? "REJECTED"
											: value === "AWARDED"
												? "AWARDED"
												: "APPROVED",
									)
								}
							>
								<SelectTrigger>
									<SelectValue placeholder="选择审核结论" />
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="APPROVED">
										{STATUS_LABELS.APPROVED}
									</SelectItem>
									<SelectItem value="REJECTED">
										{STATUS_LABELS.REJECTED}
									</SelectItem>
									<SelectItem value="AWARDED">
										{STATUS_LABELS.AWARDED}
									</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<div className="grid gap-2">
							<label className="text-[13px] font-bold text-hh-ink">
								审核意见（选填）
							</label>
							<Textarea
								rows={3}
								value={reviewNote}
								onChange={(event) =>
									setReviewNote(event.target.value)
								}
								placeholder="写给提交者的审核说明"
							/>
						</div>
						<div className="grid gap-2">
							<label className="text-[13px] font-bold text-hh-ink">
								评分 0-100（选填）
							</label>
							<Input
								type="number"
								min={0}
								max={100}
								value={reviewScore}
								onChange={(event) =>
									setReviewScore(event.target.value)
								}
							/>
						</div>
						<DialogFooter>
							<Button
								onClick={handleSaveReview}
								disabled={reviewMutation.isPending}
								className={cn(HH_BTN_PRIMARY)}
							>
								<ClipboardCheck className="mr-2 h-4 w-4" />
								保存审核结果
							</Button>
						</DialogFooter>
					</div>
				</DialogContent>
			</Dialog>

			{/* tasks 4.7：组织者重截网页快照——复用 PageSnapshotField，
				确认后立即 PATCH（只带 pageSnapshot 字段，不会打回审核状态） */}
			<Dialog
				open={Boolean(submissionForSnapshot)}
				onOpenChange={(open) => {
					if (!open) setSubmissionForSnapshot(null);
				}}
			>
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-xl">
					<DialogHeader>
						<DialogTitle className="text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
							网页快照
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							{submissionForSnapshot?.name}
						</DialogDescription>
					</DialogHeader>
					{submissionForSnapshot && (
						<PageSnapshotField
							eventId={eventId}
							value={submissionForSnapshot.pageSnapshot ?? null}
							onChange={(next) => void handleSnapshotChange(next)}
							disabled={snapshotMutation.isPending}
						/>
					)}
				</DialogContent>
			</Dialog>

			{/* A5：组织者移除快照需二次确认——PageSnapshotField 的 onChange(null)
				先落到这里，点「确认移除」才 PATCH（pageSnapshot: null） */}
			<AlertDialog
				open={Boolean(submissionForSnapshotRemoval)}
				onOpenChange={(open) => {
					if (!open) setSubmissionForSnapshotRemoval(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>确认移除网页快照？</AlertDialogTitle>
						<AlertDialogDescription>
							移除后大屏将不再展示该作品的网页快照画面。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>取消</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleConfirmSnapshotRemoval}
							className={cn(HH_BTN, HH_BTN_DANGER)}
							disabled={snapshotMutation.isPending}
						>
							确认移除
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			<AlertDialog
				open={Boolean(submissionToDelete)}
				onOpenChange={(open) => {
					if (!open) setSubmissionToDelete(null);
				}}
			>
				<AlertDialogContent>
					<AlertDialogHeader>
						<AlertDialogTitle>确认删除作品？</AlertDialogTitle>
						<AlertDialogDescription>
							删除后无法恢复，票数与作品数据将被清理。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>取消</AlertDialogCancel>
						<AlertDialogAction
							onClick={handleConfirmDelete}
							className={cn(HH_BTN, HH_BTN_DANGER)}
							disabled={deleteMutation.isPending}
						>
							删除
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>

			{/* HH-ITER-R1-A5：管理员代提交——选人后跳代提交态投稿表单。
			    scope=global：代提交常面向「无法自己操作」的用户，不限于已报名者。 */}
			<Dialog
				open={isProxyDialogOpen}
				onOpenChange={setIsProxyDialogOpen}
			>
				<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg sm:max-w-[440px]">
					<DialogHeader>
						<DialogTitle className="text-base font-bold text-hh-ink">
							代用户提交作品
						</DialogTitle>
						<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
							选择要代为提交的用户，将进入代提交态投稿表单，作品记为该用户提交。
						</DialogDescription>
					</DialogHeader>
					<UserSearchCombobox
						eventId={eventId}
						scope="global"
						placeholder="搜索用户（姓名/用户名/邮箱）..."
						onSelect={(user) => {
							setIsProxyDialogOpen(false);
							router.push(
								`/events/${eventId}/submissions/new?userId=${user.id}`,
							);
						}}
					/>
				</DialogContent>
			</Dialog>
		</Card>
	);
}

function formatSubmissionDate(date?: string | null) {
	if (!date) return "-";
	return new Date(date).toLocaleString();
}

function normalizeCustomFields(customFields: EventSubmission["customFields"]) {
	if (
		!customFields ||
		typeof customFields !== "object" ||
		Array.isArray(customFields)
	) {
		return null;
	}
	return customFields as Record<string, unknown>;
}

function formatCustomFieldValue(value: unknown): string {
	if (value === null || value === undefined) return "";
	if (Array.isArray(value)) {
		return value.map((item) => formatCustomFieldValue(item)).join("、");
	}
	if (typeof value === "object") {
		try {
			return JSON.stringify(value);
		} catch {
			return String(value);
		}
	}
	if (typeof value === "boolean") {
		return value ? "是" : "否";
	}
	return String(value);
}

function formatCsvValue(value: unknown): string {
	const asString = value === null || value === undefined ? "" : String(value);
	const escaped = asString.replace(/"/g, '""');
	return `"${escaped}"`;
}
