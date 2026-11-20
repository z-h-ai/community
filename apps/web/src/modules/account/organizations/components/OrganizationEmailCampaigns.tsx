"use client";

import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_GROUP_TITLE,
	HH_H3,
	HH_INPUT,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_SELECT_TRIGGER,
	HH_STAT_NUM,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TAG_HOT,
	HH_TAG_INK,
	HH_TAG_MUTED,
	HH_TAG_SOFT,
	HH_TAG_WARN,
} from "@account/organizations/components/huahuo-org-settings";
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
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Input } from "@community/ui/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import { Eye, Mail, Search, Send, Trash2, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface EmailCampaign {
	id: string;
	title: string;
	description?: string;
	type: string;
	status: string;
	subject: string;
	templateId: string;
	recipientCount: number;
	sentCount: number;
	deliveredCount: number;
	openedCount: number;
	clickedCount: number;
	createdAt: string;
	sentAt?: string;
	scheduledAt?: string;
	creator: {
		name: string;
		email: string;
	};
	_count: {
		jobs: number;
	};
}

/**
 * 值表 §10.5 `.tag` 三族 + P058 活动管理同族状态映射（花火无红色系）：
 * DRAFT→muted / SCHEDULED→soft（fill/ink）/ SENDING→hot（橙浅底橙深字，进行中）/
 * COMPLETED→ink（选中 ink 底白字档，已完结）/ CANCELLED·FAILED→warn（唯一警告色对
 * #FFF4D6/#8A6400）。类型徽章五档同族轮换，不引入蓝/绿/紫/黄/红。
 */
const STATUS_TAG_CLASS: Record<string, string> = {
	DRAFT: HH_TAG_MUTED,
	SCHEDULED: HH_TAG_SOFT,
	SENDING: HH_TAG_HOT,
	COMPLETED: HH_TAG_INK,
	CANCELLED: HH_TAG_WARN,
	FAILED: HH_TAG_WARN,
};

const STATUS_LABEL: Record<string, string> = {
	DRAFT: "草稿",
	SCHEDULED: "已安排",
	SENDING: "发送中",
	COMPLETED: "已完成",
	CANCELLED: "已取消",
	FAILED: "失败",
};

const TYPE_TAG_CLASS: Record<string, string> = {
	NEWSLETTER: HH_TAG_MUTED,
	NOTIFICATION: HH_TAG_SOFT,
	MARKETING: HH_TAG_HOT,
	SYSTEM: HH_TAG_INK,
	ANNOUNCEMENT: HH_TAG_WARN,
};

const TYPE_LABEL: Record<string, string> = {
	NEWSLETTER: "周报",
	NOTIFICATION: "通知",
	MARKETING: "营销",
	SYSTEM: "系统",
	ANNOUNCEMENT: "公告",
};

// GAP-11：弹层语言（值表 §10.6 `.box` 同族档；org settings 常量模块无此档，
// 按「同值复写、取值源唯一」先例在本域文件内复写，不跨域补导出）
const HH_DIALOG_CONTENT =
	"max-h-[90vh] gap-4 overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg";
const HH_DIALOG_TITLE = "text-lg leading-[1.3] font-extrabold text-hh-ink";
const HH_DIALOG_ACTION = `${HH_BTN_PRIMARY} ${HH_BTN_SM}`;
const HH_DIALOG_CANCEL = `rounded-full border-0 bg-hh-surface text-hh-ink shadow-hh hover:border-transparent hover:bg-hh-fill hover:text-hh-ink ${HH_BTN_SM}`;

export function OrganizationEmailCampaigns() {
	const params = useParams();
	const organizationSlug = (params.slug ?? params.organizationSlug) as string;
	const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [searchTerm, setSearchTerm] = useState("");
	const [statusFilter, setStatusFilter] = useState("all");
	const [typeFilter, setTypeFilter] = useState("all");
	const [pagination, setPagination] = useState({
		page: 1,
		limit: 20,
		total: 0,
		totalPages: 0,
	});
	// GAP-11：群发/删除走 AlertDialog 二次确认（风险对齐：删除有确认，发送也要有）
	const [confirmAction, setConfirmAction] = useState<
		| { kind: "send"; campaignId: string; campaignTitle: string }
		| { kind: "delete"; campaignId: string; campaignTitle: string }
		| null
	>(null);
	const [confirmBusy, setConfirmBusy] = useState(false);

	useEffect(() => {
		fetchCampaigns();
	}, [pagination.page, statusFilter, typeFilter]);

	const fetchCampaigns = async () => {
		try {
			const params = new URLSearchParams({
				page: pagination.page.toString(),
				limit: pagination.limit.toString(),
			});

			if (statusFilter !== "all") {
				params.append("status", statusFilter);
			}
			if (typeFilter !== "all") {
				params.append("type", typeFilter);
			}

			const response = await fetch(
				`/api/organizations/${organizationSlug}/admin/emails/campaigns?${params}`,
			);
			if (response.ok) {
				const data = await response.json();
				setCampaigns(data.campaigns);
				setPagination(data.pagination);
				setLoadFailed(false);
			} else {
				// GAP-09：失败落 loadFailed，不再永远骨架（P055 先例）
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch campaigns:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	const sendCampaign = (campaignId: string, campaignTitle: string) => {
		setConfirmAction({ kind: "send", campaignId, campaignTitle });
	};

	const deleteCampaign = (campaignId: string, campaignTitle: string) => {
		setConfirmAction({ kind: "delete", campaignId, campaignTitle });
	};

	const runConfirmedAction = async () => {
		if (!confirmAction) {
			return;
		}
		setConfirmBusy(true);
		try {
			const { kind, campaignId } = confirmAction;
			const response =
				kind === "send"
					? await fetch(
							`/api/organizations/${organizationSlug}/admin/emails/campaigns/${campaignId}/send`,
							{ method: "POST" },
						)
					: await fetch(
							`/api/organizations/${organizationSlug}/admin/emails/campaigns/${campaignId}`,
							{ method: "DELETE" },
						);

			if (response.ok) {
				if (kind === "send") {
					const data = await response.json();
					toast.success(
						`活动发送已启动，预计发送给 ${data.recipientCount} 个组织成员`,
					);
				} else {
					toast.success("邮件活动已删除");
				}
				fetchCampaigns();
				setConfirmAction(null);
			} else {
				toast.error(
					kind === "send"
						? "发送失败，请稍后重试"
						: "删除失败，请稍后重试",
				);
			}
		} catch (error) {
			console.error("Failed to run campaign action:", error);
			toast.error(
				confirmAction.kind === "send" ? "发送失败" : "删除失败",
			);
		} finally {
			setConfirmBusy(false);
		}
	};

	const getTypeBadge = (type: string) => (
		<span className={TYPE_TAG_CLASS[type] ?? HH_TAG_MUTED}>
			{TYPE_LABEL[type] ?? TYPE_LABEL.NOTIFICATION}
		</span>
	);

	const filteredCampaigns = campaigns.filter(
		(campaign) =>
			campaign.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
			campaign.subject.toLowerCase().includes(searchTerm.toLowerCase()),
	);

	if (loadFailed) {
		// GAP-09：加载失败 = 虚线卡 + 说明 + 重试（P055 先例，不伪装空态）
		return (
			<div className={cn(HH_CARD_DASHED, "py-10")}>
				<p className="text-sm font-semibold text-hh-ink">
					邮件活动列表加载失败
				</p>
				<p className={cn("mt-1", HH_PAGE_SUB)}>
					网络或服务暂时不可用，请稍后重试。
				</p>
				<Button
					variant="outline"
					size="sm"
					className={cn(HH_BTN_GHOST, HH_BTN_SM, "mt-4")}
					onClick={() => {
						setLoading(true);
						fetchCampaigns();
					}}
				>
					重试
				</Button>
			</div>
		);
	}

	if (loading) {
		return (
			<div className="animate-pulse space-y-6">
				<div className="h-8 w-64 rounded-[14px] bg-hh-fill" />
				<div className="h-96 rounded-[24px] bg-hh-fill" />
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* 页内区块标题（壳层 layout 持有 .h1，此处为 .sec-title 20/800）。
				GAP-24：原「创建活动」死按钮移除——P056 无创建表单页，等创建表单
				落地后再恢复入口（见 OUTBOX 登记） */}
			<div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
				<div>
					<h2 className={HH_SEC_TITLE}>组织邮件活动管理</h2>
					<p className={HH_PAGE_SUB}>创建和管理组织邮件发送活动</p>
				</div>
			</div>

			{/* 活动统计概览（值表 §10.2 .card + §2.2 .num：大数字一律 ink） */}
			<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总活动数
						</CardTitle>
						<Mail className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>{pagination.total}</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>发送中</CardTitle>
						<Send className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className="font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-orange-d">
							{
								campaigns.filter((c) => c.status === "SENDING")
									.length
							}
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总发送量
						</CardTitle>
						<Users className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{campaigns
								.reduce((sum, c) => sum + c.sentCount, 0)
								.toLocaleString()}
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							平均打开率
						</CardTitle>
						<Eye className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{campaigns.length > 0
								? Math.round(
										campaigns.reduce(
											(sum, c) =>
												sum +
												(c.sentCount > 0
													? (c.openedCount /
															c.sentCount) *
														100
													: 0),
											0,
										) / campaigns.length,
									)
								: 0}
							%
						</div>
					</CardContent>
				</Card>
			</div>

			{/* 活动列表 */}
			<Card className={HH_CARD}>
				<CardHeader>
					<CardTitle className={HH_H3}>邮件活动列表</CardTitle>
					<CardDescription className={HH_META}>
						管理您的组织邮件发送活动
					</CardDescription>
				</CardHeader>
				<CardContent>
					{/* 搜索和筛选（值表 §10.3 `.input` + §10.4 token 版 `.select`） */}
					<div className="mb-6 flex flex-col items-start gap-4 sm:flex-row sm:items-center">
						<div className="relative w-full flex-1">
							<Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-hh-muted" />
							<Input
								placeholder="搜索活动标题或主题..."
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
								className={cn("pl-10", HH_INPUT)}
							/>
						</div>
						<Select
							value={statusFilter}
							onValueChange={setStatusFilter}
						>
							<SelectTrigger
								className={`${HH_SELECT_TRIGGER} w-full sm:w-32`}
							>
								<SelectValue placeholder="状态筛选" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">全部状态</SelectItem>
								<SelectItem value="DRAFT">草稿</SelectItem>
								<SelectItem value="SCHEDULED">
									已安排
								</SelectItem>
								<SelectItem value="SENDING">发送中</SelectItem>
								<SelectItem value="COMPLETED">
									已完成
								</SelectItem>
							</SelectContent>
						</Select>
						<Select
							value={typeFilter}
							onValueChange={setTypeFilter}
						>
							<SelectTrigger
								className={`${HH_SELECT_TRIGGER} w-full sm:w-32`}
							>
								<SelectValue placeholder="类型筛选" />
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="all">全部类型</SelectItem>
								<SelectItem value="NEWSLETTER">周报</SelectItem>
								<SelectItem value="NOTIFICATION">
									通知
								</SelectItem>
								<SelectItem value="MARKETING">营销</SelectItem>
								<SelectItem value="SYSTEM">系统</SelectItem>
								<SelectItem value="ANNOUNCEMENT">
									公告
								</SelectItem>
							</SelectContent>
						</Select>
					</div>

					{/* 值表 §11.1 管理表格推导（HH_TABLE_*：表头 fill/muted 12px、行 14px、下边 line） */}
					<div className={HH_TABLE_CONTAINER}>
						<Table>
							<TableHeader>
								<TableRow className="hover:bg-transparent">
									<TableHead className={HH_TABLE_HEAD}>
										活动信息
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										类型
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										状态
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										发送统计
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										创建时间
									</TableHead>
									<TableHead className={HH_TABLE_HEAD}>
										操作
									</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{filteredCampaigns.map((campaign) => {
									return (
										<TableRow key={campaign.id}>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<div>
													<div className="text-sm font-semibold text-hh-ink">
														{campaign.title}
													</div>
													<div className="max-w-xs truncate text-sm leading-[1.6] text-hh-muted">
														{campaign.subject}
													</div>
													<div className={HH_META}>
														创建者:{" "}
														{campaign.creator.name}
													</div>
												</div>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												{getTypeBadge(campaign.type)}
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<span
													className={
														STATUS_TAG_CLASS[
															campaign.status
														] ?? HH_TAG_MUTED
													}
												>
													{STATUS_LABEL[
														campaign.status
													] ?? STATUS_LABEL.DRAFT}
												</span>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<div className={HH_META}>
													<div>
														发送:{" "}
														<span className="font-brand tabular-nums">
															{campaign.sentCount.toLocaleString()}
														</span>
													</div>
													<div>
														投递:{" "}
														<span className="font-brand tabular-nums">
															{campaign.deliveredCount.toLocaleString()}
														</span>
													</div>
													<div>
														打开:{" "}
														<span className="font-brand tabular-nums">
															{campaign.openedCount.toLocaleString()}
														</span>
													</div>
												</div>
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<div className={HH_META}>
													{new Date(
														campaign.createdAt,
													).toLocaleDateString()}
												</div>
												{campaign.sentAt && (
													<div className={HH_META}>
														发送:{" "}
														{new Date(
															campaign.sentAt,
														).toLocaleDateString()}
													</div>
												)}
											</TableCell>
											<TableCell
												className={HH_TABLE_CELL}
											>
												<div className="flex items-center gap-2">
													{/* GAP-24：原「查看/编辑」死按钮移除——无对应详情/编辑页，
														保留会误导操作预期（见 OUTBOX 登记） */}
													{campaign.status ===
														"DRAFT" && (
														<>
															<Button
																size="sm"
																onClick={() =>
																	sendCampaign(
																		campaign.id,
																		campaign.title,
																	)
																}
																className={`${HH_BTN_PRIMARY} ${HH_BTN_SM}`}
															>
																<Send className="h-4 w-4" />
															</Button>
															<Button
																size="sm"
																variant="outline"
																aria-label="删除活动"
																onClick={() =>
																	deleteCampaign(
																		campaign.id,
																		campaign.title,
																	)
																}
																className={`${HH_BTN_GHOST} ${HH_BTN_SM} ${HH_BTN_DANGER_TEXT}`}
															>
																<Trash2 className="h-4 w-4" />
															</Button>
														</>
													)}
												</div>
											</TableCell>
										</TableRow>
									);
								})}
							</TableBody>
						</Table>

						{/* 零样本说明（值表 §10.2 `.card.dashed` 空态标准容器） */}
						{filteredCampaigns.length === 0 && (
							<div className="border-t border-hh-line px-6 py-10 text-center">
								<Mail className="mx-auto mb-3 h-8 w-8 text-hh-muted" />
								<p className={HH_MUTED_TEXT}>
									{campaigns.length === 0
										? "本组织还没有邮件活动，创建后可在这里管理草稿与已发送记录。"
										: "没有符合筛选条件的邮件活动，请调整搜索或筛选条件。"}
								</p>
							</div>
						)}
					</div>

					{/* 分页（值表 §10.1 `.btn-ghost .btn-sm`） */}
					<div className="mt-6 flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-center">
						<div className={HH_MUTED_TEXT}>
							显示 {(pagination.page - 1) * pagination.limit + 1}{" "}
							-{" "}
							{Math.min(
								pagination.page * pagination.limit,
								pagination.total,
							)}
							，共 {pagination.total} 项
						</div>
						<div className="flex gap-2">
							<Button
								variant="outline"
								size="sm"
								disabled={pagination.page <= 1}
								onClick={() =>
									setPagination((prev) => ({
										...prev,
										page: prev.page - 1,
									}))
								}
								className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
							>
								上一页
							</Button>
							<Button
								variant="outline"
								size="sm"
								disabled={
									pagination.page >= pagination.totalPages
								}
								onClick={() =>
									setPagination((prev) => ({
										...prev,
										page: prev.page + 1,
									}))
								}
								className={`${HH_BTN_GHOST} ${HH_BTN_SM}`}
							>
								下一页
							</Button>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* GAP-11：发送/删除二次确认（D-7：destructive = ghost 壳 + orange-d 字） */}
			<AlertDialog
				open={confirmAction !== null}
				onOpenChange={(open) => {
					if (!open && !confirmBusy) {
						setConfirmAction(null);
					}
				}}
			>
				<AlertDialogContent className={HH_DIALOG_CONTENT}>
					<AlertDialogHeader>
						<AlertDialogTitle className={HH_DIALOG_TITLE}>
							{confirmAction?.kind === "delete"
								? "确认删除邮件活动"
								: "确认发送邮件活动"}
						</AlertDialogTitle>
						<AlertDialogDescription>
							{confirmAction?.kind === "delete"
								? `「${confirmAction.campaignTitle}」将被永久删除，此操作不可撤销。`
								: `「${confirmAction?.campaignTitle ?? ""}」将向本组织全体可接收成员的邮箱发送，请确认内容无误。`}
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel
							className={HH_DIALOG_CANCEL}
							disabled={confirmBusy}
						>
							取消
						</AlertDialogCancel>
						<AlertDialogAction
							className={HH_DIALOG_ACTION}
							disabled={confirmBusy}
							onClick={(event) => {
								event.preventDefault();
								runConfirmedAction();
							}}
						>
							{confirmBusy
								? confirmAction?.kind === "delete"
									? "删除中..."
									: "发送中..."
								: confirmAction?.kind === "delete"
									? "确认删除"
									: "确认发送"}
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
