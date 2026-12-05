"use client";

import type { RegistrationStatus } from "@community/lib-shared/prisma-enums";
import {
	ArrowLeft,
	ArrowUpRight,
	Copy,
	ExternalLink,
	FolderOpen,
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
import { getSafeExternalUrl } from "@/features/event-submissions/utils/safe-external-url";
import { toVotingErrorMessage } from "@/features/event-submissions/utils/voting-error-messages";
import type { HackathonVoting } from "@/features/hackathon/config";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import type { DemoSubmissionList } from "@/server/demo/types";
import { cn } from "@community/lib-shared/utils";
import { AudioPlayer } from "@community/ui/ui/audio-player";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Dialog, DialogClose, DialogContent } from "@community/ui/ui/dialog";
import { useQuery } from "@tanstack/react-query";
import { useLocale } from "next-intl";

import { ShareSubmissionDialog } from "./ShareSubmissionDialog";
import styles from "./SubmissionDetail.module.css";
import { WorkLinkButton } from "./WorkLinkButton";
import {
	type GallerySubmission,
	demoSubmissionListToGalleryResponse,
	hasVoteCount,
} from "./demo-view";
import { HH_MODAL_CONTENT } from "./hh-style";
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

/** 详情页媒体链的回退项（§12：视频 > 图片 > 封面 > 快照，首项由
 * getSubmissionMediaForDetail 给出，这里只负责「下一项」） */
export interface DetailMediaItem {
	type: "video" | "image";
	url: string;
	name?: string;
	origin?: "attachment" | "cover" | "snapshot";
}

interface DetailMediaChainSource {
	attachments: EventSubmission["attachments"];
	coverImage?: string | null;
	pageSnapshot?: EventSubmission["pageSnapshot"];
	name?: string | null;
}

/**
 * 详情页媒体链回退序列（add-event-submission-showcase §12 / 任务 3.3）：
 * 按「第一个视频 → 第一张图片 → 封面图 → 网页快照」构建完整链（按 url 去重，
 * 与 getSubmissionMediaForDetail 同序），返回首项之后的各项，供主媒体
 * 加载失败时逐项回退。首项本身由 getSubmissionMediaForDetail 提供，
 * __tests__ 逐例比对两者头部一致。
 */
export function getDetailMediaFallbacks(
	submission: DetailMediaChainSource,
): DetailMediaItem[] {
	const items: DetailMediaItem[] = [];
	const pushItem = (item: DetailMediaItem) => {
		if (item.url && !items.some((existing) => existing.url === item.url)) {
			items.push(item);
		}
	};

	const attachments = submission.attachments ?? [];

	const video = attachments.find((a) => a.fileType === "video");
	if (video) {
		pushItem({ type: "video", url: video.fileUrl, name: video.fileName });
	}

	const image = attachments.find((a) => a.fileType === "image");
	if (image) {
		pushItem({
			type: "image",
			url: image.fileUrl,
			name: image.fileName,
			origin: "attachment",
		});
	}

	if (submission.coverImage) {
		pushItem({
			type: "image",
			url: submission.coverImage,
			name: submission.name ?? undefined,
			origin: "cover",
		});
	}

	if (submission.pageSnapshot?.url) {
		pushItem({
			type: "image",
			url: submission.pageSnapshot.url,
			name: submission.name ?? undefined,
			origin: "snapshot",
		});
	}

	// 首项 = getSubmissionMediaForDetail 的结果，这里只回传其后的回退项
	return items.slice(1);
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
	const [isQrZoomOpen, setIsQrZoomOpen] = useState(false);
	const voteUrl = useMemo(
		() => (isVotingCurrentlyOpen ? `${submissionUrl}/vote` : submissionUrl),
		[isVotingCurrentlyOpen, submissionUrl],
	);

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
	// 详情媒体链首项（视频 > 图片 > 封面 > 快照）沿用单元 1 的既定实现
	const primaryMedia = useMemo(
		() => getSubmissionMediaForDetail(mediaSource),
		[mediaSource],
	);
	const mediaFallbacks = useMemo(
		() => getDetailMediaFallbacks(mediaSource),
		[mediaSource],
	);
	// 主媒体加载失败 → 回退到链的下一项；作品切换时重置
	const [fallbackIndex, setFallbackIndex] = useState(0);
	useEffect(() => {
		setFallbackIndex(0);
	}, [mediaFallbacks]);
	const activeMedia =
		fallbackIndex === 0
			? primaryMedia
			: fallbackIndex - 1 < mediaFallbacks.length
				? mediaFallbacks[fallbackIndex - 1]
				: null;
	const handleMediaError = () => {
		setFallbackIndex((index) => index + 1);
	};
	const primaryAudio = useMemo(
		() => getSubmissionAudio(mediaSource),
		[mediaSource],
	);
	const otherAttachments = submission.attachments.filter(
		(a) => a.fileUrl !== primaryMedia?.url,
	);
	// 链接入口（§5）：只放行 http/https，其余不渲染入口
	const safeWorkUrl = getSafeExternalUrl(submission.demoUrl);
	const hasAudioOnlyStage = !activeMedia && Boolean(primaryAudio);
	// 图片类媒体整块可点（视频不绑定点击，避免误触跳走）；空卡有链接时也可点
	const isMediaClickable =
		activeMedia?.type === "image" ||
		(!activeMedia && !primaryAudio && Boolean(safeWorkUrl));

	const captionLang = locale === "en" ? "en" : "zh";
	const captionLabel = locale === "en" ? "Captions" : "字幕";
	const fallbackCaptionSrc = createFallbackCaptionSrc(
		submission.tagline ?? submission.name,
		locale === "en" ? "Video content" : "视频内容",
	);
	const editHref = `/events/${submission.eventId}/submissions/${submission.id}/edit`;

	return (
		<div data-detail-root="" className={styles.detailRoot}>
			{/* 头部工具栏（prototype .dt-bar）：左返回列表，右管理作品 + 投屏模式 */}
			<header className={styles.bar}>
				<div className={styles.barLeft}>
					<Link
						href={`/events/${submission.eventId}/submissions`}
						className={styles.back}
					>
						<ArrowLeft aria-hidden className={styles.glyph} />
						返回列表
					</Link>
					{/* qa 合同标识：投稿详情上的真实项目/活动返回链接（基线
					 * 88955a4 恢复，href 规则与 testid 原样保留）。手机窄屏三个
					 * 文字入口放不下 → 来源项目收成纯图标（aria-label 兜底），
					 * 大屏起恢复文字；来源活动文字常显 */}
					{submission.projectId ? (
						<Link
							href={`/projects/${submission.projectId}`}
							data-testid="community-origin-project"
							aria-label="来源项目"
							className={styles.originLink}
						>
							<FolderOpen aria-hidden className={styles.glyph} />
							<span className={styles.originLinkText}>
								来源项目
							</span>
						</Link>
					) : null}
					<Link
						href={`/events/${submission.eventId}`}
						data-testid="community-origin-event"
						className={styles.originLink}
					>
						来源活动
					</Link>
				</div>
				<div className={styles.barRight}>
					{isLeader && (
						<Link
							href={editHref}
							className={cn(styles.barBtn, styles.barBtnGhost)}
						>
							管理作品
						</Link>
					)}
					{/* 投屏模式全尺寸放开（原 hidden md:inline-flex）；手机纯图标 +
						aria-label，桌面显示文字；链接带当前作品 id（沿用 start 参数） */}
					<Link
						href={`/events/${submission.eventId}/submissions/slides?start=${submission.id}`}
						aria-label="投屏模式"
						className={cn(styles.barBtn, styles.barBtnPrimary)}
					>
						<Presentation aria-hidden className={styles.glyph} />
						<span className={styles.barBtnText}>投屏模式</span>
					</Link>
				</div>
			</header>

			<div className={styles.body}>
				{/* 左栏 · 主媒体（大屏 grid area media，手机排最前） */}
				<div className={styles.mediaArea} data-detail-media="">
					<figure
						className={cn(
							styles.media,
							isMediaClickable && styles.mediaClickable,
						)}
					>
						{activeMedia?.type === "video" ? (
							<video
								controls
								preload="metadata"
								src={activeMedia.url}
								onError={handleMediaError}
								className={styles.fit}
							>
								{/* 不带 default：字幕在播放器菜单手动打开，
								 * 避免播放时默认叠加一句话介绍（审查 B5） */}
								<track
									kind="captions"
									srcLang={captionLang}
									label={captionLabel}
									src={fallbackCaptionSrc}
								/>
							</video>
						) : activeMedia?.type === "image" ? (
							<img
								src={activeMedia.url}
								alt={activeMedia.name || submission.name}
								onError={handleMediaError}
								className={styles.fit}
							/>
						) : primaryAudio ? (
							<div className={styles.audioCenter}>
								<div className={styles.audioCard}>
									<AudioPlayer
										src={primaryAudio.fileUrl}
										mimeType={primaryAudio.mimeType}
										locale={locale}
										title={
											submission.tagline ??
											submission.name
										}
										className={styles.audioPlayer}
									/>
								</div>
							</div>
						) : (
							<div className={styles.emptyFace}>
								<span className={styles.emptyIcon}>
									<ExternalLink
										aria-hidden
										className={styles.glyph}
									/>
								</span>
								<p>
									{safeWorkUrl
										? "暂无截图或封面"
										: "暂无主媒体内容"}
								</p>
								{safeWorkUrl && (
									<WorkLinkButton
										href={safeWorkUrl}
										stretched
										className={styles.emLink}
									>
										打开作品页面
										<ArrowUpRight
											aria-hidden
											className={styles.glyph}
										/>
									</WorkLinkButton>
								)}
							</div>
						)}

						{/* 画面 + 音频：播放器叠在媒体区底部 */}
						{primaryAudio && activeMedia?.type === "image" ? (
							<div className={styles.mediaAudio}>
								<div className={styles.audioCard}>
									<AudioPlayer
										src={primaryAudio.fileUrl}
										mimeType={primaryAudio.mimeType}
										locale={locale}
										title={
											submission.tagline ??
											submission.name
										}
										className={styles.audioPlayer}
									/>
								</div>
							</div>
						) : null}

						{/* 右上角常驻入口（§5）：图片类媒体时点画面本身也可打开，视频不绑定 */}
						{safeWorkUrl && (activeMedia || primaryAudio) ? (
							<WorkLinkButton
								href={safeWorkUrl}
								stretched={activeMedia?.type === "image"}
								className={styles.workLinkPill}
							>
								打开作品页面
								<ArrowUpRight
									aria-hidden
									className={styles.glyph}
								/>
							</WorkLinkButton>
						) : null}
					</figure>
				</div>

				{/* 右栏 · 作品信息（大屏内部滚动，页面不滚） */}
				<div className={styles.info} data-detail-info="">
					<div className={styles.chips}>
						<span className={styles.chip}>
							{statusLabels[submission.status] ??
								submission.status}
						</span>
						{showResults && hasVoteCount(submission) ? (
							<span className={cn(styles.chip, styles.chipVotes)}>
								▲ {submission.voteCount} 票
							</span>
						) : showResults ? (
							// 响应未下发票数（响应级权限）→ 按「字段不存在」呈现
							<span className={styles.chip}>票数未公开</span>
						) : null}
						{submission.communityUseAuthorization && (
							<span className={cn(styles.chip, styles.chipAuth)}>
								<ShieldCheck
									aria-hidden
									className={styles.glyph}
								/>
								已授权
							</span>
						)}
					</div>

					<h1 className={styles.title}>{submission.name}</h1>

					{submission.tagline && (
						<p className={styles.tagline}>{submission.tagline}</p>
					)}

					{/* 投票卡片（prototype .dt-vote）：投票/取消、二维码、复制、分享全保留 */}
					<div className={styles.vote}>
						<div className={styles.voteHead}>
							<h2 className={styles.voteTitle}>
								<Heart
									aria-hidden
									className={cn(
										styles.voteHeart,
										hasVoted && styles.voteHeartOn,
									)}
								/>
								给作品投票
							</h2>
							{votingHint && (
								<p className={styles.voteHint}>{votingHint}</p>
							)}
						</div>

						{!user ? (
							<button
								type="button"
								className={cn(
									styles.voteBtn,
									styles.voteBtnGhost,
								)}
								onClick={handleRequireAuth}
							>
								登录后投票
							</button>
						) : isVotingCurrentlyOpen &&
							allowPublicVoting &&
							!isOwnTeam ? (
							hasVoted ? (
								<button
									type="button"
									className={cn(
										styles.voteBtn,
										styles.voteBtnGhost,
									)}
									onClick={handleUnvote}
								>
									已投票 (点击取消)
								</button>
							) : (
								<button
									type="button"
									className={styles.voteBtn}
									onClick={handleVote}
									disabled={
										voteMutation.isPending ||
										(remainingVotes !== null &&
											remainingVotes <= 0)
									}
								>
									{voteMutation.isPending && (
										<Loader2
											aria-hidden
											className={cn(
												styles.glyph,
												styles.voteSpinner,
											)}
										/>
									)}
									投一票
								</button>
							)
						) : (
							<button
								type="button"
								disabled
								className={cn(
									styles.voteBtn,
									styles.voteBtnGhost,
									styles.voteBtnDisabled,
								)}
							>
								暂无法投票
							</button>
						)}

						<div className={styles.voteQr}>
							<button
								type="button"
								className={styles.qrBox}
								onClick={() => setIsQrZoomOpen(true)}
								aria-label="放大二维码"
							>
								<QRCode
									value={voteUrl}
									size={264}
									className={styles.qrSvg}
								/>
							</button>
							<p className={styles.voteQrText}>
								{isVotingCurrentlyOpen
									? "适合现场大屏展示，扫码即可直接投票"
									: "扫码查看作品详情"}
							</p>
							<div className={styles.miniRow}>
								<button
									type="button"
									className={styles.miniBtn}
									onClick={handleCopyLink}
									aria-label="复制投票链接"
								>
									<Copy
										aria-hidden
										className={styles.glyph}
									/>
								</button>
								<ShareSubmissionDialog
									shareUrl={voteUrl}
									submissionName={
										submission.name ?? "submission"
									}
									iconOnly
									triggerVariant="ghost"
									triggerSize="icon"
									triggerClassName={styles.miniBtn}
								/>
							</div>
						</div>

						{/* DEF-EVENTS-017（B3）：单作品投票页原为准孤儿——投票
							开放时在详情页 QR 区补站内入口；关闭时不渲染避免误导 */}
						{isVotingCurrentlyOpen ? (
							<Link
								href={voteUrl}
								className={styles.voteOpenLink}
							>
								<ArrowUpRight
									aria-hidden
									className={styles.glyph}
								/>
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
											{submission.name ?? "作品二维码"}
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
									onClick={() => void copyText(voteUrl)}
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

					{/* 关于作品 */}
					<section className={styles.section}>
						<h3>关于作品</h3>
						<div
							className={styles.desc}
							dangerouslySetInnerHTML={{
								__html:
									submission.description || "暂无详细介绍",
							}}
						/>
					</section>

					{/* 团队成员 */}
					{(submission.teamLeader ||
						(submission.teamMembers &&
							submission.teamMembers.length > 0)) && (
						<section className={styles.section}>
							<h3>团队成员</h3>
							<div className={styles.team}>
								{submission.teamLeader && (
									<div className={styles.person}>
										<span className={styles.personAv}>
											<Avatar
												className={
													styles.personAvatarInner
												}
											>
												<AvatarImage
													src={
														submission.teamLeader
															.avatar ?? undefined
													}
												/>
												<AvatarFallback>
													{submission.teamLeader.name?.slice(
														0,
														2,
													)}
												</AvatarFallback>
											</Avatar>
										</span>
										<div>
											<p className={styles.personName}>
												{submission.teamLeader.name}
											</p>
											<p className={styles.personRole}>
												队长
											</p>
										</div>
									</div>
								)}
								{submission.teamMembers?.map((member) => (
									<div
										key={member.id}
										className={styles.person}
									>
										<span className={styles.personAv}>
											<Avatar
												className={
													styles.personAvatarInner
												}
											>
												<AvatarImage
													src={
														member.avatar ??
														undefined
													}
												/>
												<AvatarFallback>
													{member.name?.slice(0, 2)}
												</AvatarFallback>
											</Avatar>
										</span>
										<div>
											<p className={styles.personName}>
												{member.name}
											</p>
											<p className={styles.personRole}>
												成员
											</p>
										</div>
									</div>
								))}
							</div>
						</section>
					)}

					{/* 补充信息（自定义字段） */}
					{customFieldAnswers.length > 0 && (
						<section className={styles.section}>
							<h3>补充信息</h3>
							<dl className={styles.extra}>
								{customFieldAnswers.map((answer) => (
									<div
										key={answer.key}
										className={styles.extraItem}
									>
										<dt className={styles.extraLabel}>
											{answer.label}
										</dt>
										<dd className={styles.extraValue}>
											{String(answer.value ?? "未填写")}
										</dd>
									</div>
								))}
							</dl>
						</section>
					)}

					{/* 管理作品入口（右栏末位，与工具栏入口同条件同链接） */}
					{isLeader && (
						<div className={styles.adminRow}>
							<Link
								href={editHref}
								className={cn(
									styles.barBtn,
									styles.barBtnGhost,
								)}
							>
								管理作品
							</Link>
						</div>
					)}
				</div>

				{/* 附件缩略/列表：大屏在媒体下方（同属左栏），手机排在信息之后 */}
				{otherAttachments.length > 0 && (
					<div className={styles.thumbs}>
						{otherAttachments.map((att) => (
							<div key={att.id} className={styles.thumb}>
								{att.fileType === "image" ? (
									<img
										src={att.fileUrl}
										alt={att.fileName}
										className={styles.thumbImg}
									/>
								) : att.fileType === "video" ? (
									<div className={styles.thumbIcon}>
										<Play
											aria-hidden
											className={styles.thumbGlyph}
										/>
									</div>
								) : (
									<div className={styles.thumbDoc}>
										{att.fileName}
									</div>
								)}
								<span className={styles.thumbName}>
									{att.fileName}
								</span>
								<a
									href={att.fileUrl}
									target="_blank"
									rel="noreferrer"
									className={styles.thumbLink}
									aria-label="查看附件"
								>
									<span className="sr-only">查看附件</span>
								</a>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
