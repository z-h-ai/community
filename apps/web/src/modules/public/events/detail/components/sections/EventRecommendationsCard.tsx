"use client";

import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Button } from "@community/ui/ui/button";
import { Sparkles, ThumbsDown, ThumbsUp } from "lucide-react";
import Link from "next/link";

import { HH_TAG } from "../../hh-style";
import {
	type RecommendedPerson,
	useEventRecommendations,
} from "../../hooks/useEventRecommendations";
import { SectionCard } from "../common/SectionCard";
import type { EventData } from "../types";

interface EventRecommendationsCardProps {
	event: EventData;
	currentUserId?: string;
}

function getFallbackText(name?: string | null, username?: string | null) {
	const source = (name ?? username ?? "").trim();
	if (!source) return "??";
	return Array.from(source).slice(0, 2).join("").toUpperCase();
}

// 服务端 profileUrl 现产出 /profile/<id>（无对应路由的死路径）；公开主页
// 真实路由是 /u/[username]，故仅当字段已是 /u/ 形态才采信，否则按 username
// 自行推导，保证推荐卡片落点可达。
function resolveProfileHref(person: RecommendedPerson) {
	if (person.profileUrl?.startsWith("/u/")) {
		return person.profileUrl;
	}
	return `/u/${person.username || person.userId}`;
}

/**
 * DEF-EVENTS-025（B4）：「为你推荐」卡。把此前零消费的活动 AI 推荐簇
 * （GET / refresh / feedback 三端点）接进活动详情「报名者」页签首屏：
 * 展示推荐伙伴（画像标签 + 匹配理由 + 匹配度），支持「换一批」即时重生成
 * 与按人 👍/👎 反馈；参与者不足或 AI 未产出时以 generationReason 兜底。
 */
export function EventRecommendationsCard({
	event,
	currentUserId,
}: EventRecommendationsCardProps) {
	const {
		recommendations,
		isLoading,
		isError,
		refresh,
		isRefreshing,
		submitFeedback,
	} = useEventRecommendations(event.id);

	// 「报名者」页签对匿名用户整页登录闸（ParticipantsSection），卡随闸隐藏，
	// 避免匿名用户看到一条不可反馈的推荐位
	if (!currentUserId) {
		return null;
	}

	const people = recommendations?.people ?? [];
	const generationReason = recommendations?.metadata?.generationReason;

	return (
		<SectionCard
			id="recommendations"
			title="为你推荐"
			ctaLabel={isRefreshing ? "生成中…" : "换一批"}
			ctaOnClick={() => refresh()}
			ctaDisabled={isRefreshing}
		>
			<p className="flex items-center gap-1.5 text-xs text-hh-muted">
				<Sparkles className="h-3.5 w-3.5 text-hh-orange-d" />
				根据本活动报名者的公开画像生成，仅供参考
			</p>

			{isLoading ? (
				<div className="space-y-2">
					{[0, 1].map((index) => (
						<div
							key={index}
							className="h-[72px] animate-pulse rounded-[16px] border border-hh-line bg-hh-fill"
						/>
					))}
					<p className="text-xs text-hh-muted">正在生成推荐…</p>
				</div>
			) : isError ? (
				<div className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-4 py-6 text-center text-xs text-hh-muted">
					推荐暂时读不到，稍后再试或点「换一批」重新生成
				</div>
			) : people.length === 0 ? (
				<div className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-4 py-6 text-center">
					<p className="text-xs text-hh-muted">
						{generationReason ||
							"暂无推荐。报名并通过审核后，可获得与你画像相近的伙伴推荐"}
					</p>
				</div>
			) : (
				<div className="space-y-3">
					{people.map((person) => {
						const displayName = person.name || "未命名伙伴";
						const roleText = person.userRoleString?.trim() || "";
						const skills = (person.skills ?? []).filter(Boolean);
						const profileHref = resolveProfileHref(person);
						const matchPct = Math.round(
							typeof person.matchScore === "number"
								? person.matchScore
								: 0,
						);
						return (
							<div
								key={`${person.userId}-${profileHref}`}
								className="rounded-[16px] border border-hh-line bg-hh-surface px-4 py-3"
							>
								<div className="flex items-start gap-3">
									<Link
										href={profileHref}
										className="shrink-0"
										aria-label={displayName}
									>
										<Avatar className="h-10 w-10 border border-hh-line shadow-sm">
											<AvatarImage
												src={person.image || undefined}
												alt={displayName}
											/>
											<AvatarFallback className="text-xs font-medium leading-none">
												{getFallbackText(
													person.name,
													person.username,
												)}
											</AvatarFallback>
										</Avatar>
									</Link>
									<div className="min-w-0 flex-1">
										<div className="flex items-center justify-between gap-2">
											<Link
												href={profileHref}
												className="truncate text-sm font-medium text-hh-ink hover:underline"
												title={displayName}
											>
												{displayName}
											</Link>
											<span
												className={cn(
													HH_TAG,
													"shrink-0 cursor-default",
												)}
												title={`匹配度 ${matchPct}`}
											>
												匹配 {matchPct}%
											</span>
										</div>
										{(roleText || skills.length > 0) && (
											<div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-xs">
												{roleText && (
													<span
														className={cn(
															HH_TAG,
															"cursor-default",
														)}
													>
														{roleText}
													</span>
												)}
												{skills
													.slice(0, 3)
													.map((skill) => (
														<span
															key={skill}
															className={cn(
																HH_TAG,
																"cursor-default",
															)}
														>
															{skill}
														</span>
													))}
												{skills.length > 3 && (
													<span className="text-hh-muted">
														+{skills.length - 3}
													</span>
												)}
											</div>
										)}
										{person.matchReason?.trim() && (
											<p
												className="mt-1.5 line-clamp-2 text-xs text-hh-muted"
												title={person.matchReason}
											>
												{person.matchReason}
											</p>
										)}
										<div className="mt-2 flex items-center gap-1.5">
											<span className="text-[11px] text-hh-muted">
												这条推荐对你有帮助吗？
											</span>
											<Button
												variant="ghost"
												size="sm"
												className="h-7 gap-1 px-2 text-xs text-hh-muted"
												onClick={() =>
													submitFeedback({
														userId: person.userId,
														helpful: true,
													})
												}
											>
												<ThumbsUp className="h-3.5 w-3.5" />
												有用
											</Button>
											<Button
												variant="ghost"
												size="sm"
												className="h-7 gap-1 px-2 text-xs text-hh-muted"
												onClick={() =>
													submitFeedback({
														userId: person.userId,
														helpful: false,
													})
												}
											>
												<ThumbsDown className="h-3.5 w-3.5" />
												不相关
											</Button>
										</div>
									</div>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</SectionCard>
	);
}
