"use client";

import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import {
	Edit,
	Image,
	LayoutGrid,
	List,
	Loader2,
	Music2,
	Play,
	Trophy,
	UserRound,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { ACTIVE_REGISTRATION_STATUSES } from "@/features/event-submissions/constants";
import {
	useEventSubmissions,
	useUnvoteSubmission,
	useVoteSubmission,
	useVotingResults,
} from "@/features/event-submissions/hooks";
import { toVotingErrorMessage } from "@/features/event-submissions/utils/voting-error-messages";
import { usePageVisibility } from "@/hooks/use-page-visibility";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import type { RegistrationStatus } from "@community/lib-shared/prisma-enums";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Skeleton } from "@community/ui/ui/skeleton";
import { ToggleGroup, ToggleGroupItem } from "@community/ui/ui/toggle-group";
import { useQuery } from "@tanstack/react-query";
import { SubmissionsActionButton } from "./SubmissionsActionButton";
import {
	type GalleryListResponse,
	type GallerySubmission,
	demoSubmissionListToGalleryResponse,
	hasVoteCount,
} from "./demo-view";
import {
	HH_BTN_GHOST_SM,
	HH_BTN_PRIMARY,
	HH_CARD_WORK,
	HH_MODAL_CONTENT,
	HH_MODAL_DESC,
	HH_MODAL_HEADER,
	HH_MODAL_TITLE,
	HH_PILL,
	HH_TAG_HOT,
	HH_TAG_INK,
	HH_VOTE,
	HH_VOTE_MUTED,
	HH_VOTE_ON,
} from "./hh-style";
import { useEventRegistrationStatus } from "./useEventRegistrationStatus";
// Removed fallback caption track for media preview per product decision

interface EventSubmissionsGalleryProps {
	eventId: string;
	// When true, show final results (ranks and exact vote counts)
	showResults?: boolean;
	// When true, allow voting; when false, disable voting buttons
	isVotingOpen?: boolean;
	// 投票窗口确已结束（endTime 已过）：未结束时关闭态应显示「投票未开放」而非「已结束」
	votingEnded?: boolean;
	// When true (default), gallery shows vote counts and live standings; when false, hide them
	showVotesOnGallery?: boolean;
	// Whether submissions are currently open for this event
	isSubmissionOpen?: boolean;
	// Whether to show the inline submission CTA within the gallery header
	showInlineSubmissionCta?: boolean;
	/** demo = DEMO_JSON 投影（/api/demo/...），live = 真实 API（默认） */
	dataSource?: "demo" | "live";
	/** demo 数据面：活动报名状态来自 demo 投影（真实 /api/events/:id/registration 不存在） */
	demoRegistration?: "APPROVED" | "PENDING" | "WAITLISTED" | null;
	/** DEF-EVENTS-012（B3）：预置过滤（?mine=1 → mine，管理我的作品落点） */
	defaultFilter?: "all" | "mine" | "voted";
}

// Available sort options
const ALL_SORT_OPTIONS = [
	{ value: "createdAt:asc", label: "最早提交" },
	{ value: "createdAt:desc", label: "最新提交" },
	{ value: "voteCount:desc", label: "票数 (从高到低)" },
	{ value: "voteCount:asc", label: "票数 (从低到高)" },
	{ value: "name:asc", label: "名称 (A-Z)" },
];

export function EventSubmissionsGallery({
	eventId,
	showResults = false,
	isVotingOpen = false,
	votingEnded = false,
	showVotesOnGallery = true,
	isSubmissionOpen = false,
	showInlineSubmissionCta = true,
	dataSource = "live",
	demoRegistration = null,
	defaultFilter = "all",
}: EventSubmissionsGalleryProps) {
	// Default to earliest submission order (Oldest -> Newest)
	const [sortValue, setSortValue] = useState("createdAt:asc");
	const [sortBy, sortOrder] = sortValue.split(":");

	// 筛选状态（DEF-EVENTS-012：可由 ?mine=1 预置，落「我的作品」视图）
	const [filter, setFilter] = useState<"all" | "mine" | "voted">(
		defaultFilter,
	);
	const [viewMode, setViewMode] = useState<"grid" | "list">("list");
	const [isLeaderboardOpen, setIsLeaderboardOpen] = useState(false);
	const [pendingSubmissionIds, setPendingSubmissionIds] = useState<
		Set<string>
	>(() => new Set());
	const [remainingVotesOverride, setRemainingVotesOverride] = useState<
		number | null
	>(null);
	// .vote pop 反馈（值表 §10.5：点击加 .pop，pop .35s 40% scale(1.18)）——纯视觉，不影响投票数据流
	const [popVoteId, setPopVoteId] = useState<string | null>(null);

	const markSubmissionPending = (id: string) => {
		setPendingSubmissionIds((prev) => {
			const next = new Set(prev);
			next.add(id);
			return next;
		});
	};

	// 触发 .vote pop（350ms 后移除类名；重复点击重新计时）
	const votePopTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const triggerVotePop = (id: string) => {
		if (votePopTimer.current) {
			clearTimeout(votePopTimer.current);
		}
		setPopVoteId(id);
		votePopTimer.current = setTimeout(() => setPopVoteId(null), 350);
	};
	useEffect(() => {
		return () => {
			if (votePopTimer.current) {
				clearTimeout(votePopTimer.current);
			}
		};
	}, []);

	const clearSubmissionPending = (id: string) => {
		setPendingSubmissionIds((prev) => {
			const next = new Set(prev);
			next.delete(id);
			return next;
		});
	};

	// Only show vote visuals when voting is open, not showing final results, and gallery display is enabled
	// This creates a fun "live" feel without revealing final ranks
	const showLiveVoteVisuals =
		isVotingOpen && !showResults && showVotesOnGallery;

	// Unified gate: whether we can show any vote numbers or standings in the gallery
	const canShowVotes =
		showVotesOnGallery && (showResults || showLiveVoteVisuals);

	// DEF-EVENTS-010（B3）：结果模式接通专用投票结果端点
	// GET /api/events/:eventId/voting-results（服务端 judgeWeight/publicWeight
	// 综合分 + rank），最终榜单不再纯客户端排序。非 HACKATHON（端点 400）或
	// demo 数据面回退既有客户端 voteCount 排序，既有行为 100% 兼容。
	const { data: votingResults, isError: isVotingResultsError } =
		useVotingResults(eventId, {
			enabled: canShowVotes && showResults && dataSource !== "demo",
		});
	const serverRankedResults =
		showResults && !isVotingResultsError
			? (votingResults?.submissions ?? null)
			: null;

	// Ensure `voteCount` sort is only used when vote visibility is allowed
	useEffect(() => {
		if (sortBy === "voteCount" && !canShowVotes) {
			setSortValue("createdAt:asc");
		}
	}, [canShowVotes, sortBy]);

	const sortOptions = useMemo(() => {
		// Filter options based on visibility
		return ALL_SORT_OPTIONS.filter((opt) => {
			if (opt.value.startsWith("voteCount")) {
				return canShowVotes;
			}
			return true;
		});
	}, [canShowVotes]);

	const isVisible = usePageVisibility();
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
		refetchInterval: 60 * 1000,
	});
	const user = isDemoSource ? (demoIdentityUser ?? null) : sessionUser;
	const userId = user?.id;
	const pathname = usePathname();
	const router = useRouter();
	const registerHref = `/events/${eventId}/register`;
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
	const hasActiveRegistration = Boolean(
		registration?.status &&
			ACTIVE_REGISTRATION_STATUSES.includes(
				registration.status as RegistrationStatus,
			),
	);
	const isRegistrationApproved = registration?.status === "APPROVED";

	// 2s 可见轮询结构保持：demo 与 live 同一节奏，只是端点不同（ISOLATE）
	const { data: liveData, isLoading: isLiveLoading } = useEventSubmissions(
		eventId,
		{
			sort: sortBy,
			order: sortOrder as "asc" | "desc",
			includeVotes: true,
			refetchInterval: isVisible ? 2000 : false,
			enabled: !isDemoSource,
		},
	);
	const { data: demoData, isLoading: isDemoLoading } = useQuery({
		queryKey: ["demo-event-submissions", eventId, sortBy, sortOrder],
		enabled: isDemoSource,
		queryFn: async () => {
			const response = await fetch(
				`/api/demo/events/${eventId}/submissions?sort=${sortBy}&order=${sortOrder}`,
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
		refetchInterval: isVisible ? 2000 : false,
		staleTime: 1000,
	});

	const data: GalleryListResponse | undefined = isDemoSource
		? demoData
		: liveData;
	const isLoading = isDemoSource ? isDemoLoading : isLiveLoading;

	const voteMutation = useVoteSubmission(eventId);
	const unvoteMutation = useUnvoteSubmission(eventId);
	// demo 层只读：不发起真实投票写请求
	const handleDemoVoteUnavailable = () => {
		toast.info("演示模式为只读", {
			description: "演示数据层不执行投票写操作，仅验证权限降级链。",
		});
	};

	const submissions = data?.submissions ?? [];

	useEffect(() => {
		if (!user) {
			setRemainingVotesOverride(null);
			return;
		}
		if (data) {
			setRemainingVotesOverride(data.remainingVotes ?? null);
		}
	}, [data, user]);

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
	const votedIds = useMemo(
		() => new Set(data?.userVotes ?? []),
		[data?.userVotes],
	);

	// 筛选逻辑
	const filteredSubmissions = useMemo(() => {
		if (filter === "all") return submissions;

		if (filter === "mine") {
			return submissions.filter(
				(s) =>
					userId &&
					(s.teamLeader?.id === userId ||
						s.teamMembers?.some((m) => m.id === userId)),
			);
		}

		if (filter === "voted") {
			return submissions.filter((s) => votedIds.has(s.id));
		}

		return submissions;
	}, [submissions, filter, userId, votedIds]);
	const shouldShowRegistrationNotice = Boolean(
		user &&
			filter !== "all" &&
			!isRegistrationApproved &&
			!isRegistrationLoading,
	);

	const leaderboardSubmissions = useMemo(() => {
		if (!canShowVotes) return [];

		const getSubmissionTime = (submission: GallerySubmission) => {
			const dateString =
				submission.submittedAt ||
				// Some payloads may include createdAt; fall back to it for tie-breaking
				(submission as any).createdAt ||
				submission.updatedAt;
			const time = dateString ? new Date(dateString).getTime() : 0;
			return Number.isNaN(time) ? 0 : time;
		};

		return [...submissions].sort((a, b) => {
			// Sort by votes desc（票数字段缺席按 0 参与排序，渲染层仍按字段缺席隐藏）
			const voteDiff = (b.voteCount ?? 0) - (a.voteCount ?? 0);
			if (voteDiff !== 0) return voteDiff;
			// Fallback: earlier submission wins when votes tie
			return getSubmissionTime(a) - getSubmissionTime(b);
		});
	}, [submissions, canShowVotes]);

	const scrollToSubmission = (id: string) => {
		const element = document.getElementById(`submission-${id}`);
		if (element) {
			element.scrollIntoView({ behavior: "smooth", block: "center" });
			// Add a temporary highlight effect
			element.classList.add("ring-2", "ring-primary", "ring-offset-2");
			setTimeout(() => {
				element.classList.remove(
					"ring-2",
					"ring-primary",
					"ring-offset-2",
				);
			}, 2000);
		}
	};

	const handleRequireAuth = (redirectPath?: string) => {
		const targetPath = redirectPath || pathname || `/events/${eventId}`;
		const redirectTo = encodeURIComponent(targetPath);
		router.push(`/auth/login?redirectTo=${redirectTo}`);
	};

	const handleVote = async (submission: GallerySubmission) => {
		if (!user) {
			handleRequireAuth();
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
				router.push(registerHref);
				return;
			}
		}
		if (isDemoSource) {
			handleDemoVoteUnavailable();
			return;
		}
		if (pendingSubmissionIds.has(submission.id)) return;
		try {
			markSubmissionPending(submission.id);
			const result = await voteMutation.mutateAsync(submission.id);
			setRemainingVotesOverride(result.remainingVotes);
			toast.success("投票成功", {
				description:
					result.remainingVotes === null
						? "已为该作品投票，可继续支持其他作品"
						: `还剩 ${result.remainingVotes} 票`,
			});
		} catch (error) {
			toast.error(toVotingErrorMessage(error, { voteQuota }));
		} finally {
			clearSubmissionPending(submission.id);
		}
	};

	const handleUnvote = async (submission: GallerySubmission) => {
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
		if (isDemoSource) {
			handleDemoVoteUnavailable();
			return;
		}
		if (pendingSubmissionIds.has(submission.id)) return;
		try {
			markSubmissionPending(submission.id);
			const result = await unvoteMutation.mutateAsync(submission.id);
			setRemainingVotesOverride(result.remainingVotes);
			toast.success("已取消投票", {
				description:
					result.remainingVotes === null
						? "已取消对该作品的投票"
						: `还剩 ${result.remainingVotes} 票`,
			});
		} catch (error) {
			toast.error(toVotingErrorMessage(error, { voteQuota }));
		} finally {
			clearSubmissionPending(submission.id);
		}
	};

	const renderVoteButton = (submission: GallerySubmission) => {
		const hasVoted = votedIds.has(submission.id);
		const userId = user?.id;
		// Disable voting for anyone on the submission's team (leader or members)
		const isOwnTeam =
			Boolean(userId) &&
			(submission.teamLeader?.id === userId ||
				submission.teamMembers?.some((m) => m.id === userId));
		const noVotesLeft =
			remainingVotes !== null && remainingVotes <= 0 && !hasVoted;
		const isPending = pendingSubmissionIds.has(submission.id);
		// .vote 固定 32px（值表 §10.5，无移动端放大）
		const buttonTouchClass = "!h-8 !px-3.5 !text-[13px]";
		const votePopClass =
			popVoteId === submission.id ? "hh-vote-pop" : undefined;

		// 投票未开放时禁用所有投票按钮（区分「未开放」与「已结束」，避免误导）
		if (!isVotingOpen) {
			return (
				<Button
					variant="ghost"
					size="sm"
					disabled
					className={cn(buttonTouchClass, HH_VOTE_MUTED)}
				>
					{votingEnded ? "投票已结束" : "投票未开放"}
				</Button>
			);
		}

		if (!allowPublicVoting) {
			return (
				<Button
					variant="ghost"
					size="sm"
					disabled
					className={cn(buttonTouchClass, HH_VOTE_MUTED)}
				>
					未开启投票
				</Button>
			);
		}

		if (!user) {
			return (
				<Button
					variant="ghost"
					size="sm"
					onClick={() => handleRequireAuth()}
					className={cn(buttonTouchClass, HH_BTN_GHOST_SM)}
				>
					登录后投票
				</Button>
			);
		}

		if (requiresParticipantRegistration) {
			if (isRegistrationLoading) {
				return (
					<Button
						variant="ghost"
						size="sm"
						disabled
						className={cn(buttonTouchClass, HH_VOTE_MUTED)}
					>
						确认资格中…
					</Button>
				);
			}
			if (!hasActiveRegistration) {
				return (
					<Button
						variant="ghost"
						size="sm"
						onClick={() => router.push(registerHref)}
						className={cn(buttonTouchClass, HH_BTN_GHOST_SM)}
					>
						报名后投票
					</Button>
				);
			}
		}

		if (isOwnTeam) {
			return (
				<Button
					variant="ghost"
					size="sm"
					asChild
					className={cn(buttonTouchClass, HH_BTN_GHOST_SM)}
				>
					<Link
						href={`/events/${eventId}/submissions/${submission.id}/edit`}
						title="自己的作品，不能投票"
					>
						<Edit className="w-4 h-4 mr-1" />
						编辑
					</Link>
				</Button>
			);
		}

		if (hasVoted) {
			return (
				<Button
					variant="ghost"
					size="sm"
					onClick={() => {
						triggerVotePop(submission.id);
						handleUnvote(submission);
					}}
					disabled={isPending}
					className={cn(buttonTouchClass, votePopClass, HH_VOTE_ON)}
				>
					{isPending ? (
						<Loader2 className="h-4 w-4 animate-spin" />
					) : (
						"取消投票"
					)}
				</Button>
			);
		}

		if (noVotesLeft) {
			return (
				<Button
					variant="ghost"
					size="sm"
					disabled={isPending}
					onClick={() => {
						if (isPending) return;
						toast.info("可用票数已用完", {
							description:
								voteQuota === null
									? "可先取消已投作品后再投"
									: `每人最多 ${voteQuota} 票，可先取消已投作品后再投`,
							action: {
								label: "查看已投",
								onClick: () => setFilter("voted"),
							},
						});
					}}
					title={
						voteQuota === null
							? "可先取消已投作品后再投"
							: `每人最多 ${voteQuota} 票，可先取消已投作品后再投`
					}
					className={cn(buttonTouchClass, HH_VOTE_MUTED)}
				>
					票已用完
				</Button>
			);
		}

		return (
			<Button
				variant="ghost"
				size="sm"
				disabled={isPending}
				onClick={() => {
					triggerVotePop(submission.id);
					handleVote(submission);
				}}
				className={cn(buttonTouchClass, votePopClass, HH_VOTE)}
			>
				{isPending ? (
					<Loader2 className="h-4 w-4 animate-spin" />
				) : (
					"投票"
				)}
			</Button>
		);
	};

	const getPreviewData = (submission: GallerySubmission) => {
		const firstVideo = submission.attachments?.find(
			(att) => att.fileType === "video",
		);
		const firstAudio = submission.attachments?.find(
			(att) => att.fileType === "audio",
		);
		const firstImage = submission.attachments?.find(
			(att) => att.fileType === "image",
		);

		const previewImage =
			submission.coverImage || firstImage?.fileUrl || null;
		const mediaBadge = firstVideo ? "video" : firstAudio ? "audio" : null;

		return { previewImage, mediaBadge };
	};

	return (
		<div className="space-y-6">
			{/* .vote pop（值表 §10.5，style.css:134）：点击 .35s，40% scale(1.18) */}
			<style>
				{
					"@keyframes hh-vote-pop { 40% { transform: scale(1.18) } } .hh-vote-pop { animation: hh-vote-pop 0.35s var(--hh-ease, cubic-bezier(.2,.8,.2,1)) both; }"
				}
			</style>
			<div className="space-y-3">
				<div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
					<div className="min-w-0">
						<h2 className="font-brand text-[20px] font-extrabold tracking-[-0.01em] text-hh-ink">
							作品展示与投票
						</h2>
						{isVotingOpen ? (
							!allowPublicVoting ? (
								<p className="text-sm text-hh-muted">
									本场活动未开启观众投票
								</p>
							) : user ? (
								!requiresParticipantRegistration ||
								hasActiveRegistration ? (
									<div className="space-y-1">
										<p className="text-sm text-hh-muted">
											{isUnlimitedVotes ? (
												<>
													逐项点赞（每个作品最多 1
													次）
												</>
											) : (
												<>
													你还有{" "}
													<span
														className={cn(
															"font-medium",
															remainingVotes ===
																0 &&
																"text-hh-orange-d font-semibold",
														)}
													>
														{remainingVotes ?? "—"}
													</span>{" "}
													票
												</>
											)}
										</p>
										<p className="text-xs text-hh-muted">
											{isUnlimitedVotes
												? `已投 ${votedIds.size} 个作品；不能投自己的作品`
												: `每人最多 ${voteQuota ?? "—"} 票，可随时取消已投作品释放票数；不能投自己的作品`}
										</p>
									</div>
								) : isRegistrationLoading ? (
									<p className="text-sm text-hh-muted">
										正在确认您的报名状态…
									</p>
								) : (
									<p className="text-sm text-hh-muted">
										报名活动后即可参与投票
									</p>
								)
							) : (
								<p className="text-sm text-hh-muted">
									登录后即可参与投票
								</p>
							)
						) : votingEnded ? (
							<p className="text-sm text-hh-muted">
								投票已结束，查看最终结果
							</p>
						) : (
							<p className="text-sm text-hh-muted">
								尚未开放投票，尽请期待
							</p>
						)}
					</div>

					{showInlineSubmissionCta && (
						<SubmissionsActionButton
							eventId={eventId}
							isSubmissionOpen={isSubmissionOpen}
							size="sm"
							className="w-full sm:w-auto md:hidden"
						/>
					)}
				</div>

				<div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
					{user && (
						<ToggleGroup
							type="single"
							variant="outline"
							size="lg"
							value={filter}
							onValueChange={(value) => {
								if (value) setFilter(value as typeof filter);
							}}
							className="w-full md:w-auto"
						>
							<ToggleGroupItem value="all" className={HH_PILL}>
								全部
							</ToggleGroupItem>
							<ToggleGroupItem value="mine" className={HH_PILL}>
								我的作品
							</ToggleGroupItem>
							<ToggleGroupItem value="voted" className={HH_PILL}>
								已投票
							</ToggleGroupItem>
						</ToggleGroup>
					)}

					<div className="flex flex-wrap items-center gap-2 md:justify-end">
						<ToggleGroup
							type="single"
							variant="outline"
							size="sm"
							value={viewMode}
							onValueChange={(value) => {
								if (value)
									setViewMode(value as typeof viewMode);
							}}
						>
							<ToggleGroupItem
								value="grid"
								aria-label="网格模式"
								className={HH_PILL}
							>
								<LayoutGrid className="h-4 w-4" />
							</ToggleGroupItem>
							<ToggleGroupItem
								value="list"
								aria-label="列表模式"
								className={HH_PILL}
							>
								<List className="h-4 w-4" />
							</ToggleGroupItem>
						</ToggleGroup>

						{canShowVotes && (
							<Dialog
								open={isLeaderboardOpen}
								onOpenChange={setIsLeaderboardOpen}
							>
								<DialogTrigger asChild>
									<Button
										variant="ghost"
										size="sm"
										className={`${HH_BTN_GHOST_SM} gap-1.5`}
									>
										<Trophy className="h-4 w-4" />
										排行榜
									</Button>
								</DialogTrigger>
								<DialogContent
									className={`${HH_MODAL_CONTENT} sm:max-w-md`}
								>
									<DialogHeader className={HH_MODAL_HEADER}>
										<DialogTitle className={HH_MODAL_TITLE}>
											{showResults
												? "最终榜单"
												: "实时榜单"}
										</DialogTitle>
										<DialogDescription
											className={HH_MODAL_DESC}
										>
											点击作品可定位到列表中的对应卡片。
										</DialogDescription>
									</DialogHeader>

									<div className="max-h-[60vh] overflow-auto pr-1 space-y-2">
										{serverRankedResults &&
										serverRankedResults.length > 0 ? (
											// DEF-EVENTS-010（B3）：结果模式读专用端点，
											// 服务端统一 rank/综合分口径
											serverRankedResults
												.slice(0, 10)
												.map((entry) => (
													<button
														key={entry.id}
														type="button"
														className="w-full rounded-[16px] border border-hh-line bg-hh-surface p-2.5 text-left transition-all duration-200 ease-hh hover:bg-hh-fill"
														onClick={() => {
															setIsLeaderboardOpen(
																false,
															);
															scrollToSubmission(
																entry.id,
															);
														}}
													>
														<div className="flex items-center gap-3">
															<div
																className={cn(
																	"flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-brand text-xs font-bold",
																	entry.rank ===
																		1
																		? "bg-hh-primary text-hh-white"
																		: entry.rank ===
																				2
																			? "bg-hh-selected text-hh-white"
																			: entry.rank ===
																					3
																				? "bg-hh-orange-soft text-hh-orange-d"
																				: "bg-hh-fill text-hh-muted",
																)}
															>
																{entry.rank}
															</div>
															<div className="min-w-0 flex-1">
																<p className="truncate text-sm font-medium">
																	{
																		entry.title
																	}
																</p>
																<p className="truncate text-xs text-hh-muted">
																	{[
																		entry
																			.user
																			?.name ??
																			"-",
																		...(entry
																			.awards
																			?.length
																			? [
																					entry.awards
																						.map(
																							(
																								item,
																							) =>
																								item
																									.award
																									.name,
																						)
																						.join(
																							"、",
																						),
																				]
																			: []),
																	].join(
																		" · ",
																	)}
																</p>
															</div>
															<div className="text-right">
																<p className="font-brand text-sm font-extrabold text-hh-orange-d">
																	{
																		entry.weightedScore
																	}
																</p>
																<p className="text-[10px] text-hh-muted">
																	综合分
																</p>
															</div>
														</div>
													</button>
												))
										) : leaderboardSubmissions.length ===
											0 ? (
											<div className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-6 py-8 text-center text-[13px] text-hh-muted">
												暂无榜单数据
											</div>
										) : (
											// 回退：非 HACKATHON（端点 400）/demo 数据面/
											// 端点暂无达标作品时，维持既有客户端排序
											leaderboardSubmissions
												.slice(0, 10)
												.map((submission, index) => (
													<button
														key={submission.id}
														type="button"
														className="w-full rounded-[16px] border border-hh-line bg-hh-surface p-2.5 text-left transition-all duration-200 ease-hh hover:bg-hh-fill"
														onClick={() => {
															setIsLeaderboardOpen(
																false,
															);
															scrollToSubmission(
																submission.id,
															);
														}}
													>
														<div className="flex items-center gap-3">
															<div
																className={cn(
																	"flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-brand text-xs font-bold",
																	index === 0
																		? "bg-hh-primary text-hh-white"
																		: index ===
																				1
																			? "bg-hh-selected text-hh-white"
																			: index ===
																					2
																				? "bg-hh-orange-soft text-hh-orange-d"
																				: "bg-hh-fill text-hh-muted",
																)}
															>
																{index + 1}
															</div>
															<div className="min-w-0 flex-1">
																<p className="truncate text-sm font-medium">
																	{
																		submission.name
																	}
																</p>
																<p className="truncate text-xs text-hh-muted">
																	{submission
																		.teamLeader
																		?.name ??
																		"-"}
																</p>
															</div>
															<div className="text-right">
																{hasVoteCount(
																	submission,
																) ? (
																	<p className="font-brand text-sm font-extrabold text-hh-orange-d">
																		▲{" "}
																		{
																			submission.voteCount
																		}
																	</p>
																) : (
																	<p className="text-[10px] text-hh-muted">
																		票数未公开
																	</p>
																)}
																<p className="text-[10px] text-hh-muted">
																	票
																</p>
															</div>
														</div>
													</button>
												))
										)}
									</div>
								</DialogContent>
							</Dialog>
						)}

						<Select value={sortValue} onValueChange={setSortValue}>
							<SelectTrigger className="!h-9 !w-full !rounded-full !border-hh-line !bg-hh-surface !shadow-hh sm:max-w-[220px]">
								<SelectValue placeholder="排序方式" />
							</SelectTrigger>
							<SelectContent>
								{sortOptions.map((option) => (
									<SelectItem
										key={option.value}
										value={option.value}
									>
										{option.label}
									</SelectItem>
								))}
							</SelectContent>
						</Select>
					</div>
				</div>
			</div>
			{shouldShowRegistrationNotice ? (
				<div className="rounded-[24px] border border-dashed border-hh-line bg-hh-fill p-8 text-center space-y-4">
					<p className="text-base font-semibold">
						您还未报名参与该活动
					</p>
					<Button
						asChild
						size="lg"
						variant="ghost"
						className={`${HH_BTN_PRIMARY} w-full sm:w-auto`}
					>
						<Link href={registerHref}>立即报名</Link>
					</Button>
				</div>
			) : isLoading ? (
				viewMode === "grid" ? (
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{Array.from({ length: 6 }).map((_, index) => (
							<Skeleton
								key={index}
								className="!h-72 w-full rounded-[20px] bg-hh-fill"
							/>
						))}
					</div>
				) : (
					<div className="space-y-3">
						{Array.from({ length: 6 }).map((_, index) => (
							<Skeleton
								key={index}
								className="!h-24 w-full rounded-[20px] bg-hh-fill"
							/>
						))}
					</div>
				)
			) : filteredSubmissions.length === 0 ? (
				<div className="rounded-[24px] border border-dashed border-hh-line bg-hh-surface px-6 py-10 text-center text-[13px] text-hh-muted">
					<p>
						{filter === "all"
							? "还没有作品提交，快来成为第一个吧！"
							: filter === "mine"
								? "你还没有提交作品"
								: "你还没有投票"}
					</p>
				</div>
			) : (
				<div
					data-testid="community-event-gallery"
					className={cn(
						viewMode === "grid"
							? "grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
							: "space-y-3",
					)}
				>
					{filteredSubmissions.map((submission) => {
						const { previewImage, mediaBadge } =
							getPreviewData(submission);
						const isMine =
							userId &&
							(submission.teamLeader?.id === userId ||
								submission.teamMembers?.some(
									(m) => m.id === userId,
								));

						if (viewMode === "list") {
							return (
								<div
									key={submission.id}
									id={`submission-${submission.id}`}
									data-submission-id={submission.id}
									className={`group overflow-hidden scroll-mt-24 p-3 transition-all duration-200 ease-hh hover:-translate-y-0.5 hover:shadow-hh-lg ${HH_CARD_WORK}`}
								>
									<div>
										<div className="flex items-center gap-3">
											<Link
												href={`/events/${submission.eventId}/submissions/${submission.id}`}
												className="relative h-16 w-16 shrink-0 overflow-hidden rounded-[12px] border border-hh-line bg-hh-fill"
											>
												{previewImage ? (
													<img
														src={previewImage}
														alt={submission.name}
														loading="lazy"
														className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
													/>
												) : (
													<div className="flex h-full w-full items-center justify-center bg-hh-paper text-hh-muted">
														{mediaBadge ===
														"video" ? (
															<Play className="h-5 w-5 opacity-70" />
														) : mediaBadge ===
															"audio" ? (
															<Music2 className="h-5 w-5 opacity-70" />
														) : (
															<Image className="h-5 w-5 opacity-70" />
														)}
													</div>
												)}

												{mediaBadge && (
													<div className="absolute left-1 top-1 inline-flex items-center gap-1 rounded-full bg-hh-selected/85 px-1.5 py-0.5 text-[10px] font-semibold text-hh-white">
														{mediaBadge ===
														"video" ? (
															<Play className="h-2.5 w-2.5" />
														) : (
															<Music2 className="h-2.5 w-2.5" />
														)}
													</div>
												)}
											</Link>

											<div className="min-w-0 flex-1 flex flex-col gap-1">
												<div className="flex items-center gap-2 flex-wrap">
													<Link
														href={`/events/${submission.eventId}/submissions/${submission.id}`}
														className="mb-0.5 line-clamp-1 text-sm font-semibold leading-tight text-hh-ink hover:text-hh-orange-d md:text-base"
													>
														{submission.name}
													</Link>
													{isMine && (
														<Badge
															variant="secondary"
															className={
																HH_TAG_INK
															}
														>
															我的作品
														</Badge>
													)}
													{isMine && isVotingOpen && (
														<Badge
															variant="outline"
															className="!h-5 !rounded-full !border-none !bg-hh-warn-bg !px-2 !py-0 text-[10px] !font-semibold !text-hh-warn-text"
														>
															不能投自己
														</Badge>
													)}
													{user &&
														votedIds.has(
															submission.id,
														) && (
															<Badge
																variant="outline"
																className={
																	HH_TAG_HOT
																}
															>
																已投
															</Badge>
														)}
													{showResults &&
														submission.rank &&
														submission.rank <=
															3 && (
															<Badge
																variant="secondary"
																className="!h-5 shrink-0 items-center gap-1 !rounded-full !border-none !bg-hh-orange-soft px-1.5 text-[10px] !font-semibold !text-hh-orange-d"
															>
																<Trophy
																	className={cn(
																		"h-3 w-3",
																		submission.rank ===
																			1 &&
																			"text-hh-orange-d",
																	)}
																/>
																<span className="font-semibold">
																	#
																	{
																		submission.rank
																	}
																</span>
															</Badge>
														)}
												</div>

												<p className="text-xs text-hh-muted/80 line-clamp-1">
													{submission.tagline ||
														submission.description ||
														"暂未填写简介"}
												</p>

												<div className="flex items-center gap-3 text-xs text-hh-muted pt-0.5">
													<div className="flex items-center gap-1.5">
														<Avatar className="h-4 w-4">
															<AvatarImage
																src={
																	submission
																		.teamLeader
																		?.avatar ??
																	undefined
																}
															/>
															<AvatarFallback className="text-[8px]">
																{submission.teamLeader?.name?.[0]?.toUpperCase()}
															</AvatarFallback>
														</Avatar>
														<span className="truncate max-w-[100px]">
															{submission
																.teamLeader
																?.name ?? "-"}
														</span>
													</div>
													<div className="flex items-center gap-1">
														<UserRound className="h-3 w-3" />
														<span>
															{
																submission.teamSize
															}
														</span>
													</div>
												</div>
											</div>

											<div className="flex flex-col items-end gap-1 shrink-0 pl-2">
												{/* 票数 `▲ N`（值表 §10.5 投票业务规则，event.js 票数格式） */}
												{canShowVotes &&
												hasVoteCount(submission) ? (
													<span
														className={cn(
															"mb-1 inline-flex items-center font-brand text-xs font-extrabold",
															submission.voteCount >
																0
																? "text-hh-orange-d"
																: "text-hh-muted",
															showLiveVoteVisuals &&
																submission.voteCount >
																	0 &&
																"text-hh-orange-d",
														)}
														title={
															showResults
																? "最终票数"
																: "实时热度"
														}
													>
														▲ {submission.voteCount}
													</span>
												) : (
													<span className="mb-1 inline-flex items-center gap-1 text-xs text-hh-muted">
														票数未公开
													</span>
												)}
												<div className="md:scale-90 md:origin-right">
													{renderVoteButton(
														submission,
													)}
												</div>
											</div>
										</div>
									</div>
								</div>
							);
						}

						return (
							<div
								key={submission.id}
								id={`submission-${submission.id}`}
								data-submission-id={submission.id}
								className={`group flex flex-col overflow-hidden scroll-mt-24 transition-all duration-200 ease-hh hover:-translate-y-1 hover:shadow-hh-lg ${HH_CARD_WORK}`}
							>
								<Link
									href={`/events/${submission.eventId}/submissions/${submission.id}`}
									className="relative block aspect-[16/10] w-full overflow-hidden bg-hh-fill"
								>
									{previewImage ? (
										<img
											src={previewImage}
											alt={submission.name}
											loading="lazy"
											className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
										/>
									) : (
										<div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-hh-paper text-hh-muted">
											<div className="rounded-full bg-hh-surface p-2 shadow-sm">
												{mediaBadge === "video" ? (
													<Play className="h-5 w-5" />
												) : mediaBadge === "audio" ? (
													<Music2 className="h-5 w-5" />
												) : (
													<Image className="h-5 w-5" />
												)}
											</div>
											<div className="text-sm font-medium">
												{mediaBadge === "video"
													? "视频作品"
													: mediaBadge === "audio"
														? "音频作品"
														: "暂无封面"}
											</div>
											<div className="text-xs text-hh-muted/80">
												点开查看详情
											</div>
										</div>
									)}

									{mediaBadge && (
										<div className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-full bg-hh-selected/85 px-2 py-1 text-[11px] font-semibold text-hh-white">
											{mediaBadge === "video" ? (
												<Play className="h-3.5 w-3.5" />
											) : (
												<Music2 className="h-3.5 w-3.5" />
											)}
											<span>
												{mediaBadge === "video"
													? "视频"
													: "音频"}
											</span>
										</div>
									)}
								</Link>

								<div className="flex flex-1 flex-col space-y-4 p-5 md:p-4">
									<div className="flex items-start justify-between gap-3">
										<div className="flex-1 min-w-0 space-y-1">
											<div className="flex items-center gap-2 flex-wrap">
												<h3 className="line-clamp-1 font-brand text-[16px] font-bold tracking-[-0.01em] text-hh-ink">
													{submission.name}
												</h3>
												{isMine && (
													<Badge
														variant="secondary"
														className="text-[10px] h-5 px-1.5 font-normal"
													>
														我的作品
													</Badge>
												)}
												{isMine && isVotingOpen && (
													<Badge
														variant="outline"
														className="!h-5 !rounded-full !border-none !bg-hh-warn-bg !px-2 !py-0 text-[10px] !font-semibold !text-hh-warn-text"
													>
														不能投自己
													</Badge>
												)}
												{user &&
													votedIds.has(
														submission.id,
													) && (
														<Badge
															variant="outline"
															className={
																HH_TAG_HOT
															}
														>
															已投票
														</Badge>
													)}
											</div>
											<p className="text-xs text-hh-muted truncate flex items-center gap-1.5">
												<Avatar className="h-4 w-4">
													<AvatarImage
														src={
															submission
																.teamLeader
																?.avatar ??
															undefined
														}
													/>
													<AvatarFallback className="text-[8px]">
														{submission.teamLeader?.name?.[0]?.toUpperCase()}
													</AvatarFallback>
												</Avatar>
												<span>
													{submission.teamLeader
														?.name ?? "-"}
												</span>
											</p>
										</div>
										{showResults &&
											submission.rank &&
											submission.rank <= 3 && (
												<Badge
													variant="secondary"
													className="!h-7 shrink-0 items-center gap-1 !rounded-full !border-none !bg-hh-orange-soft px-2 !font-semibold !text-hh-orange-d"
												>
													<Trophy
														className={cn(
															"h-3.5 w-3.5",
															submission.rank ===
																1 &&
																"text-hh-orange-d",
														)}
													/>
													<span className="font-semibold">
														#{submission.rank}
													</span>
												</Badge>
											)}
									</div>
									<p className="text-sm text-hh-muted/80 line-clamp-2 leading-relaxed">
										{submission.tagline ||
											submission.description ||
											"暂未填写简介"}
									</p>
									<div className="flex items-center justify-between text-sm pt-2">
										<div className="flex items-center gap-1">
											{canShowVotes &&
											hasVoteCount(submission) ? (
												<span
													className={cn(
														"inline-flex items-center font-brand text-sm font-extrabold",
														submission.voteCount > 0
															? "text-hh-orange-d"
															: "text-hh-muted",
													)}
													title={
														showResults
															? "最终票数"
															: "实时热度"
													}
												>
													▲ {submission.voteCount}
												</span>
											) : (
												<span className="inline-flex items-center gap-1 text-xs text-hh-muted">
													票数未公开
												</span>
											)}
										</div>
										<div className="flex items-center gap-1 text-hh-muted">
											<UserRound className="h-4 w-4" />
											<span>
												{submission.teamSize} 人团队
											</span>
										</div>
									</div>

									<div className="flex items-center justify-between gap-2">
										<Button
											variant="link"
											asChild
											className={`${HH_BTN_GHOST_SM} !bg-transparent !shadow-none !px-2`}
										>
											<Link
												href={`/events/${submission.eventId}/submissions/${submission.id}`}
											>
												查看详情
											</Link>
										</Button>
										{renderVoteButton(submission)}
									</div>
								</div>
							</div>
						);
					})}
				</div>
			)}
		</div>
	);
}
