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
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_STAT_NUM,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@account/organizations/components/huahuo-org-settings";
import { cn } from "@community/lib-shared/utils";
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
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	Calendar,
	CheckCircle,
	Clock,
	Eye,
	Trophy,
	User,
	XCircle,
} from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface OrganizationContribution {
	id: string;
	userId: string;
	userName: string;
	userEmail: string;
	type: string;
	title: string;
	description: string;
	requestedCpValue: number;
	approvedCpValue?: number;
	// OR-1（T-ORG-V32-01）：状态值对齐后端 VFY-ORG-13 大写枚举口径
	//（GET /:slug/contributions 返回 DB 原值 PENDING/APPROVED/REJECTED/REVISED），
	// 原小写联合类型与全部字面量比较失配 → 各 tab 筛选恒空、计数恒 0
	status: "PENDING" | "APPROVED" | "REJECTED" | "REVISED";
	submittedAt: string;
	reviewedAt?: string;
	evidenceUrl?: string;
	reviewComment?: string;
}

export function OrganizationContributionsAdmin() {
	// GAP-38：slug 取值源唯一——useParams 取代 window.location 魔法下标
	const params = useParams();
	const [contributions, setContributions] = useState<
		OrganizationContribution[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [activeTab, setActiveTab] = useState("PENDING");

	useEffect(() => {
		fetchContributions();
	}, []);

	const fetchContributions = async () => {
		try {
			const orgSlug = params.slug as string;
			const response = await fetch(
				`/api/organizations/${orgSlug}/contributions`,
			);
			if (response.ok) {
				const data = await response.json();
				setContributions(data.contributions || []);
				setLoadFailed(false);
			} else {
				// GAP-09：失败落 loadFailed，不再永远骨架（P055 先例）
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch contributions:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	const handleContributionAction = async (
		contributionId: string,
		action: "approve" | "reject",
		approvedCpValue?: number,
		comment?: string,
	) => {
		try {
			const orgSlug = params.slug as string;
			const response = await fetch(
				`/api/organizations/${orgSlug}/contributions/${contributionId}`,
				{
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						action,
						approvedCpValue,
						comment,
					}),
				},
			);
			if (response.ok) {
				fetchContributions();
				toast.success(
					action === "approve" ? "已批准该贡献" : "已拒绝该贡献",
				);
			} else {
				// GAP-10：审核动作失败不再静默（判定/请求零改动，仅补反馈）
				const errorData = await response
					.json()
					.catch(() => ({}) as { error?: string });
				toast.error(errorData.error || "贡献审核操作失败，请稍后重试");
			}
		} catch (error) {
			console.error("Failed to handle contribution:", error);
			toast.error("贡献审核请求未完成");
		}
	};

	const getStatusBadge = (status: string) => {
		// 值表 §10.5 三色标签（P041 先例，零红）：待审核 warn / 已批准 hot / 已拒绝 muted
		// OR-1：键对齐大写枚举；原 organization_approved 在 DB 枚举中不存在
		//（ContributionStatus = PENDING/APPROVED/REJECTED/REVISED），改映射真实
		// REVISED「已修订」——原死 tab 恒空、REVISED 记录无处置身
		const statusConfig = {
			PENDING: {
				className: HH_TAG_WARN,
				text: "待组织审核",
				icon: Clock,
			},
			REVISED: {
				className: HH_TAG_HOT,
				text: "已修订",
				icon: CheckCircle,
			},
			APPROVED: {
				className: HH_TAG_HOT,
				text: "已批准",
				icon: CheckCircle,
			},
			REJECTED: {
				className: HH_TAG_MUTED,
				text: "已拒绝",
				icon: XCircle,
			},
		};
		return (
			statusConfig[status as keyof typeof statusConfig] ||
			statusConfig.PENDING
		);
	};

	// OR-1：筛选比较与 tab 值统一对齐大写枚举
	const getFilteredContributions = () => {
		switch (activeTab) {
			case "PENDING":
				return contributions.filter((c) => c.status === "PENDING");
			case "REVISED":
				return contributions.filter((c) => c.status === "REVISED");
			case "APPROVED":
				return contributions.filter((c) => c.status === "APPROVED");
			case "REJECTED":
				return contributions.filter((c) => c.status === "REJECTED");
			default:
				return contributions;
		}
	};

	if (loadFailed) {
		// GAP-09：加载失败 = 虚线卡 + 说明 + 重试（P055 先例，不伪装空态）
		return (
			<div className={cn(HH_CARD_DASHED, "py-10")}>
				<p className="text-sm font-semibold text-hh-ink">
					贡献记录加载失败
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
						fetchContributions();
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

	const filteredContributions = getFilteredContributions();
	const pendingCount = contributions.filter(
		(c) => c.status === "PENDING",
	).length;
	const totalCpValue = contributions
		.filter((c) => c.status === "APPROVED")
		.reduce((sum, c) => sum + (c.approvedCpValue || 0), 0);

	return (
		<div className="space-y-6">
			{/* 页面标题（壳层 layout 持有 .h1，此处为区块标题 20/800） */}
			<div className="flex items-center justify-between">
				<div>
					<h2 className={HH_SEC_TITLE}>贡献管理</h2>
					<p className={HH_PAGE_SUB}>审核组织成员贡献申请</p>
				</div>
				{pendingCount > 0 && (
					// 值表 §10.5 .tag.warn：待办数唯一警告色对（#FFF4D6/#8A6400，P041 先例）
					<Badge className={HH_TAG_WARN}>
						{pendingCount} 个待审核
					</Badge>
				)}
			</div>

			{/* 贡献统计概览（值表 §10.2 .card + §2.2 .num：统计大数字一律 ink） */}
			<div className="grid grid-cols-1 md:grid-cols-4 gap-6">
				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总贡献申请
						</CardTitle>
						<Trophy className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{contributions.length}
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>待审核</CardTitle>
						<Clock className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>{pendingCount}</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							已批准贡献值
						</CardTitle>
						<CheckCircle className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>{totalCpValue}</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							审核通过率
						</CardTitle>
						<CheckCircle className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{contributions.length > 0
								? Math.round(
										(contributions.filter(
											(c) => c.status === "APPROVED",
										).length /
											contributions.length) *
											100,
									)
								: 0}
							%
						</div>
					</CardContent>
				</Card>
			</div>

			{/* 贡献申请列表 */}
			<Card className={HH_CARD}>
				<CardHeader>
					<CardTitle className={HH_H3}>贡献申请</CardTitle>
					<CardDescription className={HH_META}>
						组织成员的贡献申请管理
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Tabs
						value={activeTab}
						onValueChange={setActiveTab}
						className="space-y-4"
					>
						<TabsList className={HH_TABS_LIST}>
							<TabsTrigger
								value="PENDING"
								className={HH_TABS_TRIGGER}
							>
								待审核 (
								{
									contributions.filter(
										(c) => c.status === "PENDING",
									).length
								}
								)
							</TabsTrigger>
							<TabsTrigger
								value="REVISED"
								className={HH_TABS_TRIGGER}
							>
								已修订 (
								{
									contributions.filter(
										(c) => c.status === "REVISED",
									).length
								}
								)
							</TabsTrigger>
							<TabsTrigger
								value="APPROVED"
								className={HH_TABS_TRIGGER}
							>
								已批准 (
								{
									contributions.filter(
										(c) => c.status === "APPROVED",
									).length
								}
								)
							</TabsTrigger>
							<TabsTrigger
								value="REJECTED"
								className={HH_TABS_TRIGGER}
							>
								已拒绝 (
								{
									contributions.filter(
										(c) => c.status === "REJECTED",
									).length
								}
								)
							</TabsTrigger>
						</TabsList>

						<TabsContent value={activeTab}>
							<div className={HH_TABLE_CONTAINER}>
								<Table>
									<TableHeader>
										<TableRow className="hover:bg-transparent">
											<TableHead
												className={HH_TABLE_HEAD}
											>
												申请人
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												贡献类型
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												贡献标题
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												申请积分
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												状态
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												申请时间
											</TableHead>
											<TableHead
												className={HH_TABLE_HEAD}
											>
												操作
											</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{filteredContributions.map(
											(contribution) => {
												const statusConfig =
													getStatusBadge(
														contribution.status,
													);
												const StatusIcon =
													statusConfig.icon;
												return (
													<TableRow
														key={contribution.id}
													>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div className="flex items-center space-x-2">
																<User className="w-4 h-4 text-hh-muted" />
																<div>
																	<div className="text-sm font-semibold text-hh-ink">
																		{
																			contribution.userName
																		}
																	</div>
																	<div
																		className={
																			HH_META
																		}
																	>
																		{
																			contribution.userEmail
																		}
																	</div>
																</div>
															</div>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<Badge
																className={
																	HH_TAG_MUTED
																}
															>
																{
																	contribution.type
																}
															</Badge>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div>
																<div className="text-sm font-semibold text-hh-ink">
																	{
																		contribution.title
																	}
																</div>
																<div
																	className={cn(
																		HH_META,
																		"truncate max-w-xs",
																	)}
																>
																	{
																		contribution.description
																	}
																</div>
															</div>
														</TableCell>
														<TableCell
															className={cn(
																HH_TABLE_CELL,
																"font-brand font-bold tabular-nums",
															)}
														>
															<div className="flex items-center">
																<Trophy className="w-4 h-4 mr-1 text-hh-orange-d" />
																{
																	contribution.requestedCpValue
																}
																{contribution.approvedCpValue && (
																	<span
																		className={cn(
																			HH_META,
																			"ml-1",
																		)}
																	>
																		(批准:{" "}
																		{
																			contribution.approvedCpValue
																		}
																		)
																	</span>
																)}
															</div>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															{/* P041 先例三色（值表 §10.5）：待审核 warn / 已批准 hot / 已拒绝 muted */}
															<Badge
																className={
																	statusConfig.className
																}
															>
																<StatusIcon className="w-3 h-3 mr-1" />
																{
																	statusConfig.text
																}
															</Badge>
														</TableCell>
														<TableCell
															className={cn(
																HH_TABLE_CELL,
																"whitespace-nowrap",
															)}
														>
															<div className="flex items-center">
																<Calendar className="w-4 h-4 mr-1 text-hh-muted" />
																{new Date(
																	contribution.submittedAt,
																).toLocaleDateString()}
															</div>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div className="flex items-center space-x-2">
																<Button
																	size="sm"
																	variant="outline"
																	className={cn(
																		HH_BTN_GHOST,
																		HH_BTN_SM,
																	)}
																>
																	<Eye className="w-4 h-4" />
																</Button>
																{contribution.status ===
																	"PENDING" && (
																	<>
																		<Button
																			size="sm"
																			className={cn(
																				HH_BTN_PRIMARY,
																				HH_BTN_SM,
																			)}
																			onClick={() =>
																				handleContributionAction(
																					contribution.id,
																					"approve",
																					contribution.requestedCpValue,
																				)
																			}
																		>
																			<CheckCircle className="w-4 h-4 mr-1" />
																			通过
																		</Button>
																		<Button
																			size="sm"
																			variant="outline"
																			className={cn(
																				HH_BTN_GHOST,
																				HH_BTN_SM,
																				HH_BTN_DANGER_TEXT,
																			)}
																			onClick={() =>
																				handleContributionAction(
																					contribution.id,
																					"reject",
																				)
																			}
																		>
																			<XCircle className="w-4 h-4 mr-1" />
																			拒绝
																		</Button>
																	</>
																)}
															</div>
														</TableCell>
													</TableRow>
												);
											},
										)}
									</TableBody>
								</Table>
							</div>
							{filteredContributions.length === 0 && (
								// 值表 §10.2 .card.dashed 空态标准容器
								<div className={cn(HH_CARD_DASHED, "mt-4")}>
									<p className={HH_H3}>暂无贡献申请</p>
									<p className={cn(HH_MUTED_TEXT, "mt-1")}>
										当前筛选下没有可展示的记录
									</p>
								</div>
							)}
						</TabsContent>
					</Tabs>
				</CardContent>
			</Card>
		</div>
	);
}
