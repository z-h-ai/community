"use client";

import { cn } from "@community/lib-shared/utils";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	ExclamationTriangleIcon,
	SparklesIcon,
	TrophyIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { HH_BTN_GHOST, HH_BTN_SM } from "../posts/components/huahuo-posts";
import { type LeaderboardPeriod, useLeaderboard } from "./hooks/useLeaderboard";
import {
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_H3,
	HH_KICKER,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_RANK_BAR,
	HH_RANK_BAR_FILL,
	HH_RANK_NUM,
	HH_RANK_ROW,
	HH_RANK_ROW_GRID,
	HH_SKELETON_BAR,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
} from "./huahuo-leaderboard";

export function LeaderboardPage() {
	const t = useTranslations();
	const [period, setPeriod] = useState<LeaderboardPeriod>("all");
	const { data, isLoading, isError, refetch } = useLeaderboard(period);

	/** 值表 §10.7 `.rank .bar`：填充条按本期榜首值归一（0 无数据时不渲染条） */
	const maxRankValue =
		data?.rankings?.reduce(
			(max: number, ranking: { cpValue: number; periodCp?: number }) =>
				Math.max(max, ranking.periodCp ?? ranking.cpValue),
			0,
		) ?? 0;

	return (
		// 值表 §1.1/§3：画布 #FAFAF8 + 版心 1040px（原 container max-w-5xl 玻璃壳退出）
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-4">
					{/* Header（值表 §2.2 `.page-head`：`.kicker` 12px/700/.14em/orange 下距 8px +
						`.h1` 30/800 + 副文 14px muted 上 6px；原 20px 奖杯图标 + meta 行退出） */}
					<div>
						<div className={cn(HH_KICKER, "mb-2")}>
							榜单类别 · 社区规则
						</div>
						<h1 className={HH_PAGE_TITLE}>社区排行榜</h1>
						<p className={HH_PAGE_SUB}>
							展示社区贡献者排名，感谢每一位伙伴的付出
						</p>
					</div>

					{/* Period Tabs：共享 Radix Tabs 保留（行为零变化），值表 §10.4 `.seg`
						容器 inline-flex 自适应宽（HH_TABS_LIST surface+--shadow+圆角 999，
						原 grid w-full grid-cols-3 拉满退出）；选中 = ink 底白字（C-05，HH_TABS_TRIGGER） */}
					<Tabs
						value={period}
						onValueChange={(v) => setPeriod(v as LeaderboardPeriod)}
					>
						<TabsList className={HH_TABS_LIST}>
							<TabsTrigger
								value="all"
								className={HH_TABS_TRIGGER}
							>
								总榜
							</TabsTrigger>
							<TabsTrigger
								value="monthly"
								className={HH_TABS_TRIGGER}
							>
								月榜
							</TabsTrigger>
							<TabsTrigger
								value="weekly"
								className={HH_TABS_TRIGGER}
							>
								周榜
							</TabsTrigger>
						</TabsList>

						<TabsContent value={period} className="mt-6 space-y-4">
							{/* Current User Rank Card（§10.7 `.podium .p1` orange-soft 语言；
								原 border-primary/20 bg-primary/5 与 bg-primary/10 text-primary 靛蓝退出） */}
							{data?.currentUser && (
								<div className="rounded-[24px] border border-transparent bg-hh-orange-soft p-6 shadow-none">
									<div className="flex items-center justify-between gap-4">
										<div className="flex items-center gap-3">
											<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-hh-primary font-brand text-sm font-bold text-hh-white shadow-hh-primary">
												#{data.currentUser.rank}
											</div>
											<div>
												<div className={HH_H3}>
													你的排名
												</div>
												<div className={HH_MUTED_TEXT}>
													超越了{" "}
													{
														data.currentUser
															.percentile
													}
													% 的成员
												</div>
											</div>
										</div>
										<div className="text-right">
											<div className="font-brand text-lg font-bold tabular-nums text-hh-orange-d">
												{period === "all"
													? data.currentUser.cpValue
													: data.currentUser
															.cpValue}{" "}
												积分
											</div>
											<div className={HH_META}>
												{period === "all"
													? "总贡献值"
													: "本期贡献值"}
											</div>
										</div>
									</div>
								</div>
							)}

							{/* Leaderboard list（§10.2 `.gcard` 0 内距卡壳 + §10.7 `.rank` 行列表语言） */}
							<div>
								<div className="mb-3 flex items-center gap-3">
									<h2
										className={cn(
											HH_H3,
											"flex items-center gap-1.5",
										)}
									>
										<SparklesIcon className="h-4 w-4 text-hh-orange" />
										{period === "all" && "总排行榜"}
										{period === "monthly" && "本月排行榜"}
										{period === "weekly" && "本周排行榜"}
									</h2>
									<div className="h-px flex-1 bg-hh-line" />
								</div>

								<div className={HH_CARD_FLUSH}>
									{isLoading ? (
										// 骨架跟随 `.rank` 行三轨（34px 序号 / 1fr 姓名+条 / 70px 数值）
										<div className="space-y-2.5 p-6">
											{[...Array(10)].map((_, i) => (
												<div
													key={i}
													className={HH_RANK_ROW_GRID}
												>
													<div
														className={cn(
															HH_SKELETON_BAR,
															"h-5",
														)}
													/>
													<div
														className={cn(
															HH_SKELETON_BAR,
															"h-5",
														)}
													/>
													<div
														className={cn(
															HH_SKELETON_BAR,
															"h-5",
														)}
													/>
												</div>
											))}
										</div>
									) : isError ? (
										// DEF-PUB-016：错误态 ≠ 空态——接口失败明确提示 + 重试
										//（对齐 PostFeed W1 错误语言，HH_CARD_DASHED）
										<div className="p-6">
											<div className={HH_CARD_DASHED}>
												<div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-hh-fill text-hh-muted">
													<ExclamationTriangleIcon className="h-5 w-5" />
												</div>
												<h3
													className={cn(
														HH_H3,
														"mb-2",
													)}
												>
													排行榜加载失败
												</h3>
												<p className={HH_MUTED_TEXT}>
													网络异常，请稍后重试
												</p>
												<button
													type="button"
													onClick={() => refetch()}
													className={cn(
														HH_BTN_GHOST,
														HH_BTN_SM,
														"mt-4",
													)}
												>
													重试
												</button>
											</div>
										</div>
									) : data?.rankings &&
										data.rankings.length > 0 ? (
										<div className="divide-y divide-hh-line">
											{data.rankings.map((ranking) => (
												<LeaderboardRow
													key={ranking.user.id}
													ranking={ranking}
													showPeriodCp={
														period !== "all"
													}
													maxValue={maxRankValue}
												/>
											))}
										</div>
									) : (
										// 无结果态 = §10.2 `.card.dashed`（工单「并列或无结果」口径）
										<div className="p-6">
											<div className={HH_CARD_DASHED}>
												<div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-hh-fill text-hh-muted">
													<TrophyIcon className="h-5 w-5" />
												</div>
												<h3
													className={cn(
														HH_H3,
														"mb-2",
													)}
												>
													暂无排名数据
												</h3>
												<p className={HH_MUTED_TEXT}>
													本期还没有可展示的贡献排名
												</p>
											</div>
										</div>
									)}
								</div>
							</div>

							{/* Total Count */}
							{data && data.total > 0 && (
								<div
									className={cn(HH_MUTED_TEXT, "text-center")}
								>
									共 {data.total} 位贡献者
								</div>
							)}
						</TabsContent>
					</Tabs>
				</div>
			</div>
		</div>
	);
}

interface LeaderboardRowProps {
	ranking: {
		rank: number;
		user: {
			id: string;
			name: string;
			username: string | null;
			image: string | null;
			membershipLevel: string | null;
		};
		cpValue: number;
		periodCp?: number;
	};
	showPeriodCp?: boolean;
	/** 本期榜首值（条宽归一分母；≤0 时不出条） */
	maxValue?: number;
}

/**
 * 值表 §10.7 `.rank` 行语言（GAP-01 重写）：`li` grid `34px 1fr 70px`、gap 12px、
 * padding `10px 0`、下边线；`.no`/`.n` var(--en) 18px/800，前三名橙、其余 muted；
 * 中列姓名 + 6px 积分条（fill 底、橙填充、`transition: width .6s`）。
 * 原「四档实底圆徽章 + 头像 + LevelBadge」退出（工单 GAP-01）。
 */
function LeaderboardRow({
	ranking,
	showPeriodCp,
	maxValue = 0,
}: LeaderboardRowProps) {
	const { rank, user, cpValue, periodCp } = ranking;
	// username 缺失时回退 /u/{id}（/u/[username] 页支持 id 解析），不能拼不存在的 /users/{id}
	const profileUrl = `/u/${user.username || user.id}`;

	const value = showPeriodCp ? (periodCp ?? cpValue) : cpValue;
	const isTop3 = rank <= 3;
	const numberClass = isTop3 ? "text-hh-orange" : "text-hh-muted";
	/** 条宽按榜首归一；无榜首值（≤0）或 0 分不出条 */
	const barWidth =
		maxValue > 0 && value > 0
			? `${Math.min(100, Math.round((value / maxValue) * 100))}%`
			: "0%";

	return (
		<Link href={profileUrl} className={HH_RANK_ROW}>
			<span className={cn(HH_RANK_NUM, numberClass)}>{rank}</span>
			<div className="min-w-0">
				{/* 姓名按原型 `.rank b`：正文 15px/700 继承（值表 §2.2 body 15px） */}
				<div className="truncate text-[15px] leading-[1.4] font-bold text-hh-ink">
					{user.name}
				</div>
				<div className={HH_RANK_BAR}>
					<i
						className={HH_RANK_BAR_FILL}
						style={{ width: barWidth }}
					/>
				</div>
			</div>
			<span
				title={`${value} 积分`}
				className={cn(HH_RANK_NUM, "text-right", numberClass)}
			>
				{value}
			</span>
		</Link>
	);
}
