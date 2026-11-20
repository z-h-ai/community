"use client";

import { useQuery } from "@tanstack/react-query";
import { cn } from "@community/lib-shared/utils";
import { useState } from "react";

import { HH_RANK_CLASS } from "@/modules/account/organizations/components/huahuo-org-settings";
import { SectionCard } from "../components/common/SectionCard";

/**
 * G-12（T-EVENTS-V31-01）：详情页投票排行/比赛结果区（StageBar 阶段联动）。
 *
 * 原型：huahuo event.html `#s-rank`（event.js:81-88 paintRank）——
 * - vote 阶段（活动时间已过、状态未终结）：标题「投票排行 · 实时」+ 8px 橙点 pulse，
 *   数据 30s 轮询；
 * - result 阶段（status=COMPLETED）：标题「比赛结果」，top3 用 `.podium`
 *   三档徽章（HH_RANK_CLASS：p1 橙 / p2 橙浅 / p3 fill）；
 * - 其余阶段或无排行数据 → 整段不渲染（原型 `if (!list.length) return ''`）。
 *
 * 数据源：`GET /api/events/:eventId/votes/stats`（server/routes/event-projects.ts，
 * 公开端点，topSubmissions 含 rank，取前 10）。
 */

interface VoteStatsResponse {
	success: boolean;
	data: {
		totalVotes: number;
		totalParticipants: number;
		votedParticipants: number;
		topSubmissions: Array<{
			id: string;
			projectId: string;
			name: string;
			voteCount: number;
			rank: number;
		}>;
	};
}

export function RankSection({
	eventId,
	status,
	startTime,
	endTime,
}: {
	eventId: string;
	status: string;
	startTime: string;
	endTime: string;
}) {
	// 挂载时固定，避免 SSR/CSR 时间差抖动
	const [now] = useState(() => Date.now());

	const ended = now >= new Date(endTime).getTime();
	/** vote 阶段：活动时间已过但状态未终结（评审/投票期） */
	const isVotePhase = ended && status === "PUBLISHED";
	/** result 阶段：状态终态 COMPLETED（CANCELLED 不展示排行） */
	const isResultPhase = status === "COMPLETED";

	const { data } = useQuery<VoteStatsResponse["data"]>({
		queryKey: ["event-vote-stats", eventId, isVotePhase],
		queryFn: async () => {
			const res = await fetch(`/api/events/${eventId}/votes/stats`);
			if (!res.ok) throw new Error("Failed to fetch vote stats");
			const json = (await res.json()) as VoteStatsResponse;
			return json.data;
		},
		enabled: Boolean(eventId) && (isVotePhase || isResultPhase),
		// vote 阶段实时轮询（原型 2s 过密，30s 与详情页 60s refetch 折中）
		refetchInterval: isVotePhase ? 30000 : false,
		staleTime: isVotePhase ? 15000 : 5 * 60 * 1000,
	});

	const top = data?.topSubmissions ?? [];
	if (!isVotePhase && !isResultPhase) return null;
	if (!top.length) return null;

	const maxVotes = Math.max(1, ...top.map((item) => item.voteCount));
	const podium = top.slice(0, 3);
	const rest = top.slice(3);

	return (
		<SectionCard
			id="rank"
			title={isVotePhase ? "投票排行 · 实时" : "比赛结果"}
		>
			{/* vote 阶段实时标识（原型 8px 橙点 pulse，event.js:83） */}
			{isVotePhase ? (
				<div className="flex items-center gap-2 text-[12px] text-hh-muted">
					<span
						aria-hidden="true"
						className="h-2 w-2 animate-pulse rounded-full bg-hh-orange"
						data-testid="rank-live-dot"
					/>
					排行随现场投票实时更新
				</div>
			) : null}
			{isResultPhase ? (
				<div
					className="grid grid-cols-3 gap-2"
					data-testid="rank-podium"
				>
					{podium.map((item, index) => (
						<div
							key={item.id}
							className={cn(
								"flex flex-col items-center gap-1 rounded-[14px] px-2 py-3 text-center",
								// 值表 §10.5 .podium：p1 橙 / p2 橙浅 / p3 fill
								HH_RANK_CLASS[index],
							)}
						>
							<span
								className="text-lg leading-none"
								aria-hidden="true"
							>
								{["🥇", "🥈", "🥉"][index]}
							</span>
							<span className="line-clamp-2 text-[13px] font-bold">
								{item.name}
							</span>
							<span className="text-[12px] font-semibold opacity-80">
								{item.voteCount} 票
							</span>
						</div>
					))}
				</div>
			) : null}

			<ol className="space-y-2" data-testid="rank-list">
				{(isResultPhase ? rest : top.slice(0, 5)).map((item, index) => (
					<li
						key={item.id}
						className="grid grid-cols-[24px_1fr_40px] items-center gap-2"
					>
						<span
							className={cn(
								"grid h-6 w-6 place-items-center rounded-full text-[12px] font-bold",
								HH_RANK_CLASS[
									isResultPhase ? index + 3 : index
								],
							)}
						>
							{item.rank}
						</span>
						<div className="min-w-0">
							<b className="block truncate text-[13px] text-hh-ink">
								{item.name}
							</b>
							{/* 原型 .bar 比例条 */}
							<div className="mt-1 h-1.5 overflow-hidden rounded-full bg-hh-fill">
								<div
									className="h-full rounded-full bg-hh-orange"
									style={{
										width: `${Math.round((item.voteCount / maxVotes) * 100)}%`,
									}}
								/>
							</div>
						</div>
						<span className="text-right text-[15px] font-semibold text-hh-ink tabular-nums">
							{item.voteCount}
						</span>
					</li>
				))}
			</ol>
		</SectionCard>
	);
}
