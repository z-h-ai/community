"use client";

import { cn } from "@community/lib-shared/utils";
import { UserAvatar } from "@community/ui/shared/UserAvatar";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { SparklesIcon, TrophyIcon } from "@heroicons/react/24/outline";
import { UserLevelBadges } from "@shared/level/components/LevelBadge";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { type LeaderboardPeriod, useLeaderboard } from "./hooks/useLeaderboard";
import {
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_RANK_CLASS,
	HH_SKELETON_BAR,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
} from "./huahuo-leaderboard";

export function LeaderboardPage() {
	const t = useTranslations();
	const [period, setPeriod] = useState<LeaderboardPeriod>("all");
	const { data, isLoading } = useLeaderboard(period);

	return (
		// 值表 §1.1/§3：画布 #FAFAF8 + 版心 1040px（原 container max-w-5xl 玻璃壳退出）
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-4">
					{/* Header（值表 §2.2 `.page-head`；奖杯 = 主橙，原 text-yellow-500 退出） */}
					<div>
						<div className="flex items-center gap-2 text-hh-orange">
							<TrophyIcon className="h-5 w-5" />
							<span className={HH_META}>榜单类别 · 社区规则</span>
						</div>
						<h1 className={cn(HH_PAGE_TITLE, "mt-1")}>
							社区排行榜
						</h1>
						<p className={HH_PAGE_SUB}>
							展示社区贡献者排名，感谢每一位伙伴的付出
						</p>
					</div>

					{/* Period Tabs：共享 Radix Tabs 保留（行为零变化），值表 §10.4 `.seg`
						选中语言经 HH_TABS_LIST/HH_TABS_TRIGGER 作用域覆盖（ink 底白字 C-05，
						原 bg-muted/60 容器与 bg-background 触发器退出） */}
					<Tabs
						value={period}
						onValueChange={(v) => setPeriod(v as LeaderboardPeriod)}
					>
						<TabsList
							className={cn(
								HH_TABS_LIST,
								"grid w-full grid-cols-3",
							)}
						>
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
										<div className="space-y-2 p-6">
											{[...Array(10)].map((_, i) => (
												<div
													key={i}
													className="flex items-center gap-3 py-2"
												>
													<div
														className={cn(
															HH_SKELETON_BAR,
															"h-10 w-10 rounded-full",
														)}
													/>
													<div
														className={cn(
															HH_SKELETON_BAR,
															"h-10 flex-1",
														)}
													/>
													<div
														className={cn(
															HH_SKELETON_BAR,
															"h-6 w-20",
														)}
													/>
												</div>
											))}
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
}

function LeaderboardRow({ ranking, showPeriodCp }: LeaderboardRowProps) {
	const { rank, user, cpValue, periodCp } = ranking;
	// username 缺失时回退 /u/{id}（/u/[username] 页支持 id 解析），不能拼不存在的 /users/{id}
	const profileUrl = `/u/${user.username || user.id}`;

	// 排名徽章 = 值表 §10.5 `.rank`/§10.7 `.podium` 四档（HH_RANK_CLASS，对齐 B15 先例）：
	// 1 主橙 / 2 橙浅 / 3 fill+ink / 其余 fill+muted；原 gold/silver/orange 渐变徽章退出（零渐变零靛蓝）
	const getRankBadge = (rank: number) => {
		const tier =
			rank === 1
				? HH_RANK_CLASS[0]
				: rank === 2
					? HH_RANK_CLASS[1]
					: rank === 3
						? HH_RANK_CLASS[2]
						: HH_RANK_CLASS[3];
		return (
			<div
				className={cn(
					"flex h-10 w-10 shrink-0 items-center justify-center rounded-full font-brand text-sm font-bold tabular-nums",
					tier,
				)}
			>
				{rank}
			</div>
		);
	};

	return (
		<Link
			href={profileUrl}
			className="flex items-center justify-between gap-4 p-4 transition-colors duration-200 ease-hh hover:bg-hh-fill"
		>
			<div className="flex min-w-0 items-center gap-4">
				{getRankBadge(rank)}
				<UserAvatar
					name={user.name}
					avatarUrl={user.image}
					className="h-12 w-12 shrink-0"
				/>
				<div className="min-w-0">
					<div className="truncate text-sm font-medium text-hh-ink">
						{user.name}
					</div>
					<div className="mt-1 flex items-center gap-2">
						{/* 共享 LevelBadge（白名单外）消费不改本体；legacy 色档残留登记报告 §残留 */}
						<UserLevelBadges
							user={{
								membershipLevel: user.membershipLevel as any,
							}}
							size="sm"
							showTooltip={false}
						/>
					</div>
				</div>
			</div>
			<div className="shrink-0 text-right">
				{/* 积分 = var(--en) 数字 + 深橙强调（原 text-primary 靛蓝退出） */}
				<div className="font-brand text-base font-bold tabular-nums text-hh-orange-d">
					{showPeriodCp ? periodCp : cpValue}积分
				</div>
				{showPeriodCp && (
					<div className={cn(HH_META, "mt-0.5")}>
						总计 {cpValue}积分
					</div>
				)}
			</div>
		</Link>
	);
}
