"use client";

/**
 * AD-03/AD-04（工单 T-ADMIN-RUNTIME-01 票C）：平台级组织申请审批中心。
 * 数据面：GET /api/admin/organizations/applications（仅 MANAGE_ORGANIZATIONS，
 * 即 super_admin）+ POST /applications/:applicationId/review。
 * 视觉/结构对齐 ContributionReviewCenter（同为审批中心形态）：画布 + 卡族 +
 * 分段筛选 pill + 统计卡 + 描述块 + 空态虚线卡 + 审核前 AlertDialog 二次确认。
 * 与贡献审核中心的差异：approve/reject 动作词为小写（后端 zod enum），
 * 失败必须 toast 后端 error 文案（400「Application already reviewed」带
 * currentStatus、409 同状态唯一约束冲突），并新增分页（offset/limit）。
 */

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
import { Button } from "@community/ui/ui/button";
import { Textarea } from "@community/ui/ui/textarea";
import {
	Building2,
	Calendar,
	CheckCircle,
	ChevronLeft,
	ChevronRight,
	Clock,
	FileText,
	XCircle,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import {
	HH_BLOCK_SOFT,
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_DIALOG_ACTION,
	HH_DIALOG_CANCEL,
	HH_DIALOG_CONTENT,
	HH_DIALOG_DESC,
	HH_DIALOG_TITLE,
	HH_EMPTY_ICON,
	HH_FIELD,
	HH_H3,
	HH_ICON_BOX_SOFT,
	HH_ICON_BOX_WARN,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_PILL,
	HH_PILL_SELECTED,
	HH_SKELETON_BAR,
	HH_SKELETON_CARD,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
	HH_TAG_WARN,
	HH_TEXTAREA,
} from "./huahuo-admin-people";

interface OrganizationApplication {
	id: string;
	status: "PENDING" | "APPROVED" | "REJECTED";
	reason: string;
	reviewNote: string | null;
	submittedAt: string;
	reviewedAt: string | null;
	reviewedBy: string | null;
	user: {
		id: string;
		name: string | null;
		email: string;
		image: string | null;
	};
	organization: {
		id: string;
		name: string;
		slug: string;
		logo: string | null;
	};
}

interface ApplicationsResponse {
	applications: OrganizationApplication[];
	total: number;
	limit: number;
	offset: number;
}

type StatusFilter = "ALL" | "PENDING" | "APPROVED" | "REJECTED";

const PAGE_SIZE = 20;

export function OrganizationApplicationsCenter() {
	const [applications, setApplications] = useState<OrganizationApplication[]>(
		[],
	);
	const [loading, setLoading] = useState(true);
	const [reviewing, setReviewing] = useState<string | null>(null);
	const [reviewNote, setReviewNote] = useState("");
	const [filter, setFilter] = useState<StatusFilter>("PENDING");
	const [offset, setOffset] = useState(0);
	const [total, setTotal] = useState(0);
	// 审核通过/驳回前的二次确认（受控 open，确认回调执行原审核提交）
	const [confirmReview, setConfirmReview] = useState<{
		application: OrganizationApplication;
		action: "approve" | "reject";
	} | null>(null);
	const [stats, setStats] = useState({
		pending: 0,
		approved: 0,
		rejected: 0,
		total: 0,
	});

	const fetchApplications = useCallback(async () => {
		try {
			const response = await fetch(
				`/api/admin/organizations/applications?status=${filter}&limit=${PAGE_SIZE}&offset=${offset}`,
			);
			if (response.ok) {
				const data = (await response.json()) as ApplicationsResponse;
				setApplications(data.applications ?? []);
				setTotal(data.total ?? 0);
			} else {
				const data = await response.json().catch(() => null);
				toast.error(
					(typeof data?.error === "string" && data.error) ||
						`获取组织申请列表失败（${response.status}），请稍后重试`,
				);
			}
		} catch (error) {
			console.error("Failed to fetch applications:", error);
			toast.error("获取组织申请列表失败，请检查网络后重试");
		} finally {
			setLoading(false);
		}
	}, [filter, offset]);

	// 统计口径与 ContributionReviewCenter 一致：分别取各状态 total（服务端口径，
	// 列表被 limit 截断时不受数组长度影响）
	const fetchStats = useCallback(async () => {
		try {
			const [allRes, pendingRes, approvedRes, rejectedRes] =
				await Promise.all([
					fetch(
						"/api/admin/organizations/applications?status=ALL&limit=0&offset=0",
					),
					fetch(
						"/api/admin/organizations/applications?status=PENDING&limit=0&offset=0",
					),
					fetch(
						"/api/admin/organizations/applications?status=APPROVED&limit=0&offset=0",
					),
					fetch(
						"/api/admin/organizations/applications?status=REJECTED&limit=0&offset=0",
					),
				]);

			const [allData, pendingData, approvedData, rejectedData] =
				await Promise.all([
					allRes.json() as Promise<ApplicationsResponse>,
					pendingRes.json() as Promise<ApplicationsResponse>,
					approvedRes.json() as Promise<ApplicationsResponse>,
					rejectedRes.json() as Promise<ApplicationsResponse>,
				]);

			setStats({
				total: allData.total ?? 0,
				pending: pendingData.total ?? 0,
				approved: approvedData.total ?? 0,
				rejected: rejectedData.total ?? 0,
			});
		} catch (error) {
			console.error("Failed to fetch stats:", error);
		}
	}, []);

	useEffect(() => {
		fetchStats();
	}, [fetchStats]);

	useEffect(() => {
		fetchApplications();
	}, [fetchApplications]);

	// 切状态 tab 时回到第一页
	const handleFilterChange = (status: StatusFilter) => {
		setFilter(status);
		setOffset(0);
	};

	const handleReview = async (
		applicationId: string,
		action: "approve" | "reject",
	) => {
		setReviewing(applicationId);
		try {
			const response = await fetch(
				`/api/admin/organizations/applications/${applicationId}/review`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ action, reviewNote }),
				},
			);

			const data = await response.json().catch(() => null);
			if (response.ok) {
				toast.success(
					action === "approve"
						? "已通过该组织申请，申请人已入会并收到通知"
						: "已驳回该组织申请，结果已记录并通知申请人",
				);
				setReviewNote("");
				fetchApplications();
				fetchStats();
			} else {
				// 不吞错：400「Application already reviewed」（带 currentStatus）与
				// 409 同状态唯一约束冲突都要把后端 error 文案透出
				const message =
					typeof data?.error === "string" ? data.error : "";
				toast.error(
					message === "Application already reviewed"
						? `该申请已被审核过（当前状态：${
								data?.currentStatus ?? "未知"
							}），不能重复审核`
						: message ||
								`审核操作失败（${response.status}），请稍后重试`,
				);
			}
		} catch (error) {
			console.error("Failed to review application:", error);
			toast.error("审核操作失败，请检查网络后重试");
		} finally {
			setReviewing(null);
		}
	};

	const getStatusBadge = (status: string) => {
		switch (status) {
			case "PENDING":
				return (
					<span className={HH_TAG_WARN}>
						<Clock className="h-3 w-3" />
						待审核
					</span>
				);
			case "APPROVED":
				return (
					<span className={HH_TAG_HOT}>
						<CheckCircle className="h-3 w-3" />
						已通过
					</span>
				);
			case "REJECTED":
				return (
					<span className={HH_TAG_MUTED}>
						<XCircle className="h-3 w-3" />
						已拒绝
					</span>
				);
			default:
				return null;
		}
	};

	if (loading) {
		return (
			<div className={`${HH_CANVAS} space-y-6 p-6`}>
				<div className="space-y-4">
					<div className={`${HH_SKELETON_BAR} h-8 w-64`} />
					{[...Array(3)].map((_, i) => (
						<div key={i} className={`${HH_SKELETON_CARD} h-32`} />
					))}
				</div>
			</div>
		);
	}

	const statCards = [
		{
			label: "待审核",
			value: stats.pending,
			icon: Clock,
			box: HH_ICON_BOX_WARN,
		},
		{
			label: "已通过",
			value: stats.approved,
			icon: CheckCircle,
			box: HH_ICON_BOX_SOFT,
		},
		{
			label: "已拒绝",
			value: stats.rejected,
			icon: XCircle,
			box: HH_ICON_BOX_SOFT,
		},
		{
			label: "总计",
			value: stats.total,
			icon: FileText,
			box: HH_ICON_BOX_SOFT,
		},
	];

	const filterTabs: StatusFilter[] = [
		"ALL",
		"PENDING",
		"APPROVED",
		"REJECTED",
	];

	const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
	const currentPage = Math.floor(offset / PAGE_SIZE) + 1;
	const canPrev = offset > 0;
	const canNext = offset + PAGE_SIZE < total;

	return (
		<div className={`${HH_CANVAS} space-y-6 p-6`}>
			{/* 页面标题和筛选 */}
			<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
				<div>
					<h2 className={HH_PAGE_TITLE}>组织申请审批</h2>
					<p className={`mt-2 ${HH_PAGE_SUB}`}>
						审批用户提交的加入组织申请
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-1 rounded-full border border-hh-line bg-hh-surface p-1 shadow-hh">
					{filterTabs.map((status) => (
						<button
							key={status}
							type="button"
							className={cn(
								HH_PILL,
								filter === status && HH_PILL_SELECTED,
							)}
							onClick={() => handleFilterChange(status)}
						>
							{status === "ALL" && "全部"}
							{status === "PENDING" && "待审核"}
							{status === "APPROVED" && "已通过"}
							{status === "REJECTED" && "已拒绝"}
						</button>
					))}
				</div>
			</div>

			{/* 统计卡片 */}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-4">
				{statCards.map((stat) => {
					const Icon = stat.icon;
					return (
						<div key={stat.label} className={HH_CARD}>
							<div className="flex items-center space-x-3">
								<span className={stat.box}>
									<Icon className="h-5 w-5" />
								</span>
								<div>
									<div className="text-2xl font-extrabold tracking-[-0.02em] text-hh-ink">
										{stat.value}
									</div>
									<div className={HH_MUTED_TEXT}>
										{stat.label}
									</div>
								</div>
							</div>
						</div>
					);
				})}
			</div>

			{/* 申请列表 */}
			<div className="space-y-4">
				{applications.length === 0 ? (
					<div className={HH_CARD_DASHED}>
						<span className={HH_EMPTY_ICON}>
							<Building2 className="h-5 w-5" />
						</span>
						<p className={"mt-4 font-semibold text-hh-ink"}>
							暂无{filter !== "ALL" ? "相关" : ""}组织申请
						</p>
						<p className={`mt-1 ${HH_MUTED_TEXT}`}>
							切换上方筛选条件查看其他状态
						</p>
					</div>
				) : (
					applications.map((application) => (
						<div key={application.id} className={HH_CARD}>
							<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
								<div className="flex items-start space-x-3">
									<span className={HH_ICON_BOX_SOFT}>
										<Building2 className="h-5 w-5" />
									</span>
									<div>
										<h2 className={HH_H3}>
											{application.organization.name}
										</h2>
										<p className={`mt-1 ${HH_MUTED_TEXT}`}>
											申请人：{application.user.name}（
											{application.user.email}）
										</p>
									</div>
								</div>
								<div className="flex items-center space-x-2">
									{getStatusBadge(application.status)}
									<span className={HH_TAG_SOFT}>
										/{application.organization.slug}
									</span>
								</div>
							</div>

							<div className="mt-4 space-y-4">
								<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
									<div>
										<div className={`mb-1 ${HH_FIELD}`}>
											申请时间
										</div>
										<div
											className={`flex items-center ${HH_MUTED_TEXT}`}
										>
											<Calendar className="mr-1 h-3 w-3" />
											{new Date(
												application.submittedAt,
											).toLocaleString("zh-CN")}
										</div>
									</div>
									<div>
										<div className={`mb-1 ${HH_FIELD}`}>
											审核时间
										</div>
										<div
											className={`flex items-center ${HH_MUTED_TEXT}`}
										>
											<Calendar className="mr-1 h-3 w-3" />
											{application.reviewedAt
												? new Date(
														application.reviewedAt,
													).toLocaleString("zh-CN")
												: "—"}
										</div>
									</div>
								</div>

								{/* 申请理由 */}
								<div>
									<div className={`mb-2 ${HH_FIELD}`}>
										申请理由
									</div>
									<div className={HH_BLOCK_SOFT}>
										{application.reason}
									</div>
								</div>

								{/* 审核信息 */}
								{application.reviewedAt && (
									<div>
										<div className={`mb-1 ${HH_FIELD}`}>
											审核备注
										</div>
										<div className={HH_META}>
											{application.reviewNote || "—"}
										</div>
									</div>
								)}

								{/* 审核操作 (仅待审核状态显示) */}
								{application.status === "PENDING" && (
									<div className="space-y-3 border-t border-hh-line pt-4">
										<div>
											<label
												className={`mb-2 block ${HH_FIELD}`}
											>
												审核备注
											</label>
											<Textarea
												placeholder="请输入审核意见..."
												value={reviewNote}
												onChange={(e) =>
													setReviewNote(
														e.target.value,
													)
												}
												className={`${HH_TEXTAREA} min-h-20`}
											/>
										</div>
										<div className="flex space-x-2">
											<Button
												size="sm"
												className={`${HH_BTN_PRIMARY} ${HH_BTN_SM}`}
												onClick={() =>
													setConfirmReview({
														application,
														action: "approve",
													})
												}
												disabled={
													reviewing === application.id
												}
											>
												<CheckCircle className="h-4 w-4" />
												通过
											</Button>
											<Button
												size="sm"
												className={`${HH_BTN_GHOST} ${HH_BTN_SM} ${HH_BTN_DANGER_TEXT}`}
												onClick={() =>
													setConfirmReview({
														application,
														action: "reject",
													})
												}
												disabled={
													reviewing === application.id
												}
											>
												<XCircle className="h-4 w-4" />
												拒绝
											</Button>
										</div>
									</div>
								)}
							</div>
						</div>
					))
				)}
			</div>

			{/* 分页 */}
			{total > PAGE_SIZE && (
				<div className="flex items-center justify-between">
					<span className={HH_MUTED_TEXT}>
						第 {currentPage} / {totalPages} 页 · 共 {total} 条
					</span>
					<div className="flex space-x-2">
						<Button
							size="sm"
							className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
							disabled={!canPrev}
							onClick={() =>
								setOffset(Math.max(0, offset - PAGE_SIZE))
							}
						>
							<ChevronLeft className="h-4 w-4" />
							上一页
						</Button>
						<Button
							size="sm"
							className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
							disabled={!canNext}
							onClick={() => setOffset(offset + PAGE_SIZE)}
						>
							下一页
							<ChevronRight className="h-4 w-4" />
						</Button>
					</div>
				</div>
			)}

			{/* 审核通过/驳回二次确认（受控 open，确认回调执行原审核提交） */}
			<AlertDialog
				open={confirmReview !== null}
				onOpenChange={(open) => !open && setConfirmReview(null)}
			>
				{/* MODAL-FIT-R1：确认类定档 md，覆盖 token 内 sm:max-w-lg */}
				<AlertDialogContent
					className={`${HH_DIALOG_CONTENT} sm:max-w-md`}
				>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							{confirmReview?.action === "reject"
								? "确认驳回该组织申请？"
								: "确认通过该组织申请？"}
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_DIALOG_DESC}>
							{confirmReview?.application.organization.name} ·
							申请人 {confirmReview?.application.user.name}
							{confirmReview?.action === "reject"
								? "。驳回后立即生效并记录审核备注，申请人会收到通知。"
								: "。通过后申请人立即入会并收到通知，结果对全站生效。"}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel className={HH_DIALOG_CANCEL}>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							className={HH_DIALOG_ACTION}
							onClick={() => {
								if (confirmReview) {
									void handleReview(
										confirmReview.application.id,
										confirmReview.action,
									);
								}
								setConfirmReview(null);
							}}
						>
							{confirmReview?.action === "reject"
								? "确认驳回"
								: "确认通过"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
