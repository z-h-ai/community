"use client";

/**
 * P015 /admin/contributions 花火迁移（IMPL-R1-15）。
 * 视觉层：画布 #FAFAF8 + 卡族 24px/line/surface + 分段筛选 pill（C-05 选中 =
 * ink 底白字）+ 标签四族（PENDING 警对 / APPROVED 热橙 / REJECTED 弱——D-7 零红）
 * + 描述块 fill 底 + 证据链橙深字 + 空态虚线卡。
 * 写动作红线：通过/拒绝为直发写接口（无弹窗闸门），取证全程零点击。
 * 逻辑/数据流零变化。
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
	Calendar,
	CheckCircle,
	Clock,
	FileText,
	User,
	XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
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
	HH_ICON_BOX_HOT,
	HH_ICON_BOX_SOFT,
	HH_ICON_BOX_WARN,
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

interface Contribution {
	id: string;
	type: string;
	title: string;
	description: string | null;
	cpValue: number;
	status: "PENDING" | "APPROVED" | "REJECTED";
	evidence?: string;
	createdAt: string;
	user: {
		id: string;
		name: string;
		email: string;
	};
}

export function ContributionReviewCenter() {
	const [contributions, setContributions] = useState<Contribution[]>([]);
	const [loading, setLoading] = useState(true);
	const [reviewing, setReviewing] = useState<string | null>(null);
	const [reviewNote, setReviewNote] = useState("");
	// FE-5：审核通过/驳回前的二次确认（受控 open，确认回调执行原审核提交）
	const [confirmReview, setConfirmReview] = useState<{
		id: string;
		action: "APPROVE" | "REJECT";
	} | null>(null);
	const [filter, setFilter] = useState<
		"ALL" | "PENDING" | "APPROVED" | "REJECTED"
	>("PENDING");
	const [stats, setStats] = useState({
		pending: 0,
		approved: 0,
		rejected: 0,
		total: 0,
	});

	useEffect(() => {
		fetchStats(); // 初始化时获取统计数据
		fetchContributions();
	}, [filter]);

	useEffect(() => {
		fetchStats(); // 组件初始化时获取统计数据
	}, []);

	const fetchContributions = async () => {
		try {
			const response = await fetch(
				`/api/super-admin/contributions?status=${filter}`,
			);
			if (response.ok) {
				const data = await response.json();
				setContributions(data.contributions);
			}
		} catch (error) {
			console.error("Failed to fetch contributions:", error);
		} finally {
			setLoading(false);
		}
	};

	// 获取统计数据
	const fetchStats = async () => {
		try {
			// 获取所有状态的统计
			const [allRes, pendingRes, approvedRes, rejectedRes] =
				await Promise.all([
					fetch("/api/super-admin/contributions?status=ALL"),
					fetch("/api/super-admin/contributions?status=PENDING"),
					fetch("/api/super-admin/contributions?status=APPROVED"),
					fetch("/api/super-admin/contributions?status=REJECTED"),
				]);

			const [allData, pendingData, approvedData, rejectedData] =
				await Promise.all([
					allRes.json(),
					pendingRes.json(),
					approvedRes.json(),
					rejectedRes.json(),
				]);

			// AD-02：统计口径改用服务端 total（列表被 limit 截断时数组长度恒等于
			// limit，>50 条待审时统计恒 50）；total 缺失时兜底回退数组长度。
			const statFrom = (data: {
				total?: number;
				contributions?: unknown[];
			}) => data.total ?? data.contributions?.length ?? 0;

			setStats({
				total: statFrom(allData),
				pending: statFrom(pendingData),
				approved: statFrom(approvedData),
				rejected: statFrom(rejectedData),
			});
		} catch (error) {
			console.error("Failed to fetch stats:", error);
		}
	};

	const handleReview = async (
		contributionId: string,
		action: "APPROVE" | "REJECT",
	) => {
		setReviewing(contributionId);
		try {
			const response = await fetch(
				`/api/super-admin/contributions/${contributionId}/review`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						action,
						note: reviewNote,
					}),
				},
			);

			const data = await response.json().catch(() => null);
			if (response.ok) {
				toast.success(
					action === "APPROVE"
						? "已通过该贡献审核，积分已按贡献类型发放"
						: "已驳回该贡献审核，结果已记录",
				);
				setReviewNote("");
				fetchContributions(); // 刷新列表
				fetchStats(); // 刷新统计数据
			} else {
				// AD-02：失败必须给反馈（原先仅静默返回，403/400「Contribution already
				// reviewed」时点通过/拒绝毫无反应）；终态重复审核给友好文案
				const message =
					typeof data?.error === "string" ? data.error : "";
				toast.error(
					message === "Contribution already reviewed"
						? "该贡献已被审核过（已是终态），不能重复审核"
						: message ||
								`审核操作失败（${response.status}），请稍后重试`,
				);
			}
		} catch (error) {
			console.error("Failed to review contribution:", error);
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

	const getTypeLabel = (type: string) => {
		const typeLabels: Record<string, string> = {
			EVENT_CHECKIN: "活动签到",
			EVENT_FEEDBACK: "活动反馈",
			PROJECT_CREATION: "作品创建",
			PROJECT_UPDATE: "作品更新",
			PROJECT_LIKE: "作品点赞",
			COMMENT_CREATION: "评论发布",
			PROFILE_COMPLETION: "完善资料",
			VOLUNTEER_SERVICE: "志愿服务",
			MANUAL_SUBMISSION: "手动提交",
		};
		return typeLabels[type] || type;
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
			box: HH_ICON_BOX_HOT,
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

	const filterTabs: Array<"ALL" | "PENDING" | "APPROVED" | "REJECTED"> = [
		"ALL",
		"PENDING",
		"APPROVED",
		"REJECTED",
	];

	return (
		<div className={`${HH_CANVAS} space-y-6 p-6`}>
			{/* 页面标题和筛选 */}
			<div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
				<div>
					<h2 className={HH_PAGE_TITLE}>贡献审核中心</h2>
					<p className={`mt-2 ${HH_PAGE_SUB}`}>
						审核用户提交的贡献申请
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
							onClick={() => setFilter(status as any)}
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

			{/* 贡献列表 */}
			<div className="space-y-4">
				{contributions.length === 0 ? (
					<div className={HH_CARD_DASHED}>
						<span className={HH_EMPTY_ICON}>
							<FileText className="h-5 w-5" />
						</span>
						<p className={"mt-4 font-semibold text-hh-ink"}>
							暂无{filter !== "ALL" ? "相关" : ""}贡献记录
						</p>
						<p className={`mt-1 ${HH_MUTED_TEXT}`}>
							切换上方筛选条件查看其他状态
						</p>
					</div>
				) : (
					contributions.map((contribution) => (
						<div key={contribution.id} className={HH_CARD}>
							<div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
								<div className="flex items-start space-x-3">
									<span className={HH_ICON_BOX_SOFT}>
										<User className="h-5 w-5" />
									</span>
									<div>
										<h2 className={HH_H3}>
											{contribution.title}
										</h2>
										<p className={`mt-1 ${HH_MUTED_TEXT}`}>
											{contribution.user.name} (
											{contribution.user.email})
										</p>
									</div>
								</div>
								<div className="flex items-center space-x-2">
									{getStatusBadge(contribution.status)}
									<span className={HH_TAG_SOFT}>
										{contribution.cpValue}积分
									</span>
								</div>
							</div>

							<div className="mt-4 space-y-4">
								{/* 贡献信息 */}
								<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
									<div>
										<div className={`mb-1 ${HH_FIELD}`}>
											贡献类型
										</div>
										<div className={HH_MUTED_TEXT}>
											{getTypeLabel(contribution.type)}
										</div>
									</div>
									<div>
										<div className={`mb-1 ${HH_FIELD}`}>
											提交时间
										</div>
										<div
											className={`flex items-center ${HH_MUTED_TEXT}`}
										>
											<Calendar className="mr-1 h-3 w-3" />
											{new Date(
												contribution.createdAt,
											).toLocaleString("zh-CN")}
										</div>
									</div>
								</div>

								{/* 描述 */}
								{contribution.description && (
									<div>
										<div className={`mb-2 ${HH_FIELD}`}>
											贡献描述
										</div>
										<div className={HH_BLOCK_SOFT}>
											{contribution.description}
										</div>
									</div>
								)}

								{/* 证据链接 */}
								{contribution.evidence && (
									<div>
										<div className={`mb-2 ${HH_FIELD}`}>
											相关证据
										</div>
										<a
											href={contribution.evidence}
											target="_blank"
											rel="noopener noreferrer"
											className="text-sm font-medium text-hh-orange-d hover:underline"
										>
											查看证据 →
										</a>
									</div>
								)}

								{/* 审核操作 (仅待审核状态显示)——写动作零点击 */}
								{contribution.status === "PENDING" && (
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
														id: contribution.id,
														action: "APPROVE",
													})
												}
												disabled={
													reviewing ===
													contribution.id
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
														id: contribution.id,
														action: "REJECT",
													})
												}
												disabled={
													reviewing ===
													contribution.id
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

			{/* FE-5：审核通过/驳回二次确认（受控 open，确认回调执行原审核提交，payload 不变） */}
			<AlertDialog
				open={confirmReview !== null}
				onOpenChange={(open) => !open && setConfirmReview(null)}
			>
				<AlertDialogContent className={HH_DIALOG_CONTENT}>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							{confirmReview?.action === "REJECT"
								? "确认驳回该贡献审核？"
								: "确认通过该贡献审核？"}
						</AlertDialogTitle>
						<AlertDialogDescription className={HH_DIALOG_DESC}>
							{confirmReview?.action === "REJECT"
								? "驳回后立即生效并记录审核备注，贡献者可在贡献记录中查看结果。"
								: "通过后立即按贡献类型发放积分并记录审核备注，结果对全站生效。"}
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
										confirmReview.id,
										confirmReview.action,
									);
								}
								setConfirmReview(null);
							}}
						>
							{confirmReview?.action === "REJECT"
								? "确认驳回"
								: "确认通过"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
