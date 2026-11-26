"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CHART_AXIS,
	HH_CHART_GRID,
	HH_CHART_SERIES,
	HH_GROUP_TITLE,
	HH_H3,
	HH_META,
	HH_PAGE_SUB,
	HH_RANK_CLASS,
	HH_SEC_TITLE,
	HH_STAT_NUM,
} from "@account/organizations/components/huahuo-org-settings";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Activity, Calendar, TrendingUp, Users } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import {
	Bar,
	BarChart,
	CartesianGrid,
	Cell,
	Line,
	LineChart,
	Pie,
	PieChart,
	ResponsiveContainer,
	Tooltip,
	XAxis,
	YAxis,
} from "recharts";

interface OrganizationAnalytics {
	memberGrowth: Array<{ month: string; count: number }>;
	eventParticipation: Array<{
		month: string;
		events: number;
		participants: number;
	}>;
	contributionTypes: Array<{ type: string; count: number; cpValue: number }>;
	// PV-ORG-002：对齐后端实际返回（复用 memberGrowth 的 {month,count} 聚合）
	memberActivity: Array<{ month: string; count: number }>;
	topContributors: Array<{ name: string; cpValue: number }>;
	kpis: {
		totalMembers: number;
		monthlyGrowthRate: number;
		avgEventParticipation: number;
		totalContributionValue: number;
		activeMemberRate: number;
	};
}

// 值表 §1.1/§1.2 图表色板（hex 字面量，SVG 属性不吃 var()）：零红零靛蓝
const COLORS = HH_CHART_SERIES;

// 值表 §1.1 line/muted：网格线与刻度字（花火图表统一轴语言）
const CHART_TOOLTIP_STYLE = {
	borderRadius: 12,
	border: `1px solid ${HH_CHART_GRID}`,
	backgroundColor: "#FFFFFF",
	boxShadow: "0 1px 2px rgba(20, 20, 19, 0.06)",
	fontSize: 12,
	color: "#141413",
} as const;

export function OrganizationAnalytics() {
	// GAP-38：slug 取值源唯一——useParams 取代 window.location 魔法下标
	const params = useParams();
	const [analytics, setAnalytics] = useState<OrganizationAnalytics | null>(
		null,
	);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);

	useEffect(() => {
		fetchAnalytics();
	}, []);

	const fetchAnalytics = async () => {
		try {
			const orgSlug = params.slug as string;
			const response = await fetch(
				`/api/organizations/${orgSlug}/analytics`,
			);
			if (response.ok) {
				const data = await response.json();
				setAnalytics(data.analytics);
				setLoadFailed(false);
			} else {
				// GAP-09：加载失败落 loadFailed，不再永远骨架（P055 先例）
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch analytics:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	if (loadFailed) {
		// GAP-09：失败态 = 虚线卡 + 说明 + 重试（不伪装空态）
		return (
			<div className={cn(HH_CARD_DASHED, "py-10")}>
				<p className="text-sm font-semibold text-hh-ink">
					数据统计加载失败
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
						fetchAnalytics();
					}}
				>
					重试
				</Button>
			</div>
		);
	}

	if (loading || !analytics) {
		return (
			<div className="animate-pulse space-y-6">
				<div className="h-8 w-64 rounded-[14px] bg-hh-fill" />
				{/* X-8（D-ORG-04b）：md:+lg: 同属性叠加会被编译序反转（md 覆盖 lg），
					桌面档一律「移动默认 + 单 lg:N」；骨架与加载后网格同构（1→1→4 / 1→2） */}
				<div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
					{[...Array(4)].map((_, i) => (
						<div
							key={i}
							className="h-32 rounded-[24px] bg-hh-fill"
						/>
					))}
				</div>
				<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
					<div className="h-80 rounded-[24px] bg-hh-fill" />
					<div className="h-80 rounded-[24px] bg-hh-fill" />
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* 页面标题（壳层 layout 持有 .h1，此处为页内区块标题：值表 §2.2 .sec-title 20/800） */}
			<div>
				<h2 className={HH_SEC_TITLE}>数据统计</h2>
				<p className={HH_PAGE_SUB}>组织运营数据分析与洞察</p>
			</div>

			{/* KPI 指标（值表 §10.2 .card + §2.2 .num：大数字一律 ink，不再四色）。
				X-8（D-ORG-04b）：去掉 md:grid-cols-2——产物 CSS lg: 先于 md: 编译，
				同属性叠加时 md 覆盖 lg 导致桌面只有 2 列；改「移动默认 + 单 lg 档」 */}
			<div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总成员数
						</CardTitle>
						<Users className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.kpis.totalMembers}
						</div>
						<p className={HH_META}>
							月增长率{" "}
							{analytics.kpis.monthlyGrowthRate.toFixed(1)}%
						</p>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							活动参与率
						</CardTitle>
						<Calendar className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.kpis.avgEventParticipation.toFixed(1)}%
						</div>
						<p className={HH_META}>平均每场活动参与率</p>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总贡献值
						</CardTitle>
						<TrendingUp className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.kpis.totalContributionValue.toLocaleString()}
						</div>
						<p className={HH_META}>组织累计贡献值</p>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							活跃成员率
						</CardTitle>
						<Activity className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.kpis.activeMemberRate.toFixed(1)}%
						</div>
						<p className={HH_META}>近3个月活跃成员占比</p>
					</CardContent>
				</Card>
			</div>

			{/* 图表区域（值表 §1.1/§1.2：主橙 + 深橙/muted 辅助、网格 line、刻度 muted；零红零靛蓝） */}
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
				{/* 成员增长趋势 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>成员增长趋势</CardTitle>
						<CardDescription className={HH_META}>
							过去12个月成员数量变化
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<LineChart data={analytics.memberGrowth}>
								<CartesianGrid
									strokeDasharray="3 3"
									stroke={HH_CHART_GRID}
								/>
								<XAxis
									dataKey="month"
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<YAxis
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Line
									type="monotone"
									dataKey="count"
									stroke={COLORS[0]}
									strokeWidth={2}
								/>
							</LineChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>

				{/* 活动参与情况 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>活动参与情况</CardTitle>
						<CardDescription className={HH_META}>
							每月活动数量与参与人数
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<BarChart data={analytics.eventParticipation}>
								<CartesianGrid
									strokeDasharray="3 3"
									stroke={HH_CHART_GRID}
								/>
								<XAxis
									dataKey="month"
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<YAxis
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Bar
									dataKey="events"
									fill={COLORS[0]}
									name="活动数量"
								/>
								<Bar
									dataKey="participants"
									fill={COLORS[2]}
									name="参与人次"
								/>
							</BarChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>

				{/* 贡献类型分布 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>贡献类型分布</CardTitle>
						<CardDescription className={HH_META}>
							不同类型贡献的数量分布
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<PieChart>
								<Pie
									data={analytics.contributionTypes}
									cx="50%"
									cy="50%"
									labelLine={false}
									label={({ type, count }) =>
										`${type}: ${count}`
									}
									outerRadius={80}
									fill={COLORS[0]}
									dataKey="count"
								>
									{analytics.contributionTypes.map(
										(_entry, index) => (
											<Cell
												key={`cell-${index}`}
												fill={
													COLORS[
														index % COLORS.length
													]
												}
											/>
										),
									)}
								</Pie>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
							</PieChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>

				{/* 成员活跃度 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>成员活跃度</CardTitle>
						<CardDescription className={HH_META}>
							过去12个月成员数量变化
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<LineChart data={analytics.memberActivity}>
								<CartesianGrid
									strokeDasharray="3 3"
									stroke={HH_CHART_GRID}
								/>
								<XAxis
									dataKey="month"
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<YAxis
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								{/* PV-ORG-002（T-ORG-V32-02 · P052）：后端
									memberActivity 复用 {month,count} 聚合
									（router.ts "Simplified for now"），原 dataKey
									totalMembers/activeMembers 字段不存在 → 空图；
									对齐后端实际结构单线渲染 */}
								<Line
									type="monotone"
									dataKey="count"
									stroke={COLORS[0]}
									strokeWidth={2}
									name="成员数"
								/>
							</LineChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>
			</div>

			{/* 贡献排行榜（值表 §10.5 .rank 三档：p1 橙 / p2 橙浅 / 其余 fill，花火唯一徽章语言） */}
			<Card className={HH_CARD}>
				<CardHeader>
					<CardTitle className={HH_H3}>贡献排行榜</CardTitle>
					<CardDescription className={HH_META}>
						组织内贡献值最高的成员
					</CardDescription>
				</CardHeader>
				<CardContent>
					<div className="space-y-4">
						{analytics.topContributors.map((contributor, index) => (
							<div
								key={contributor.name}
								className="flex items-center justify-between rounded-[14px] bg-hh-fill p-3"
							>
								<div className="flex items-center space-x-3">
									<div
										className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold ${HH_RANK_CLASS[index] ?? HH_RANK_CLASS[3]}`}
									>
										{index + 1}
									</div>
									<span className="text-sm font-semibold text-hh-ink">
										{contributor.name}
									</span>
								</div>
								<div className="font-brand text-lg font-bold tabular-nums text-hh-orange-d">
									{contributor.cpValue.toLocaleString()}积分
								</div>
							</div>
						))}
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
