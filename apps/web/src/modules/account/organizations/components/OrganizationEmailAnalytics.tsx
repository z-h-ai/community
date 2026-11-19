"use client";

import {
	HH_CARD,
	HH_CARD_SOFT,
	HH_CHART_AXIS,
	HH_CHART_GRID,
	HH_CHART_SERIES,
	HH_GROUP_TITLE,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_SELECT_TRIGGER,
	HH_STAT_NUM,
} from "@account/organizations/components/huahuo-org-settings";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Eye, Mail, MousePointer, TrendingUp, Users } from "lucide-react";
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

interface EmailAnalyticsData {
	overview: {
		totalCampaigns: number;
		activeCampaigns: number;
		totalRecipients: number;
		deliveredEmails: number;
		deliveryRate: number;
		openRate: number;
		clickRate: number;
	};
	performanceData?: Array<{
		date: string;
		sent: number;
		delivered: number;
		opened: number;
		clicked: number;
	}>;
	campaignTypes?: Array<{ type: string; count: number; rate: number }>;
}

// 值表 §1.1/§1.2 图表色板（B15 OrganizationAnalytics 同族：hex 字面量，SVG
// 属性不吃 var()）——零红零靛蓝，替换原 recharts 默认 #0088FE/#8884d8 靛蓝族。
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

// 值表 §10.3 `.notice` 中性档（fill/muted）：HH_NOTICE 是橙浅底警示档，零样本说明
// 属中性信息，不占用警示色对；B15 常量模块无此中性档，按「同值复写、取值源唯一」
// 在本域文件内复写（常量模块不跨域补导出）。
const HH_NOTICE_SOFT =
	"rounded-[14px] border-0 bg-hh-fill px-4 py-3 text-[13px] leading-[1.6] text-hh-muted";

export function OrganizationEmailAnalytics() {
	const params = useParams();
	const organizationSlug = (params.slug ?? params.organizationSlug) as string;
	const [analytics, setAnalytics] = useState<EmailAnalyticsData | null>(null);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [period, setPeriod] = useState("30");

	useEffect(() => {
		fetchAnalytics();
	}, [period]);

	const fetchAnalytics = async () => {
		try {
			setLoading(true);
			setLoadFailed(false);
			const response = await fetch(
				`/api/organizations/${organizationSlug}/admin/emails/analytics?period=${period}`,
			);
			if (response.ok) {
				const data = await response.json();
				setAnalytics({
					...data,
					performanceData: generateMockPerformanceData(),
					campaignTypes: generateMockCampaignTypes(),
				});
			} else {
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch analytics:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	const generateMockPerformanceData = () => {
		const days = Number.parseInt(period);
		const data: {
			date: string;
			sent: number;
			delivered: number;
			opened: number;
			clicked: number;
		}[] = [];
		for (let i = days; i >= 0; i--) {
			const date = new Date();
			date.setDate(date.getDate() - i);
			data.push({
				date: date.toLocaleDateString(),
				sent: Math.floor(Math.random() * 200) + 50,
				delivered: Math.floor(Math.random() * 180) + 45,
				opened: Math.floor(Math.random() * 80) + 20,
				clicked: Math.floor(Math.random() * 20) + 5,
			});
		}
		return data;
	};

	const generateMockCampaignTypes = () => {
		return [
			{ type: "周报", count: 4, rate: 82.1 },
			{ type: "通知", count: 12, rate: 89.3 },
			{ type: "营销", count: 2, rate: 65.7 },
			{ type: "公告", count: 6, rate: 91.2 },
		];
	};

	if (loading) {
		return (
			<div className="animate-pulse space-y-6">
				<div className="h-8 w-64 rounded-[14px] bg-hh-fill" />
				<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
					{[...Array(4)].map((_, i) => (
						<div
							key={i}
							className="h-32 rounded-[24px] bg-hh-fill"
						/>
					))}
				</div>
				<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
					<div className="h-80 rounded-[24px] bg-hh-fill" />
					<div className="h-80 rounded-[24px] bg-hh-fill" />
				</div>
			</div>
		);
	}

	if (loadFailed || !analytics) {
		// 值表 §10.2 `.card.dashed` 空态标准容器（读取故障/零样本说明，读取行为零变化）
		return (
			<div
				className={`${HH_CARD} flex items-center justify-center border-dashed`}
			>
				<div className="px-6 py-10 text-center">
					<Mail className="mx-auto mb-3 h-8 w-8 text-hh-muted" />
					<p className={HH_MUTED_TEXT}>
						暂时无法获取组织邮件统计数据，请稍后重试。
					</p>
				</div>
			</div>
		);
	}

	const hasSendRecords =
		analytics.overview.totalCampaigns > 0 ||
		analytics.overview.totalRecipients > 0;

	return (
		<div className="space-y-6">
			{/* 页内区块标题（壳层 layout 持有 .h1，此处为 .sec-title 20/800） */}
			<div className="flex flex-col items-start justify-between gap-3 sm:flex-row sm:items-end">
				<div>
					<h2 className={HH_SEC_TITLE}>组织邮件数据分析</h2>
					<p className={HH_PAGE_SUB}>
						深入了解组织邮件发送效果和成员互动
					</p>
				</div>
				<Select value={period} onValueChange={setPeriod}>
					<SelectTrigger className={`${HH_SELECT_TRIGGER} w-32`}>
						<SelectValue />
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="7">近7天</SelectItem>
						<SelectItem value="30">近30天</SelectItem>
						<SelectItem value="90">近90天</SelectItem>
					</SelectContent>
				</Select>
			</div>

			{/* 零样本说明（值表 §10.3 `.notice` 派生中性条：fill/muted） */}
			{!hasSendRecords && (
				<div className={HH_NOTICE_SOFT}>
					本组织近{period}天暂无邮件发送记录，以下图表为示例数据。
				</div>
			)}

			{/* KPI 指标（值表 §10.2 .card + §2.2 .num：大数字一律 ink，不再四色） */}
			<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总发送量
						</CardTitle>
						<Mail className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.overview.totalRecipients.toLocaleString()}
						</div>
						<p className={HH_META}>近{period}天发送的邮件数量</p>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							投递成功率
						</CardTitle>
						<Users className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.overview.deliveryRate}%
						</div>
						<p className={HH_META}>
							成功投递{" "}
							{analytics.overview.deliveredEmails.toLocaleString()}{" "}
							封
						</p>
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
							{analytics.overview.openRate}%
						</div>
						<p className={HH_META}>成员互动良好</p>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							平均点击率
						</CardTitle>
						<MousePointer className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{analytics.overview.clickRate}%
						</div>
						<p className={HH_META}>高质量内容</p>
					</CardContent>
				</Card>
			</div>

			{/* 图表区域（值表 §1.1/§1.2：主橙 + 深橙/muted 辅助、网格 line、刻度 muted；零红零靛蓝） */}
			<div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
				{/* 邮件发送趋势 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>邮件发送趋势</CardTitle>
						<CardDescription className={HH_META}>
							过去{period}天的组织邮件发送和互动数据
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<LineChart data={analytics.performanceData}>
								<CartesianGrid
									strokeDasharray="3 3"
									stroke={HH_CHART_GRID}
								/>
								<XAxis
									dataKey="date"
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
									dataKey="sent"
									stroke={COLORS[0]}
									strokeWidth={2}
									name="发送"
								/>
								<Line
									type="monotone"
									dataKey="delivered"
									stroke={COLORS[1]}
									strokeWidth={2}
									name="投递"
								/>
								<Line
									type="monotone"
									dataKey="opened"
									stroke={COLORS[2]}
									strokeWidth={2}
									name="打开"
								/>
								<Line
									type="monotone"
									dataKey="clicked"
									stroke={COLORS[3]}
									strokeWidth={2}
									name="点击"
								/>
							</LineChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>

				{/* 活动类型分布 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>活动类型分布</CardTitle>
						<CardDescription className={HH_META}>
							不同类型邮件活动的数量和效果
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<PieChart>
								<Pie
									data={analytics.campaignTypes}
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
									{analytics.campaignTypes?.map(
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

				{/* 各类型邮件效果对比 */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>
							各类型邮件效果对比
						</CardTitle>
						<CardDescription className={HH_META}>
							不同邮件类型的成功率对比
						</CardDescription>
					</CardHeader>
					<CardContent>
						<ResponsiveContainer width="100%" height={300}>
							<BarChart data={analytics.campaignTypes}>
								<CartesianGrid
									strokeDasharray="3 3"
									stroke={HH_CHART_GRID}
								/>
								<XAxis
									dataKey="type"
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<YAxis
									tick={{ fill: HH_CHART_AXIS, fontSize: 12 }}
									stroke={HH_CHART_GRID}
								/>
								<Tooltip contentStyle={CHART_TOOLTIP_STYLE} />
								<Bar
									dataKey="rate"
									fill={COLORS[0]}
									name="成功率(%)"
								/>
							</BarChart>
						</ResponsiveContainer>
					</CardContent>
				</Card>

				{/* 关键指标总结（值表 §10.2 `.card.soft`：fill 底派生面板替换原 blue/green 色块） */}
				<Card className={HH_CARD}>
					<CardHeader>
						<CardTitle className={HH_H3}>关键指标总结</CardTitle>
						<CardDescription className={HH_META}>
							组织邮件营销效果概览
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-4">
						<div className="flex items-center justify-between rounded-[14px] bg-hh-fill p-4">
							<div>
								<div className={HH_GROUP_TITLE}>
									邮件活动总数
								</div>
								<div className={HH_STAT_NUM}>
									{analytics.overview.totalCampaigns}
								</div>
							</div>
							<div className="text-hh-muted">
								<Mail className="h-8 w-8" />
							</div>
						</div>

						<div className="flex items-center justify-between rounded-[14px] bg-hh-fill p-4">
							<div>
								<div className={HH_GROUP_TITLE}>活跃活动</div>
								<div className="font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-orange-d">
									{analytics.overview.activeCampaigns}
								</div>
							</div>
							<div className="text-hh-orange-d">
								<TrendingUp className="h-8 w-8" />
							</div>
						</div>

						<div className={HH_CARD_SOFT}>
							<div className={HH_GROUP_TITLE}>优化建议</div>
							<ul className="mt-2 space-y-1 text-sm leading-[1.6] text-hh-muted">
								<li>• 尝试不同的邮件主题以提高打开率</li>
								<li>• 优化邮件内容布局和CTA按钮</li>
								<li>• 分析最佳发送时间段</li>
								<li>• 定期清理无效邮箱地址</li>
							</ul>
						</div>
					</CardContent>
				</Card>
			</div>
		</div>
	);
}
