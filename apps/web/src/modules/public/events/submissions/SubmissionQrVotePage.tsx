"use client";

import type { RegistrationStatus } from "@community/lib-shared/prisma-enums";
import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, ChevronRight, Loader2, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { isActiveRegistrationStatus } from "@/features/event-submissions/constants";
import {
	useEventSubmissions,
	useUnvoteSubmission,
	useVoteSubmission,
} from "@/features/event-submissions/hooks";
import { toVotingErrorMessage } from "@/features/event-submissions/utils/voting-error-messages";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Separator } from "@community/ui/ui/separator";
import {
	type GallerySubmission,
	demoSubmissionListToGalleryResponse,
} from "./demo-view";
import {
	HH_BTN_GHOST,
	HH_BTN_GHOST_SM,
	HH_BTN_PRIMARY,
	HH_CARD,
	HH_TAG,
	HH_TAG_HOT,
} from "./hh-style";
import { useEventRegistrationStatus } from "./useEventRegistrationStatus";

/**
 * 值表 §10.3 `.vote.on` 语言：已投态橙浅底 + 深橙字（与 P084 详情页一致）。
 * 花火无红色系：撤销等「危险」动作走 orange-d 文字，不用红。
 */
const HH_VOTE_UNDO =
	"!h-10 !rounded-full !border-hh-line !bg-hh-orange-soft !text-hh-orange-d hover:!bg-hh-fill hover:!text-hh-orange-d";
const HH_VOTE_UNDO_SM =
	"!h-8 !rounded-full !border-hh-line !bg-hh-orange-soft !px-3.5 !text-[13px] !text-hh-orange-d hover:!bg-hh-fill hover:!text-hh-orange-d";

export function SubmissionQrVotePage(props: {
	eventId: string;
	submissionId: string;
	eventTitle: string | null;
	submission: GallerySubmission;
	isVotingOpen: boolean;
	/** 投票窗口确已结束（endTime 已过）：关闭态区分「未开放」与「已结束」 */
	votingEnded?: boolean;
	/** demo = DEMO_JSON 投影（/api/demo/...），live = 真实 API（默认） */
	dataSource?: "demo" | "live";
	/** demo 数据面：活动报名状态来自 demo 投影（真实报名接口不适用演示身份） */
	demoRegistration?: "APPROVED" | "PENDING" | "WAITLISTED" | null;
}) {
	const {
		eventId,
		submissionId,
		eventTitle,
		submission,
		isVotingOpen,
		votingEnded = false,
		dataSource = "live",
		demoRegistration = null,
	} = props;

	const { user: sessionUser } = useSession();
	const isDemoSource = dataSource === "demo";

	// demo 数据面：身份来自演示投影（/api/demo/session），不是真实会话
	const { data: demoIdentityUser } = useQuery({
		queryKey: ["demo-session-user"],
		enabled: isDemoSource,
		queryFn: async () => {
			const response = await fetch("/api/demo/session", {
				credentials: "include",
			});
			if (!response.ok) return null;
			const payload = await response.json();
			return (
				(payload.data?.user as { id: string; name: string } | null) ??
				null
			);
		},
		staleTime: 60 * 1000,
	});
	const user = isDemoSource ? (demoIdentityUser ?? null) : sessionUser;
	const userId = user?.id;
	const historyRef = useRef<HTMLDivElement>(null);
	const t = useTranslations("events.hackathon.voting");

	const [autoVoteState, setAutoVoteState] = useState<
		"idle" | "running" | "done"
	>(isDemoSource ? "done" : "idle");
	const [pendingUnvoteId, setPendingUnvoteId] = useState<string | null>(null);
	const [hasVotedOverride, setHasVotedOverride] = useState<boolean | null>(
		null,
	);
	const [remainingVotesOverride, setRemainingVotesOverride] = useState<
		number | null
	>(null);
	const voteMutation = useVoteSubmission(eventId);
	const unvoteMutation = useUnvoteSubmission(eventId);

	// demo：报名状态来自 demo 投影字段；live：走真实报名状态接口（结构不变）
	const { data: liveRegistration, isLoading: isLiveRegistrationLoading } =
		useEventRegistrationStatus(
			eventId,
			isDemoSource ? undefined : (userId ?? undefined),
		);
	const registration = isDemoSource
		? demoRegistration
			? { status: demoRegistration }
			: null
		: liveRegistration;
	const isRegistrationLoading = isDemoSource
		? false
		: isLiveRegistrationLoading;
	const hasActiveRegistration = isActiveRegistrationStatus(
		(registration?.status as RegistrationStatus) ?? null,
	);

	// demo 与 live 同一取数结构，仅端点不同（ISOLATE：demo-on → /api/demo/*）
	const { data: liveData, isLoading: isLiveLoading } = useEventSubmissions(
		eventId,
		{
			sort: "createdAt",
			order: "asc",
			includeVotes: true,
			enabled: !isDemoSource && Boolean(userId),
		},
	);
	const { data: demoData, isLoading: isDemoLoading } = useQuery({
		queryKey: ["demo-event-submissions-vote", eventId],
		enabled: isDemoSource,
		queryFn: async () => {
			const response = await fetch(
				`/api/demo/events/${eventId}/submissions?sort=createdAt&order=asc`,
				{ credentials: "include" },
			);
			if (!response.ok) {
				throw new Error(
					`Failed to load demo submissions: ${response.status}`,
				);
			}
			const payload = await response.json();
			return demoSubmissionListToGalleryResponse(payload.data);
		},
		staleTime: 1000,
	});
	const data = isDemoSource ? demoData : liveData;
	const isLoading = isDemoSource ? isDemoLoading : isLiveLoading;

	const userVotes = useMemo(
		() => new Set(data?.userVotes ?? []),
		[data?.userVotes],
	);

	const hasVoted = hasVotedOverride ?? userVotes.has(submissionId);
	const remainingVotes =
		remainingVotesOverride ?? data?.remainingVotes ?? null;
	const publicVoting = data?.publicVoting;
	const allowPublicVoting = publicVoting?.allowPublicVoting ?? true;
	const votingScope = publicVoting?.scope ?? "PARTICIPANTS";
	const requiresParticipantRegistration = votingScope === "PARTICIPANTS";
	const isUnlimitedVotes = publicVoting?.mode === "PER_PROJECT_LIKE";
	const voteQuota =
		publicVoting?.mode === "FIXED_QUOTA"
			? (publicVoting.quota ?? null)
			: null;
	const noVotesLeft =
		!isUnlimitedVotes &&
		remainingVotes !== null &&
		remainingVotes <= 0 &&
		!hasVoted;

	const isOwnTeam =
		Boolean(userId) &&
		(submission.teamLeader?.id === userId ||
			submission.teamMembers?.some((member) => member.id === userId));

	const votedSubmissions = useMemo(() => {
		const list: GallerySubmission[] = data?.submissions ?? [];
		return list.filter((s) => userVotes.has(s.id));
	}, [data?.submissions, userVotes]);

	const scrollToHistory = useCallback(() => {
		historyRef.current?.scrollIntoView({
			behavior: "smooth",
			block: "start",
		});
	}, []);

	const registerHref = `/events/${eventId}/register`;
	const submissionHref = `/events/${eventId}/submissions/${submissionId}`;
	const submissionsHref = `/events/${eventId}/submissions`;

	// demo 层只读：不发起真实投票写请求（与 P086 画廊同口径）
	const handleDemoVoteUnavailable = () => {
		toast.info("演示模式为只读", {
			description: "演示数据层不执行投票写操作，仅验证权限降级链。",
		});
	};

	const handleVote = async () => {
		if (isDemoSource) {
			handleDemoVoteUnavailable();
			return;
		}
		if (!userId) {
			toast.info("请先登录");
			return;
		}
		if (!isVotingOpen) {
			toast.info("投票未开放或已结束");
			return;
		}
		if (!allowPublicVoting) {
			toast.info("本场活动未开启观众投票");
			return;
		}
		if (requiresParticipantRegistration && isRegistrationLoading) {
			toast.info("正在确认您的报名信息，请稍后再试");
			return;
		}
		if (requiresParticipantRegistration && !hasActiveRegistration) {
			toast.info("报名活动后才可投票");
			return;
		}
		if (isOwnTeam) {
			toast.info("无法给自己的作品投票");
			return;
		}
		if (noVotesLeft) {
			toast.info("可用票数已用完", {
				description:
					voteQuota === null
						? "可先取消下方已投作品后再投"
						: `每人最多 ${voteQuota} 票，可先取消下方已投作品后再投`,
				action: {
					label: "查看已投",
					onClick: scrollToHistory,
				},
			});
			return;
		}

		try {
			const result = await voteMutation.mutateAsync(submissionId);
			setHasVotedOverride(true);
			setRemainingVotesOverride(result.remainingVotes);
			toast.success("投票成功", {
				description:
					result.remainingVotes === null
						? "已为该作品投票，可继续支持其他作品"
						: `还剩 ${result.remainingVotes} 票`,
			});
		} catch (error) {
			toast.error(toVotingErrorMessage(error, { voteQuota }));
		}
	};

	const handleUnvote = async (targetId: string) => {
		if (isDemoSource) {
			handleDemoVoteUnavailable();
			return;
		}
		if (!isVotingOpen) {
			toast.info("投票未开放或已结束");
			return;
		}
		if (!allowPublicVoting) {
			toast.info("本场活动未开启观众投票");
			return;
		}
		if (requiresParticipantRegistration) {
			if (isRegistrationLoading) {
				toast.info("正在确认您的报名信息，请稍后再试");
				return;
			}
			if (!hasActiveRegistration) {
				toast.info("报名活动后才可投票");
				return;
			}
		}
		setPendingUnvoteId(targetId);
		try {
			const result = await unvoteMutation.mutateAsync(targetId);
			setRemainingVotesOverride(result.remainingVotes);
			if (targetId === submissionId) {
				setHasVotedOverride(false);
			}
			toast.success("已取消投票", {
				description:
					result.remainingVotes === null
						? "已取消对该作品的投票"
						: `还剩 ${result.remainingVotes} 票`,
			});
		} catch (error) {
			toast.error(toVotingErrorMessage(error, { voteQuota }));
		} finally {
			setPendingUnvoteId(null);
		}
	};

	useEffect(() => {
		if (isDemoSource) return;
		if (autoVoteState !== "idle") return;
		if (!userId) return;
		if (!isVotingOpen) {
			setAutoVoteState("done");
			return;
		}
		if (isLoading || !data) return;
		if (!allowPublicVoting) {
			setAutoVoteState("done");
			return;
		}
		if (isOwnTeam) {
			setAutoVoteState("done");
			return;
		}
		if (requiresParticipantRegistration) {
			if (isRegistrationLoading) return;
			if (!hasActiveRegistration) {
				setAutoVoteState("done");
				return;
			}
		}
		if (hasVoted) {
			setAutoVoteState("done");
			return;
		}

		if (noVotesLeft) {
			setAutoVoteState("done");
			toast.info("可用票数已用完", {
				description:
					voteQuota === null
						? "可先取消下方已投作品后再投"
						: `每人最多 ${voteQuota} 票，可先取消下方已投作品后再投`,
				action: {
					label: "查看已投",
					onClick: scrollToHistory,
				},
			});
			scrollToHistory();
			return;
		}

		setAutoVoteState("running");
		void voteMutation
			.mutateAsync(submissionId)
			.then((result) => {
				setHasVotedOverride(true);
				setRemainingVotesOverride(result.remainingVotes);
				toast.success("投票成功", {
					description:
						result.remainingVotes === null
							? "已为该作品投票，可继续支持其他作品"
							: `还剩 ${result.remainingVotes} 票`,
				});
			})
			.catch((error) => {
				const message =
					error instanceof Error ? error.message : String(error);
				if (message.includes("already voted")) {
					setHasVotedOverride(true);
					return;
				}
				if (message.includes("used all available votes")) {
					toast.info("可用票数已用完", {
						description:
							voteQuota === null
								? "可先取消下方已投作品后再投"
								: `每人最多 ${voteQuota} 票，可先取消下方已投作品后再投`,
						action: {
							label: "查看已投",
							onClick: scrollToHistory,
						},
					});
					scrollToHistory();
					return;
				}
				toast.error(toVotingErrorMessage(error, { voteQuota }));
			})
			.finally(() => setAutoVoteState("done"));
	}, [
		autoVoteState,
		allowPublicVoting,
		data,
		hasActiveRegistration,
		hasVoted,
		isDemoSource,
		isOwnTeam,
		isLoading,
		isRegistrationLoading,
		isVotingOpen,
		noVotesLeft,
		requiresParticipantRegistration,
		scrollToHistory,
		submissionId,
		userId,
		voteMutation,
	]);

	const headerStatus = (() => {
		if (isDemoSource) {
			return {
				tone: "muted" as const,
				title: "演示模式只读",
				description: "演示数据层不执行投票写操作，可点击查看反馈",
			};
		}
		if (!isVotingOpen) {
			return votingEnded
				? {
						tone: "muted" as const,
						title: "投票已结束",
						description: "本活动已停止投票",
					}
				: {
						tone: "muted" as const,
						title: "投票未开放",
						description: "本活动暂未开放投票",
					};
		}
		if (autoVoteState === "running") {
			return {
				tone: "muted" as const,
				title: "正在为你投票…",
				description: "请稍等片刻",
			};
		}
		if (!userId) {
			return {
				tone: "muted" as const,
				title: "正在加载账号信息…",
				description: "请稍等片刻",
			};
		}
		if (requiresParticipantRegistration && isRegistrationLoading) {
			return {
				tone: "muted" as const,
				title: "正在确认投票资格…",
				description: "请稍等片刻",
			};
		}
		if (isLoading || !data) {
			return {
				tone: "muted" as const,
				title: "正在加载投票规则…",
				description: "请稍等片刻",
			};
		}
		if (!allowPublicVoting) {
			return {
				tone: "muted" as const,
				title: "未开启观众投票",
				description: "本场活动未开启观众投票",
			};
		}
		if (requiresParticipantRegistration && !hasActiveRegistration) {
			return {
				tone: "warn" as const,
				title: "需要先报名才能投票",
				description: "报名通过后即可获得投票资格",
			};
		}
		if (isOwnTeam) {
			return {
				tone: "warn" as const,
				title: "不能给自己的作品投票",
				description: "你是该作品的队员/队长",
			};
		}
		if (hasVoted) {
			return {
				tone: "success" as const,
				title: "投票成功",
				description: "感谢你的支持",
			};
		}
		if (noVotesLeft) {
			return {
				tone: "warn" as const,
				title: "票已用完",
				description: "先取消下方已投作品，再投这一票",
			};
		}
		return {
			tone: "muted" as const,
			title: "还未投票",
			description: isUnlimitedVotes
				? "逐项点赞（每个作品最多 1 次）"
				: `你还有 ${remainingVotes ?? "—"} 票`,
		};
	})();

	const statusIcon =
		autoVoteState === "running" ? (
			<Loader2 className="size-5 animate-spin text-hh-muted" />
		) : headerStatus.tone === "success" ? (
			<CheckCircle2 className="size-5 text-hh-orange-d" />
		) : headerStatus.tone === "warn" ? (
			<XCircle className="size-5 text-hh-warn-text" />
		) : (
			<div className="size-5" />
		);

	// 值表 §11.4：唯一「警告」色对 #FFF4D6/#8A6400 只作警示；
	// 成功/信息态用 orange-soft 底 + 深橙字（花火无 success/绿色 token）
	const statusBorderClass =
		headerStatus.tone === "success"
			? "border-hh-line bg-hh-orange-soft"
			: headerStatus.tone === "warn"
				? "border-hh-line bg-hh-warn-bg"
				: "border-hh-line bg-hh-surface";
	const statusTextClass =
		headerStatus.tone === "warn"
			? "text-hh-warn-text"
			: headerStatus.tone === "success"
				? "text-hh-orange-d"
				: "text-hh-ink";

	const actionDisabled =
		autoVoteState === "running" ||
		voteMutation.isPending ||
		unvoteMutation.isPending ||
		(!userId && !isDemoSource) ||
		(requiresParticipantRegistration && isRegistrationLoading) ||
		isLoading;

	return (
		<div className="space-y-6">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0 space-y-1.5">
					<p className="truncate text-xs font-bold uppercase tracking-[0.14em] text-hh-orange">
						{eventTitle ?? "活动投票"}
					</p>
					<h1 className="text-[26px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink lg:text-[30px]">
						{submission.name}
					</h1>
					{submission.tagline ? (
						<p className="mt-1 line-clamp-2 text-sm leading-[1.6] text-hh-muted">
							{submission.tagline}
						</p>
					) : null}
				</div>
				<div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
					<Badge className={isVotingOpen ? HH_TAG_HOT : HH_TAG}>
						{isVotingOpen
							? "投票中"
							: votingEnded
								? "已结束"
								: "未开放"}
					</Badge>
					<Button
						variant="ghost"
						size="sm"
						className={HH_BTN_GHOST_SM}
						asChild
					>
						<Link href={submissionsHref}>
							{t("submissions.viewAll")}
						</Link>
					</Button>
				</div>
			</div>

			<Card className={cn("border", statusBorderClass)}>
				<CardHeader className="pb-3">
					<CardTitle
						className={cn(
							"flex items-center gap-2 text-base",
							statusTextClass,
						)}
					>
						{statusIcon}
						{headerStatus.title}
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3">
					<p className="text-sm leading-[1.6] text-hh-muted">
						{headerStatus.description}
					</p>

					<Separator className="bg-hh-line" />

					<div className="flex flex-wrap gap-2 sm:flex-nowrap">
						<Button
							onClick={
								hasVoted
									? () => handleUnvote(submissionId)
									: handleVote
							}
							disabled={
								actionDisabled ||
								(!hasVoted &&
									(!isVotingOpen ||
										!allowPublicVoting ||
										(requiresParticipantRegistration &&
											!hasActiveRegistration) ||
										isOwnTeam ||
										noVotesLeft))
							}
							variant={hasVoted ? "outline" : "default"}
							className={
								hasVoted
									? cn(HH_VOTE_UNDO, "flex-1")
									: cn(HH_BTN_PRIMARY, "flex-1")
							}
						>
							{(voteMutation.isPending && !hasVoted) ||
							(unvoteMutation.isPending && hasVoted) ? (
								<Loader2 className="mr-2 size-4 animate-spin" />
							) : null}
							{hasVoted ? "撤销投票" : "投一票"}
						</Button>

						<Button
							variant="ghost"
							className={HH_BTN_GHOST}
							asChild
						>
							<Link href={submissionHref}>
								详情 <ChevronRight className="ml-1 size-4" />
							</Link>
						</Button>
					</div>

					{noVotesLeft ? (
						<Button
							variant="ghost"
							className={cn(HH_BTN_GHOST, "w-full")}
							onClick={scrollToHistory}
						>
							查看/取消已投作品
						</Button>
					) : null}

					{requiresParticipantRegistration &&
					!hasActiveRegistration &&
					isVotingOpen ? (
						<Button
							variant="default"
							className={cn(HH_BTN_PRIMARY, "w-full")}
							asChild
						>
							<Link href={registerHref}>去报名活动</Link>
						</Button>
					) : null}
				</CardContent>
			</Card>

			<div ref={historyRef} className="pt-2">
				<Card className={HH_CARD}>
					<CardHeader className="pb-3">
						<CardTitle className={cn("text-base", "text-hh-ink")}>
							已投票记录
							{isLoading ? null : (
								<span className="ml-2 text-sm font-normal tabular-nums text-hh-muted">
									{votedSubmissions.length}
									{remainingVotes === null
										? null
										: ` / ${votedSubmissions.length + remainingVotes}`}
								</span>
							)}
						</CardTitle>
					</CardHeader>
					<CardContent className="space-y-3">
						{isLoading ? (
							<div className="flex items-center gap-2 text-sm text-hh-muted">
								<Loader2 className="size-4 animate-spin" />
								加载中…
							</div>
						) : votedSubmissions.length === 0 ? (
							<p className="text-[13px] text-hh-muted">
								你还没有投过票
							</p>
						) : (
							<div className="space-y-2">
								{votedSubmissions.map((item) => {
									const itemHref = `/events/${eventId}/submissions/${item.id}`;
									const isPending =
										pendingUnvoteId === item.id;
									return (
										<div
											key={item.id}
											className={cn(
												"flex items-center justify-between gap-3 rounded-[16px] border border-hh-line bg-hh-fill p-3",
												item.id === submissionId &&
													"border-hh-orange bg-hh-orange-soft",
											)}
										>
											<Link
												href={itemHref}
												className="min-w-0"
											>
												<p className="truncate text-[13px] font-semibold text-hh-ink">
													{item.name}
												</p>
												{item.tagline ? (
													<p className="truncate text-xs text-hh-muted">
														{item.tagline}
													</p>
												) : null}
											</Link>
											<Button
												variant="outline"
												size="sm"
												onClick={() =>
													handleUnvote(item.id)
												}
												disabled={
													actionDisabled || isPending
												}
												className={cn(
													"shrink-0",
													HH_VOTE_UNDO_SM,
												)}
											>
												{isPending ? (
													<Loader2 className="size-4 animate-spin" />
												) : (
													"撤销投票"
												)}
											</Button>
										</div>
									);
								})}
							</div>
						)}
					</CardContent>
				</Card>
			</div>
		</div>
	);
}
