"use client";

import type { RegistrationStatus } from "@community/lib-shared/prisma-enums";
import {
	ArrowLeft,
	ArrowUpRight,
	Copy,
	Heart,
	Loader2,
	Play,
	Presentation,
	ShieldCheck,
	X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

import { ACTIVE_REGISTRATION_STATUSES } from "@/features/event-submissions/constants";
import {
	useEventSubmissions,
	useUnvoteSubmission,
	useVoteSubmission,
} from "@/features/event-submissions/hooks";
import type { EventSubmission } from "@/features/event-submissions/types";
import { toVotingErrorMessage } from "@/features/event-submissions/utils/voting-error-messages";
import type { HackathonVoting } from "@/features/hackathon/config";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import type { DemoSubmissionList } from "@/server/demo/types";
import { cn } from "@community/lib-shared/utils";
import { AudioPlayer } from "@community/ui/ui/audio-player";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Dialog, DialogClose, DialogContent } from "@community/ui/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";
import { ShareSubmissionDialog } from "./ShareSubmissionDialog";
import {
	type GallerySubmission,
	demoSubmissionListToGalleryResponse,
	hasVoteCount,
} from "./demo-view";
import {
	HH_BTN_GHOST,
	HH_BTN_GHOST_SM,
	HH_BTN_ICON_SM,
	HH_BTN_PRIMARY,
	HH_CARD_SOFT,
	HH_MODAL_CONTENT,
	HH_TAG,
	HH_TAG_HOT,
	HH_VOTE_BIG,
	HH_VOTE_ON_BIG,
} from "./hh-style";
import { getSubmissionAudio, getSubmissionMediaForDetail } from "./types";
import { useEventRegistrationStatus } from "./useEventRegistrationStatus";
import { createFallbackCaptionSrc } from "./utils";

interface SubmissionDetailProps {
	/** 票数字段可缺席的作品视图（votes-hidden 时响应整体不带 voteCount 等） */
	submission: GallerySubmission;
	showResults?: boolean;
	isVotingOpen?: boolean;
	votingConfig?: HackathonVoting | null;
	submissionUrl: string;
	eventTitle?: string | null;
	/** demo = DEMO_JSON 投影数据面（身份/报名来自演示层，写操作只读） */
	dataSource?: "demo" | "live";
	/** demo 数据面：报名状态来自 demo 投影 */
	demoRegistration?: "APPROVED" | "PENDING" | "WAITLISTED" | null;
}

const statusLabels: Record<string, string> = {
	SUBMITTED: "已提交",
	UNDER_REVIEW: "审核中",
	APPROVED: "已通过",
	AWARDED: "已获奖",
};

async function copyText(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast.success("链接已复制");
		return;
	} catch (error) {
		console.error("Failed to copy text:", error);
	}

	const textArea = document.createElement("textarea");
	textArea.value = text;
	document.body.appendChild(textArea);
	textArea.focus();
	textArea.select();
	try {
		document.execCommand("copy");
		toast.success("链接已复制");
	} catch (fallbackError) {
		console.error("Fallback copy failed:", fallbackError);
		toast.error("复制失败，请手动复制链接");
	} finally {
		document.body.removeChild(textArea);
	}
}

export function SubmissionDetail({
	submission,
	showResults = false,
	isVotingOpen = true,
	votingConfig,
	submissionUrl,
	eventTitle,
	dataSource = "live",
	demoRegistration = null,
}: SubmissionDetailProps) {
	const { user: sessionUser } = useSession();
	const isDemoSource = dataSource === "demo";
	// demo 身份与画廊共用同一 query key（React Query 去重）
	const { data: demoUser } = useQuery({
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
	const user = isDemoSource ? (demoUser ?? null) : sessionUser;
	const locale = useLocale();
	const userId = user?.id;
	const router = useRouter();
	const pathname = usePathname();
	const voteMutation = useVoteSubmission(submission.eventId);
	const unvoteMutation = useUnvoteSubmission(submission.eventId);
	// demo 走投影端点；live 走真实列表接口（两者只消费 userVotes/remainingVotes）
	const { data: liveList } = useEventSubmissions(submission.eventId, {
		includeVotes: true,
		enabled: !isDemoSource && Boolean(user),
	});
	const { data: demoList } = useQuery({
		queryKey: ["demo-event-submissions", submission.eventId],
		enabled: isDemoSource,
		queryFn: async () => {
			const response = await fetch(
				`/api/demo/events/${submission.eventId}/submissions?sort=voteCount&order=desc`,
				{ credentials: "include" },
			);
			if (!response.ok) return null;
			const payload = await response.json();
			return demoSubmissionListToGalleryResponse(
				payload.data as DemoSubmissionList,
			);
		},
		staleTime: 1000,
	});
	const data = isDemoSource ? demoList : liveList;
	// demo：报名状态来自投影；live：走真实报名状态接口
	const { data: liveRegistration, isLoading: isLiveRegistrationLoading } =
		useEventRegistrationStatus(
			submission.eventId,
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
	const votingScope = votingConfig?.publicVotingScope ?? "PARTICIPANTS";
	const requiresParticipantRegistration = votingScope === "PARTICIPANTS";
	const requiresAccountOnly = votingScope === "REGISTERED";
	const allowPublicVoting = votingConfig?.allowPublicVoting ?? true;
	const isVotingCurrentlyOpen = Boolean(isVotingOpen);
	const registerHref = `/events/${submission.eventId}/register`;
	const qrStorageKey = useMemo(
		() => `submission-qr-collapsed:${submission.eventId}:${submission.id}`,
		[submission.eventId, submission.id],
	);
	const [isQrCollapsed, setIsQrCollapsed] = useState(false);
	const [isQrZoomOpen, setIsQrZoomOpen] = useState(false);
	const voteUrl = useMemo(
		() => (isVotingCurrentlyOpen ? `${submissionUrl}/vote` : submissionUrl),
		[isVotingCurrentlyOpen, submissionUrl],
	);

	useEffect(() => {
		try {
			const raw = window.localStorage.getItem(qrStorageKey);
			if (raw === null) return;
			setIsQrCollapsed(raw === "1");
		} catch {
			// Ignore storage failures
		}
	}, [qrStorageKey]);

	useEffect(() => {
		try {
			window.localStorage.setItem(
				qrStorageKey,
				isQrCollapsed ? "1" : "0",
			);
		} catch {
			// Ignore storage failures
		}
	}, [isQrCollapsed, qrStorageKey]);

	const userVotes = new Set(data?.userVotes ?? []);
	const hasVoted = userVotes.has(submission.id);
	const remainingVotes = data?.remainingVotes ?? null;
	const isLeader = Boolean(userId) && submission.teamLeader?.id === userId;
	const isOwnTeam =
		Boolean(userId) &&
		(submission.teamLeader?.id === userId ||
			submission.teamMembers?.some((m) => m.id === userId));
	const customFieldAnswers = (submission.customFieldAnswers ?? [])
		.filter((field) => field.enabled !== false)
		.slice()
		.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

	const votingHint = (() => {
		if (!isVotingCurrentlyOpen) {
			return "投票未开放或已结束";
		}
		if (!allowPublicVoting) {
			return "本场活动未开启观众投票";
		}
		if (!user) {
			return requiresParticipantRegistration
				? "登录并报名活动后即可投票"
				: requiresAccountOnly
					? "登录后即可投票"
					: "登录后即可为作品投票";
		}
		if (requiresParticipantRegistration) {
			if (isRegistrationLoading) {
				return "正在确认您的报名状态…";
			}
			if (!hasActiveRegistration) {
				return "报名活动并通过后即可获得投票资格";
			}
		}
		if (isOwnTeam) {
			return "无法给自己的作品投票";
		}
		if (hasVoted) {
			return "已投票，可随时取消";
		}
		if (remainingVotes !== null) {
			return `你还有 ${remainingVotes} 票`;
		}
		if (votingConfig?.publicVotingMode === "PER_PROJECT_LIKE") {
			return "逐项点赞（每个作品最多 1 次）";
		}
		return null;
	})();

	const handleRequireAuth = () => {
		const redirectTo = encodeURIComponent(
			pathname || `/events/${submission.eventId}`,
		);
		router.push(`/auth/login?redirectTo=${redirectTo}`);
	};

	const handleVote = async () => {
		if (isDemoSource) {
			// demo 数据面只读：投票写操作不落库
			toast.info("演示模式为只读", {
				description: "投票需在真实活动中进行",
			});
			return;
		}
		if (!user) {
			handleRequireAuth();
			return;
		}
		if (!isVotingCurrentlyOpen) {
			toast.info("当前未开放投票");
			return;
		}
		if (!allowPublicVoting) {
			toast.info("本场活动未开启观众投票");
			return;
		}
		if (isOwnTeam) {
			toast.info("无法给自己的作品投票");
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
		const noVotesLeft =
			remainingVotes !== null && remainingVotes <= 0 && !hasVoted;
		if (noVotesLeft) {
			const quota =
				votingConfig?.publicVotingMode === "FIXED_QUOTA"
					? (votingConfig.publicVoteQuota ?? null)
					: null;
			toast.info("可用票数已用完", {
				description:
					quota === null
						? "可先取消已投作品后再投"
						: `每人最多 ${quota} 票，可先取消已投作品后再投`,
			});
			return;
		}
		try {
			const result = await voteMutation.mutateAsync(submission.id);
			toast.success("投票成功", {
				description:
					result.remainingVotes === null
						? "已为该作品投票，可继续支持其他作品"
						: `还剩 ${result.remainingVotes} 票`,
			});
		} catch (error) {
			const voteQuota =
				votingConfig?.publicVotingMode === "FIXED_QUOTA"
					? (votingConfig.publicVoteQuota ?? null)
					: null;
			toast.error(toVotingErrorMessage(error, { voteQuota }));
		}
	};

	const handleUnvote = async () => {
		if (isDemoSource) {
			// demo 数据面只读
			toast.info("演示模式为只读");
			return;
		}
		if (!isVotingCurrentlyOpen) {
			toast.info("投票未开放");
			return;
		}
		try {
			const result = await unvoteMutation.mutateAsync(submission.id);
			toast.success("已取消投票", {
				description:
					result.remainingVotes === null
						? "已取消对该作品的投票"
						: `还剩 ${result.remainingVotes} 票`,
			});
		} catch (error) {
			const voteQuota =
				votingConfig?.publicVotingMode === "FIXED_QUOTA"
					? (votingConfig.publicVoteQuota ?? null)
					: null;
			toast.error(toVotingErrorMessage(error, { voteQuota }));
		}
	};

	const handleCopyLink = async () => {
		await copyText(voteUrl);
	};

	// GallerySubmission 与 EventSubmission 在媒体/附件字段上同构（票数字段可选）
	const mediaSource = submission as EventSubmission;
	const primaryMedia = useMemo(
		() => getSubmissionMediaForDetail(mediaSource),
		[mediaSource],
	);
	const primaryAudio = useMemo(
		() => getSubmissionAudio(mediaSource),
		[mediaSource],
	);
	const otherAttachments = submission.attachments.filter(
		(a) => a.fileUrl !== primaryMedia?.url,
	);

	const captionLang = locale === "en" ? "en" : "zh";
	const captionLabel = locale === "en" ? "Captions" : "字幕";
	const fallbackCaptionSrc = createFallbackCaptionSrc(
		submission.tagline ?? submission.name,
		locale === "en" ? "Video content" : "视频内容",
	);

	return (
		<div className="relative min-h-[600px] w-full overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface text-hh-ink shadow-hh">
			<div className="relative z-10 flex h-full flex-col">
				{/* Header */}
				<div className="flex flex-wrap items-center justify-between gap-3 border-b border-hh-line p-4 md:p-6">
					<div className="flex flex-wrap items-center gap-2">
						<Button
							variant="ghost"
							asChild
							className={HH_BTN_GHOST}
						>
							<Link
								href={`/events/${submission.eventId}/submissions`}
							>
								<ArrowLeft className="h-4 w-4 mr-2" /> 返回列表
							</Link>
						</Button>
						{/* qa 合同标识：投稿详情上的真实项目/活动返回链接 */}
						{submission.projectId ? (
							<Button
								variant="ghost"
								asChild
								className={HH_BTN_GHOST_SM}
							>
								<Link
									href={`/projects/${submission.projectId}`}
									data-testid="community-origin-project"
								>
									来源项目
								</Link>
							</Button>
						) : null}
						<Button
							variant="ghost"
							asChild
							className={HH_BTN_GHOST_SM}
						>
							<Link
								href={`/events/${submission.eventId}`}
								data-testid="community-origin-event"
							>
								来源活动
							</Link>
						</Button>
					</div>
					<div className="flex items-center gap-2">
						{isLeader && (
							<Button
								asChild
								variant="outline"
								className={HH_BTN_GHOST_SM}
							>
								<Link
									href={`/events/${submission.eventId}/submissions/${submission.id}/edit`}
								>
									管理作品
								</Link>
							</Button>
						)}
						<Button
							variant="default"
							className={`${HH_BTN_PRIMARY} hidden md:inline-flex`}
							onClick={() =>
								router.push(
									`/events/${submission.eventId}/submissions/slides?start=${submission.id}`,
								)
							}
						>
							<Presentation className="h-4 w-4 mr-2" />
							全屏投屏模式
						</Button>
					</div>
				</div>

				<div className="flex-1 grid lg:grid-cols-12 min-h-[600px]">
					{/* Left Column: Info & Details (Scrollable) */}
					<div className="lg:col-span-4 space-y-8 overflow-y-auto border-r border-hh-line bg-hh-bg p-6 md:p-8 lg:max-h-[calc(100vh-140px)] lg:p-10">
						<div className="space-y-6">
							<div className="space-y-4">
								<div className="flex flex-wrap items-center gap-2">
									<Badge
										variant="secondary"
										className={HH_TAG}
									>
										{statusLabels[submission.status] ??
											submission.status}
									</Badge>
									{showResults && hasVoteCount(submission) ? (
										<Badge className={HH_TAG_HOT}>
											▲ {submission.voteCount} 票
										</Badge>
									) : showResults ? (
										// 响应未下发票数（响应级权限）→ 按「字段不存在」呈现
										<Badge className={HH_TAG}>
											票数未公开
										</Badge>
									) : null}
									{submission.communityUseAuthorization && (
										<Badge
											className={`${HH_TAG} gap-1 pl-1`}
										>
											<ShieldCheck className="h-3 w-3 text-hh-orange-d" />
											已授权
										</Badge>
									)}
								</div>

								<h1 className="font-brand text-[26px] font-extrabold leading-[1.25] tracking-[-0.01em] text-hh-ink md:text-[30px]">
									{submission.name}
								</h1>

								{submission.tagline && (
									<p className="text-[15px] leading-[1.7] text-hh-muted">
										{submission.tagline}
									</p>
								)}
							</div>

							{/* Voting Card */}
							<div
								className={`${HH_CARD_SOFT} space-y-4 p-5 shadow-none`}
							>
								<div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between sm:gap-2">
									<h3 className="flex items-center gap-2 text-[15px] font-bold text-hh-ink">
										<Heart
											className={cn(
												"h-5 w-5",
												hasVoted
													? "fill-hh-orange-d text-hh-orange-d"
													: "text-hh-muted",
											)}
										/>
										给作品投票
									</h3>
									{votingHint && (
										<span className="text-xs leading-snug text-hh-muted sm:max-w-[60%] sm:text-right">
											{votingHint}
										</span>
									)}
								</div>

								<div className="grid grid-cols-2 gap-3">
									{!user ? (
										<Button
											variant="ghost"
											className={`w-full col-span-2 ${HH_VOTE_BIG}`}
											onClick={handleRequireAuth}
										>
											登录后投票
										</Button>
									) : isVotingCurrentlyOpen &&
										allowPublicVoting &&
										!isOwnTeam ? (
										hasVoted ? (
											<Button
												variant="ghost"
												className={`w-full col-span-2 ${HH_VOTE_ON_BIG}`}
												onClick={handleUnvote}
											>
												已投票 (点击取消)
											</Button>
										) : (
											<Button
												variant="ghost"
												className={`w-full col-span-2 ${HH_VOTE_BIG}`}
												onClick={handleVote}
												disabled={
													voteMutation.isPending ||
													(remainingVotes !== null &&
														remainingVotes <= 0)
												}
											>
												{voteMutation.isPending && (
													<Loader2 className="mr-2 h-4 w-4 animate-spin" />
												)}
												投一票
											</Button>
										)
									) : (
										<Button
											disabled
											variant="ghost"
											// FORM-SOLO-R1：八连 ! 手写副本收口 HH_VOTE_BIG 大投票档
											// （唯一残差文字色 muted 用一处 ! 覆写；disabled 无
											// hover，HH_VOTE_BIG 的 hover 类无副作用）
											className={cn(
												"w-full col-span-2",
												HH_VOTE_BIG,
												"!text-hh-muted",
											)}
										>
											暂无法投票
										</Button>
									)}
								</div>

								<div className="flex items-center justify-between gap-2 border-t border-hh-line pt-3">
									<p className="text-xs text-hh-muted">
										{isVotingCurrentlyOpen
											? "适合现场大屏展示，扫码即可直接投票"
											: "扫码查看作品详情"}
									</p>
									<div className="flex gap-1">
										<Button
											variant="ghost"
											size="icon"
											className={HH_BTN_ICON_SM}
											onClick={handleCopyLink}
										>
											<Copy className="h-4 w-4" />
										</Button>
										<ShareSubmissionDialog
											shareUrl={voteUrl}
											submissionName={
												submission.name ?? "submission"
											}
											iconOnly
											triggerVariant="ghost"
											triggerSize="icon"
											triggerClassName={HH_BTN_ICON_SM}
										/>
									</div>
								</div>

								<button
									type="button"
									className="flex w-full cursor-zoom-in justify-center rounded-[16px] bg-white p-3 shadow-hh"
									onClick={() => setIsQrZoomOpen(true)}
									aria-label="放大二维码"
								>
									<QRCode
										value={voteUrl}
										size={160}
										className="h-auto w-full max-w-[180px]"
									/>
								</button>

								{/* DEF-EVENTS-017（B3）：单作品投票页原为准孤儿
									（站内 0 入站，仅二维码外链形态传播，04 图
									BTN-EVENTS-035 BROKEN）——投票开放时在详情页
									QR 区补站内入口；投票关闭时 voteUrl 退化为详情
									页 URL，此时不渲染入口避免误导 */}
								{isVotingCurrentlyOpen ? (
									<Link
										href={voteUrl}
										className="flex items-center justify-center gap-1 text-xs font-semibold text-hh-orange-d transition-colors hover:text-hh-ink"
									>
										<ArrowUpRight className="h-3.5 w-3.5" />
										打开投票页
									</Link>
								) : null}

								<Dialog
									open={isQrZoomOpen}
									onOpenChange={setIsQrZoomOpen}
								>
									<DialogContent
										showCloseButton={false}
										// MODAL-FIT-R1-C2：二维码放大灯箱宽 calc(min(92vw,70vh)+40px) 在 390 视口为 ~399px 超出屏幕，
										// 移动端补 max-w-[calc(100%-2rem)] 兜底（保留基类宽语义，桌面 sm:max-w-none 不变）
										className={`max-h-[calc(100vh-2rem)] w-[calc(min(92vw,70vh)+40px)] max-w-[calc(100%-2rem)] text-hh-ink sm:max-w-none ${HH_MODAL_CONTENT}`}
									>
										<div className="flex items-start justify-between gap-3">
											<h2 className="min-w-0 font-brand text-[24px] font-extrabold leading-[1.3] tracking-[-0.01em] text-hh-ink lg:text-[28px]">
												<span className="block truncate">
													{submission.name ??
														"作品二维码"}
												</span>
											</h2>
											<DialogClose asChild>
												<button
													type="button"
													className="shrink-0 rounded-full bg-hh-fill p-2 text-hh-muted ring-1 ring-hh-line transition-colors hover:bg-hh-orange-soft hover:text-hh-orange-d focus-visible:outline-hidden focus-visible:ring-2 focus-visible:ring-hh-primary/40"
													aria-label="关闭"
												>
													<X className="h-4 w-4" />
												</button>
											</DialogClose>
										</div>

										<button
											type="button"
											className="mt-4 aspect-square w-full cursor-copy rounded-[24px] bg-white p-4 shadow-hh ring-1 ring-hh-line"
											onClick={() =>
												void copyText(voteUrl)
											}
											aria-label="点击复制链接"
										>
											<QRCode
												value={voteUrl || " "}
												size={1024}
												style={{
													height: "100%",
													width: "100%",
												}}
												className="h-full w-full"
											/>
										</button>
									</DialogContent>
								</Dialog>
							</div>

							{/* Description */}
							<div className="space-y-3 border-t border-hh-line pt-4">
								<h3 className="text-[16px] font-bold text-hh-ink">
									关于作品
								</h3>
								<div
									className="prose prose-p:text-hh-muted prose-a:text-hh-orange-d max-w-none text-sm leading-relaxed"
									dangerouslySetInnerHTML={{
										__html:
											submission.description ||
											"暂无详细介绍",
									}}
								/>
							</div>

							{/* Team */}
							{(submission.teamLeader ||
								(submission.teamMembers &&
									submission.teamMembers.length > 0)) && (
								<div className="space-y-3 border-t border-hh-line pt-4">
									<h3 className="text-[16px] font-bold text-hh-ink">
										团队成员
									</h3>
									<div className="flex flex-wrap gap-4">
										{submission.teamLeader && (
											<div className="flex items-center gap-2">
												<Avatar className="h-8 w-8 border border-hh-line">
													<AvatarImage
														src={
															submission
																.teamLeader
																.avatar ??
															undefined
														}
													/>
													<AvatarFallback>
														{submission.teamLeader.name?.slice(
															0,
															2,
														)}
													</AvatarFallback>
												</Avatar>
												<div className="text-sm">
													<p className="text-hh-ink">
														{
															submission
																.teamLeader.name
														}
													</p>
													<p className="text-xs text-hh-muted">
														队长
													</p>
												</div>
											</div>
										)}
										{submission.teamMembers?.map(
											(member) => (
												<div
													key={member.id}
													className="flex items-center gap-2"
												>
													<Avatar className="h-8 w-8 border border-hh-line">
														<AvatarImage
															src={
																member.avatar ??
																undefined
															}
														/>
														<AvatarFallback>
															{member.name?.slice(
																0,
																2,
															)}
														</AvatarFallback>
													</Avatar>
													<div className="text-sm">
														<p className="text-hh-ink">
															{member.name}
														</p>
														<p className="text-xs text-hh-muted">
															成员
														</p>
													</div>
												</div>
											),
										)}
									</div>
								</div>
							)}

							{/* Custom Fields */}
							{customFieldAnswers.length > 0 && (
								<div className="space-y-4 border-t border-hh-line pt-4">
									<h3 className="text-[16px] font-bold text-hh-ink">
										补充信息
									</h3>
									<div className="grid gap-3">
										{customFieldAnswers.map((answer) => (
											<div
												key={answer.key}
												className="space-y-1 rounded-[12px] bg-hh-fill p-3"
											>
												<p className="text-xs text-hh-muted">
													{answer.label}
												</p>
												<p className="text-sm text-hh-ink break-words">
													{String(
														answer.value ??
															"未填写",
													)}
												</p>
											</div>
										))}
									</div>
								</div>
							)}
						</div>
					</div>

					{/* Right Column: Media Display */}
					<div className="flex h-full flex-col bg-hh-bg lg:col-span-8">
						<div className="flex-1 p-6 flex flex-col gap-6 overflow-y-auto">
							{/* Primary Media */}
							<div className="group relative aspect-video w-full overflow-hidden rounded-[20px] border border-hh-line bg-hh-paper shadow-hh">
								{primaryMedia?.type === "video" ? (
									<video
										controls
										preload="metadata"
										className="w-full h-full object-contain"
									>
										<source src={primaryMedia.url} />
										<track
											default
											kind="captions"
											srcLang={captionLang}
											label={captionLabel}
											src={fallbackCaptionSrc}
										/>
									</video>
								) : primaryMedia?.type === "image" ? (
									<img
										src={primaryMedia.url}
										alt={
											primaryMedia.name || submission.name
										}
										className="w-full h-full object-contain"
									/>
								) : primaryAudio ? (
									<div className="w-full h-full flex flex-col items-center justify-center gap-4 p-8">
										<div className="w-full max-w-lg rounded-[16px] border border-hh-line bg-hh-surface p-4 shadow-hh">
											<AudioPlayer
												src={primaryAudio.fileUrl}
												mimeType={primaryAudio.mimeType}
												locale={locale}
												title={
													submission.tagline ??
													submission.name
												}
												className="w-full"
											/>
										</div>
									</div>
								) : (
									<div className="flex h-full w-full flex-col items-center justify-center gap-4 text-hh-muted">
										<div className="rounded-full bg-hh-fill p-4">
											<Play className="h-10 w-10 opacity-50" />
										</div>
										<p>暂无主媒体内容</p>
									</div>
								)}

								{primaryAudio &&
								primaryMedia?.type === "image" ? (
									<div className="absolute inset-x-0 bottom-0 p-4">
										<div className="rounded-[16px] border border-hh-line bg-hh-surface/90 p-3 shadow-hh">
											<AudioPlayer
												src={primaryAudio.fileUrl}
												mimeType={primaryAudio.mimeType}
												locale={locale}
												title={
													submission.tagline ??
													submission.name
												}
												className="w-full"
											/>
										</div>
									</div>
								) : null}

								{submission.demoUrl && (
									<div className="absolute top-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity duration-300">
										<Button
											variant="secondary"
											className={HH_BTN_GHOST_SM}
											asChild
										>
											<Link
												href={submission.demoUrl}
												target="_blank"
											>
												<ArrowUpRight className="mr-2 h-3 w-3" />
												访问演示链接
											</Link>
										</Button>
									</div>
								)}
							</div>

							{/* Other Attachments Grid */}
							{otherAttachments.length > 0 && (
								<div className="grid grid-cols-2 md:grid-cols-3 gap-4">
									{otherAttachments.map((att) => (
										<div
											key={att.id}
											className="group relative aspect-video overflow-hidden rounded-[16px] border border-hh-line bg-hh-paper transition-all hover:ring-2 hover:ring-hh-primary/40"
										>
											{att.fileType === "image" ? (
												<img
													src={att.fileUrl}
													alt={att.fileName}
													className="w-full h-full object-cover"
												/>
											) : att.fileType === "video" ? (
												<div className="flex h-full w-full items-center justify-center bg-hh-fill transition-colors group-hover:bg-hh-orange-soft">
													<Play className="h-8 w-8 text-hh-muted" />
												</div>
											) : (
												<div className="flex h-full w-full items-center justify-center bg-hh-fill p-2 text-center text-xs text-hh-muted">
													{att.fileName}
												</div>
											)}
											<a
												href={att.fileUrl}
												target="_blank"
												rel="noreferrer"
												className="absolute inset-0 z-10"
												aria-label="查看附件"
											>
												<span className="sr-only">
													查看附件
												</span>
											</a>
										</div>
									))}
								</div>
							)}
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
