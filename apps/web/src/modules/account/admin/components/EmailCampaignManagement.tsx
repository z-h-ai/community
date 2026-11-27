"use client";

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
import {
	Edit,
	Eye,
	Mail,
	Plus,
	Search,
	Send,
	Trash2,
	Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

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
	/** AD-2（T-ADMIN-V32-01）：列表 API 附带的 FAILED job 计数（现有值组合区分部分失败） */
	failedJobs?: number;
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

export function EmailCampaignManagement() {
	const [campaigns, setCampaigns] = useState<EmailCampaign[]>([]);
	const [loading, setLoading] = useState(true);
	const [searchTerm, setSearchTerm] = useState("");
	const [statusFilter, setStatusFilter] = useState("all");
	const [typeFilter, setTypeFilter] = useState("all");
	const [pagination, setPagination] = useState({
		page: 1,
		limit: 20,
		total: 0,
		totalPages: 0,
	});
	// ADM-03（工单 T-ADMIN-FIX-01）：群发前置确认闸门——先弹窗列活动名与收件人数，
	// 确认后才调用既有 POST /send 端点（端点与 payload 零改动）。
	const [campaignToSend, setCampaignToSend] = useState<EmailCampaign | null>(
		null,
	);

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
				`/api/admin/emails/campaigns?${params}`,
			);
			if (response.ok) {
				const data = await response.json();
				setCampaigns(data.campaigns);
				setPagination(data.pagination);
			}
		} catch (error) {
			console.error("Failed to fetch campaigns:", error);
		} finally {
			setLoading(false);
		}
	};

	const sendCampaign = async (campaignId: string) => {
		try {
			const response = await fetch(
				`/api/admin/emails/campaigns/${campaignId}/send`,
				{
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({ confirm: true }), // ADMIN-08: send 需显式确认
				},
			);
			if (response.ok) {
				const data = await response.json();
				alert(
					`活动发送已启动，预计发送给 ${data.recipientCount} 个用户`,
				);
				fetchCampaigns();
			}
		} catch (error) {
			console.error("Failed to send campaign:", error);
			alert("发送失败");
		}
	};

	const deleteCampaign = async (campaignId: string) => {
		if (!confirm("确定要删除这个邮件活动吗？此操作无法撤销。")) {
			return;
		}

		try {
			const response = await fetch(
				`/api/admin/emails/campaigns/${campaignId}`,
				{
					method: "DELETE",
				},
			);
			if (response.ok) {
				fetchCampaigns();
			}
		} catch (error) {
			console.error("Failed to delete campaign:", error);
			alert("删除失败");
		}
	};

	const getStatusBadge = (status: string, failedJobs = 0, sentCount = 0) => {
		const statusConfig = {
			DRAFT: { variant: "secondary" as const, text: "草稿" },
			SCHEDULED: { variant: "default" as const, text: "已安排" },
			SENDING: { variant: "destructive" as const, text: "发送中" },
			COMPLETED: { variant: "outline" as const, text: "已完成" },
			CANCELLED: { variant: "secondary" as const, text: "已取消" },
			// AD-2（T-ADMIN-V32-01）：FAILED 用现有值组合细分——
			// FAILED + sentCount>0 + failedJobs>0 = 部分失败；sentCount=0 = 全部失败
			FAILED:
				sentCount > 0 && failedJobs > 0
					? { variant: "destructive" as const, text: "部分失败" }
					: { variant: "destructive" as const, text: "失败" },
		};
		return (
			statusConfig[status as keyof typeof statusConfig] ||
			statusConfig.DRAFT
		);
	};

	const getTypeBadge = (type: string) => {
		// FE-3（工单 T-ADMIN-V31-01）：类型徽章五族花火化，与页级
		// HH_EMAILS_SCOPE 既有徽章映射同值（huahuo-emails.ts §11.1 推导）：
		// NEWSLETTER→ink（墨底白字）、NOTIFICATION→hot（orange-soft/orange-d，
		// 亦为兜底族）、MARKETING→muted（fill/muted）、SYSTEM→warn 对、
		// ANNOUNCEMENT→soft（fill/ink）；彩虹 -100 类清零。
		const typeConfig = {
			NEWSLETTER: { text: "周报", color: "bg-hh-ink text-hh-white" },
			NOTIFICATION: {
				text: "通知",
				color: "bg-hh-orange-soft text-hh-orange-d",
			},
			MARKETING: { text: "营销", color: "bg-hh-fill text-hh-muted" },
			SYSTEM: { text: "系统", color: "bg-hh-warn-bg text-hh-warn-text" },
			ANNOUNCEMENT: { text: "公告", color: "bg-hh-fill text-hh-ink" },
		};
		const config =
			typeConfig[type as keyof typeof typeConfig] ||
			typeConfig.NOTIFICATION;
		return (
			<span
				className={`px-2 py-1 rounded-full text-xs font-medium ${config.color}`}
			>
				{config.text}
			</span>
		);
	};

	const filteredCampaigns = campaigns.filter(
		(campaign) =>
			campaign.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
			campaign.subject.toLowerCase().includes(searchTerm.toLowerCase()),
	);

	if (loading) {
		return (
			<div className="p-6">
				<div className="animate-pulse space-y-6">
					<div className="h-8 bg-muted rounded w-64" />
					<div className="h-96 bg-muted rounded" />
				</div>
			</div>
		);
	}

	return (
		<div className="p-6 space-y-6">
			{/* 页面标题 */}
			<div className="flex items-center justify-between">
				<div>
					<h2 className="text-3xl font-bold">邮件活动管理</h2>
					<p className="text-muted-foreground mt-2">
						创建和管理全站邮件发送活动
					</p>
					{/* FE-1（工单 T-ADMIN-V31-01）：返回总览入口，三页互链同语言 */}
					<Link
						href="/admin/emails/dashboard"
						className="mt-3 inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold text-hh-muted transition-[background,color] duration-150 ease-hh hover:bg-hh-orange-soft hover:text-hh-orange-d"
					>
						← 返回总览
					</Link>
				</div>
				<Button>
					<Plus className="w-4 h-4 mr-2" />
					创建活动
				</Button>
			</div>

			{/* 活动统计概览 */}
			<div className="grid grid-cols-1 md:grid-cols-4 gap-6">
				<Card>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className="text-sm font-medium">
							总活动数
						</CardTitle>
						<Mail className="h-4 w-4 text-muted-foreground" />
					</CardHeader>
					<CardContent>
						<div className="text-2xl font-bold">
							{pagination.total}
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className="text-sm font-medium">
							发送中
						</CardTitle>
						<Send className="h-4 w-4 text-muted-foreground" />
					</CardHeader>
					<CardContent>
						<div className="text-2xl font-bold text-green-600">
							{
								campaigns.filter((c) => c.status === "SENDING")
									.length
							}
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className="text-sm font-medium">
							总发送量
						</CardTitle>
						<Users className="h-4 w-4 text-muted-foreground" />
					</CardHeader>
					<CardContent>
						<div className="text-2xl font-bold">
							{campaigns
								.reduce((sum, c) => sum + c.sentCount, 0)
								.toLocaleString()}
						</div>
					</CardContent>
				</Card>

				<Card>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className="text-sm font-medium">
							平均打开率
						</CardTitle>
						<Eye className="h-4 w-4 text-muted-foreground" />
					</CardHeader>
					<CardContent>
						<div className="text-2xl font-bold text-blue-600">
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
			<Card>
				<CardHeader>
					<CardTitle>邮件活动列表</CardTitle>
					<CardDescription>管理您的邮件发送活动</CardDescription>
				</CardHeader>
				<CardContent>
					{/* 搜索和筛选 */}
					{/* DARK-R1-ADMIN 票4：窄视口一行放不下 搜索+两个 w-32 触发器（min-content 溢出 50px）→
					    space-x-4 改 gap-4 并允许换行；搜索框窄屏独占整行，两个筛选器半宽并排（sm 起恢复原布局）。 */}
					<div className="flex flex-wrap items-center gap-4 mb-6">
						<div className="relative min-w-0 w-full sm:w-auto sm:flex-1">
							{/* pl-10! 压过页级叠压 HH_EMAILS_SCOPE 的 [&_input]:px-3.5（PV-ADMIN-001）；
							    top-3.5 对齐叠压 h-11 输入框的图标垂直居中（h-10 时代为 top-3） */}
							<Search className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
							<Input
								placeholder="搜索活动标题或主题..."
								value={searchTerm}
								onChange={(e) => setSearchTerm(e.target.value)}
								className="pl-10!"
							/>
						</div>
						<Select
							value={statusFilter}
							onValueChange={setStatusFilter}
						>
							<SelectTrigger className="w-[calc(50%-12px)] sm:w-32">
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
							<SelectTrigger className="w-[calc(50%-12px)] sm:w-32">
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

					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>活动信息</TableHead>
								<TableHead>类型</TableHead>
								<TableHead>状态</TableHead>
								<TableHead>发送统计</TableHead>
								<TableHead>创建时间</TableHead>
								<TableHead>操作</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{filteredCampaigns.map((campaign) => {
								const statusConfig = getStatusBadge(
									campaign.status,
									campaign.failedJobs ?? 0,
									campaign.sentCount ?? 0,
								);
								return (
									<TableRow key={campaign.id}>
										<TableCell>
											<div>
												<div className="font-medium">
													{campaign.title}
												</div>
												<div className="text-sm text-muted-foreground truncate max-w-xs">
													{campaign.subject}
												</div>
												<div className="text-xs text-muted-foreground">
													创建者:{" "}
													{campaign.creator.name}
												</div>
											</div>
										</TableCell>
										<TableCell>
											{getTypeBadge(campaign.type)}
										</TableCell>
										<TableCell>
											<Badge
												variant={statusConfig.variant}
											>
												{statusConfig.text}
											</Badge>
										</TableCell>
										<TableCell>
											<div className="text-sm">
												<div>
													发送:{" "}
													{campaign.sentCount.toLocaleString()}
												</div>
												{(campaign.failedJobs ?? 0) >
													0 && (
													<div className="text-destructive">
														失败:{" "}
														{(
															campaign.failedJobs ??
															0
														).toLocaleString()}
													</div>
												)}
												<div>
													投递:{" "}
													{campaign.deliveredCount.toLocaleString()}
												</div>
												<div>
													打开:{" "}
													{campaign.openedCount.toLocaleString()}
												</div>
											</div>
										</TableCell>
										<TableCell>
											<div className="text-sm">
												{new Date(
													campaign.createdAt,
												).toLocaleDateString()}
											</div>
											{campaign.sentAt && (
												<div className="text-xs text-muted-foreground">
													发送:{" "}
													{new Date(
														campaign.sentAt,
													).toLocaleDateString()}
												</div>
											)}
										</TableCell>
										<TableCell>
											<div className="flex items-center space-x-2">
												<Button
													size="sm"
													variant="outline"
												>
													<Eye className="w-4 h-4" />
												</Button>
												{campaign.status ===
													"DRAFT" && (
													<>
														<Button
															size="sm"
															variant="outline"
														>
															<Edit className="w-4 h-4" />
														</Button>
														<Button
															size="sm"
															onClick={() =>
																setCampaignToSend(
																	campaign,
																)
															}
														>
															<Send className="w-4 h-4" />
														</Button>
														<Button
															size="sm"
															variant="outline"
															onClick={() =>
																deleteCampaign(
																	campaign.id,
																)
															}
														>
															<Trash2 className="w-4 h-4" />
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

					{/* 分页 */}
					<div className="flex items-center justify-between mt-6">
						<div className="text-sm text-muted-foreground">
							显示 {(pagination.page - 1) * pagination.limit + 1}{" "}
							-{" "}
							{Math.min(
								pagination.page * pagination.limit,
								pagination.total,
							)}
							共 {pagination.total} 项
						</div>
						<div className="flex space-x-2">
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
							>
								下一页
							</Button>
						</div>
					</div>
				</CardContent>
			</Card>

			{/* 群发确认闸门（工单 T-ADMIN-FIX-01 ADM-03）：弹窗列活动名与收件人数，
				确认后才调用既有 POST /send 端点；端点与 payload 零改动 */}
			<AlertDialog
				open={!!campaignToSend}
				onOpenChange={(open) => {
					if (!open) {
						setCampaignToSend(null);
					}
				}}
			>
				{/* MODAL-FIT-R1：确认类显式定档 md（SHELL 拟改共享默认 2xl，实例须自写宽度） */}
				<AlertDialogContent className="sm:max-w-md">
					<AlertDialogHeader>
						<AlertDialogTitle>确认发送邮件活动</AlertDialogTitle>
						<AlertDialogDescription>
							即将发送活动「{campaignToSend?.title}」（主题：
							{campaignToSend?.subject}），预计覆盖{" "}
							{campaignToSend?.recipientCount ?? 0} 位收件人。
							<br />
							发送后邮件将立即进入发送队列，请确认收件范围无误。
						</AlertDialogDescription>
					</AlertDialogHeader>
					<AlertDialogFooter>
						<AlertDialogCancel>取消</AlertDialogCancel>
						<AlertDialogAction
							onClick={() => {
								if (campaignToSend) {
									sendCampaign(campaignToSend.id);
								}
								setCampaignToSend(null);
							}}
						>
							确认发送
						</AlertDialogAction>
					</AlertDialogFooter>
				</AlertDialogContent>
			</AlertDialog>
		</div>
	);
}
