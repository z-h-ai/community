"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ChevronLeft,
	ChevronRight,
	Copy,
	ExternalLink,
	Maximize2,
	Minimize2,
	Play,
	X,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-qr-code";

import { useEventSubmissions } from "@/features/event-submissions/hooks";
import type { EventSubmission } from "@/features/event-submissions/types";
import { getSafeExternalUrl } from "@/features/event-submissions/utils/safe-external-url";
import type { HackathonVoting } from "@/features/hackathon/config";
import { cn } from "@community/lib-shared/utils";
import { AudioPlayer } from "@community/ui/ui/audio-player";
import { copyText } from "./ShareSubmissionDialog";
import styles from "./SubmissionsSlideDeck.module.css";
import { WorkLinkButton } from "./WorkLinkButton";
import {
	type GallerySubmission,
	demoSubmissionListToGalleryResponse,
} from "./demo-view";
import { useNextMediaPrefetch } from "./media-prefetch";
import { getSlideHighlights } from "./slide-highlights";
import {
	getSlideMediaKindLabel,
	resolveSlideKeyAction,
	shouldYieldSlideKey,
} from "./slide-view-model";
import { type SlideMedia, getSlideMedia } from "./types";
import { useSlideLayout } from "./use-slide-layout";
import { createFallbackCaptionSrc } from "./utils";

/**
 * 投屏模式（add-event-submission-showcase）：横屏 16:9 画布（1920×1080 设计稿
 * 等比缩放）+ 手机竖屏布局，深底玻璃语言。样式与版式数值自评审定稿的
 * prototype.html 原样搬运，见 SubmissionsSlideDeck.module.css 文件头说明。
 * 根节点 fixed inset-0 盖住站点布局（原来画面被夹在上下两条之间，
 * 手机上底下还多 96px 留白），挂载期间锁住 body 滚动。
 */

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

export interface SubmissionsSlideDeckProps {
	eventId: string;
	eventTitle: string;
	baseUrl: string;
	isVotingOpen: boolean;
	showResults: boolean;
	votingConfig?: HackathonVoting | null;
	/** demo = DEMO_JSON 投影（/api/demo/...），live = 真实 API（默认） */
	dataSource?: "demo" | "live";
}

export function SubmissionsSlideDeck({
	eventId,
	eventTitle,
	baseUrl,
	isVotingOpen,
	showResults,
	dataSource = "live",
}: SubmissionsSlideDeckProps) {
	const isDemoSource = dataSource === "demo";
	const router = useRouter();
	const locale = useLocale();
	const searchParams = useSearchParams();
	const startId = searchParams.get("start");

	const [onlyApproved, setOnlyApproved] = useState(false);
	const [currentIndex, setCurrentIndex] = useState(0);
	const containerRef = useRef<HTMLDivElement>(null);
	const [isFullscreen, setIsFullscreen] = useState(false);
	const isPortrait = useSlideLayout();

	// demo 与 live 同一取数结构，仅端点不同（ISOLATE：demo-on → /api/demo/*）
	const { data: liveData, isLoading: isLiveLoading } = useEventSubmissions(
		eventId,
		{
			sort: "createdAt",
			order: "asc",
			includeVotes: false,
			enabled: !isDemoSource,
		},
	);
	const { data: demoData, isLoading: isDemoLoading } = useQuery({
		queryKey: ["demo-event-submissions-slides", eventId],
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

	const submissions = useMemo(() => {
		const list: GallerySubmission[] = data?.submissions ?? [];
		if (!onlyApproved) return list;
		return list.filter(
			(s) => s.status === "APPROVED" || s.status === "AWARDED",
		);
	}, [data?.submissions, onlyApproved]);

	useEffect(() => {
		if (!startId || submissions.length === 0) return;
		const idx = submissions.findIndex((s) => s.id === startId);
		if (idx >= 0) {
			setCurrentIndex(idx);
		}
	}, [startId, submissions]);

	useEffect(() => {
		setCurrentIndex((prev) =>
			clamp(prev, 0, Math.max(submissions.length - 1, 0)),
		);
	}, [submissions.length]);

	const currentSubmission = submissions[currentIndex] ?? null;
	const total = submissions.length;
	const hasPrev = currentIndex > 0;
	const hasNext = currentIndex < total - 1;

	// 铺满视口期间锁住页面级滚动（取消 (public) 布局的 96px 底部留白影响）。
	// html 与 body 一起锁：手机宽度下布局内容比视口高（底栏留白 + 页脚），
	// 只锁 body 时个别浏览器仍能拖动被盖住的页面。
	useEffect(() => {
		const { body, documentElement } = document;
		const originalBodyOverflow = body.style.overflow;
		const originalHtmlOverflow = documentElement.style.overflow;
		body.style.overflow = "hidden";
		documentElement.style.overflow = "hidden";
		return () => {
			body.style.overflow = originalBodyOverflow;
			documentElement.style.overflow = originalHtmlOverflow;
		};
	}, []);

	const currentSubmissionDetailUrl = useMemo(() => {
		if (!currentSubmission) return "";
		const normalizedBase = baseUrl.endsWith("/")
			? baseUrl.slice(0, -1)
			: baseUrl;
		return `${normalizedBase}/events/${eventId}/submissions/${currentSubmission.id}`;
	}, [baseUrl, eventId, currentSubmission]);

	const currentSubmissionVoteUrl = useMemo(() => {
		if (!currentSubmission) return "";
		const normalizedBase = baseUrl.endsWith("/")
			? baseUrl.slice(0, -1)
			: baseUrl;
		return `${normalizedBase}/events/${eventId}/submissions/${currentSubmission.id}/vote`;
	}, [baseUrl, eventId, currentSubmission]);

	const qrUrl = useMemo(() => {
		if (!currentSubmission) return "";
		return isVotingOpen
			? currentSubmissionVoteUrl
			: currentSubmissionDetailUrl;
	}, [
		currentSubmission,
		currentSubmissionDetailUrl,
		currentSubmissionVoteUrl,
		isVotingOpen,
	]);

	const toggleFullscreen = useCallback(async () => {
		const element = containerRef.current;
		if (!element) return;

		try {
			if (!document.fullscreenElement) {
				await element.requestFullscreen();
			} else {
				await document.exitFullscreen();
			}
		} catch {
			// ignore fullscreen errors
		}
	}, []);

	useEffect(() => {
		const handleFullscreenChange = () => {
			setIsFullscreen(Boolean(document.fullscreenElement));
		};
		document.addEventListener("fullscreenchange", handleFullscreenChange);
		return () =>
			document.removeEventListener(
				"fullscreenchange",
				handleFullscreenChange,
			);
	}, []);

	const handlePrev = useCallback(() => {
		setCurrentIndex((prev) => clamp(prev - 1, 0, Math.max(total - 1, 0)));
	}, [total]);

	const handleNext = useCallback(() => {
		setCurrentIndex((prev) => clamp(prev + 1, 0, Math.max(total - 1, 0)));
	}, [total]);

	// 键盘（design.md 决策 13）：←/→、空格、PageUp/PageDown 翻页（阻止默认滚动），
	// F 全屏，Escape 退出全屏；焦点在输入控件/按钮/链接/媒体播放器上时不处理
	// （空格与方向键留给元素自身，映射与目标排除都是纯函数，
	// 见 __tests__/slide-view-model.test.ts）。
	useEffect(() => {
		const handleKeyDown = (event: KeyboardEvent) => {
			const action = resolveSlideKeyAction(event.key);
			if (!action) return;
			if (shouldYieldSlideKey(event.target, event.key)) return;

			if (action === "next") {
				event.preventDefault();
				handleNext();
				return;
			}
			if (action === "prev") {
				event.preventDefault();
				handlePrev();
				return;
			}
			if (action === "fullscreen") {
				event.preventDefault();
				void toggleFullscreen();
				return;
			}
			if (action === "exit-fullscreen" && document.fullscreenElement) {
				event.preventDefault();
				void document.exitFullscreen();
			}
		};
		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [handleNext, handlePrev, toggleFullscreen]);

	// GallerySubmission 与 EventSubmission 在媒体/附件字段上同构（票数字段可选），
	// 与已签收 SubmissionDetail 的 mediaSource 桥接方式一致
	const mediaSource = currentSubmission as EventSubmission | null;
	const slideMedia = useMemo<SlideMedia>(
		() =>
			mediaSource
				? getSlideMedia(mediaSource)
				: { items: [], audio: null },
		[mediaSource],
	);
	// 当前显示的媒体项默认第一项（快照优先），作品切换时重置
	const [activeMediaIndex, setActiveMediaIndex] = useState(0);
	// 图片类媒体加载失败（快照地址失效等）：从媒体链里剔除并回退到下一项，
	// 全部失效则显示占位卡，不出现破图（spec「快照加载失败」）。作品切换时重置。
	const [failedMediaUrls, setFailedMediaUrls] = useState<ReadonlySet<string>>(
		() => new Set(),
	);
	const currentSubmissionId = currentSubmission?.id ?? null;
	useEffect(() => {
		setActiveMediaIndex(0);
		setFailedMediaUrls(new Set());
	}, [currentSubmissionId]);
	const visibleMedia = useMemo<SlideMedia>(
		() => ({
			...slideMedia,
			items: slideMedia.items.filter(
				(item) => !failedMediaUrls.has(item.url),
			),
		}),
		[failedMediaUrls, slideMedia],
	);
	const visibleMediaCount = visibleMedia.items.length;
	useEffect(() => {
		setActiveMediaIndex((prev) =>
			Math.min(prev, Math.max(visibleMediaCount - 1, 0)),
		);
	}, [visibleMediaCount]);
	const handleMediaError = useCallback((url: string) => {
		setFailedMediaUrls((prev) => new Set(prev).add(url));
	}, []);

	// PERF-MEDIA-03：后台预取下一个作品的媒体；当前作品已预取则用本地地址
	const resolveMediaSrc = useNextMediaPrefetch(
		submissions as unknown as EventSubmission[],
		currentIndex,
	);
	const audioSrc = slideMedia.audio
		? resolveMediaSrc(slideMedia.audio.fileUrl)
		: null;

	const workUrl = useMemo(
		() => getSafeExternalUrl(currentSubmission?.demoUrl),
		[currentSubmission?.demoUrl],
	);

	const highlights = useMemo(
		() => (mediaSource ? getSlideHighlights(mediaSource) : []),
		[mediaSource],
	);

	const captionLang = locale === "en" ? "en" : "zh";
	const captionLabel = locale === "en" ? "Captions" : "字幕";
	const fallbackCaptionSrc = useMemo(() => {
		if (!currentSubmission) return "";
		return createFallbackCaptionSrc(
			currentSubmission.tagline ?? currentSubmission.name,
			locale === "en" ? "Video content" : "视频内容",
		);
	}, [currentSubmission, locale]);

	const handleExit = () => {
		router.push(`/events/${eventId}/submissions`);
	};

	const countLabel = total > 0 ? `${currentIndex + 1} / ${total}` : "0 / 0";
	const progressWidth = total > 0 ? ((currentIndex + 1) / total) * 100 : 0;
	// 底部提示按「当前媒体是否整块可点」决定文案（审查 B6）：图片类媒体
	// （stretched 铺满整块）与无画面无音频的占位卡（stretched emLink）可点 →
	// 「点击画面打开作品」；视频与纯音频只有右上角药丸可点 → 改说「打开作品页面」。
	const activeSlideMediaItem = visibleMedia.items[activeMediaIndex] ?? null;
	const isSlideMediaClickable =
		Boolean(workUrl) &&
		(activeSlideMediaItem
			? activeSlideMediaItem.kind !== "video"
			: !visibleMedia.audio);

	const metaChips = currentSubmission ? (
		<>
			{currentSubmission.status === "AWARDED" && (
				<span className={cn(styles.chip, styles.chipAward)}>
					🏆 获奖作品
				</span>
			)}
			{showResults && (
				<span className={cn(styles.chip, styles.chipVotes)}>
					{currentSubmission.voteCount} 票
				</span>
			)}
			{currentSubmission.teamLeader?.name && (
				<span className={styles.chip}>
					<em>队长</em>
					{currentSubmission.teamLeader.name}
				</span>
			)}
			{currentSubmission.teamMembers &&
				currentSubmission.teamMembers.length > 0 && (
					<span className={styles.chip}>
						<em>团队</em>
						{currentSubmission.teamMembers.length} 人
					</span>
				)}
		</>
	) : null;

	return (
		<div ref={containerRef} className={styles.slideRoot}>
			{isPortrait ? (
				<div className={styles.portrait} data-slide-portrait>
					<header className={styles.portraitBar}>
						<span className={styles.badge}>投屏模式</span>
						<span className={styles.portraitEvent}>
							{eventTitle}
						</span>
						<button
							type="button"
							className={styles.portraitClose}
							aria-label="退出投屏模式"
							onClick={handleExit}
						>
							<X aria-hidden className={styles.glyph} />
						</button>
					</header>
					<div className={styles.portraitScroll}>
						{isLoading ? (
							<div className="flex min-h-[240px] flex-col items-center justify-center gap-4 py-16 text-white/70">
								<SlideStateContent
									isLoading
									onlyApproved={onlyApproved}
								/>
							</div>
						) : !currentSubmission ? (
							<div className="flex min-h-[240px] flex-col items-center justify-center gap-4 py-16 text-white/70">
								<SlideStateContent
									onlyApproved={onlyApproved}
								/>
							</div>
						) : (
							<div
								key={currentSubmission.id}
								className={styles.enter}
							>
								<SlideMediaArea
									media={visibleMedia}
									activeIndex={activeMediaIndex}
									onActiveIndexChange={setActiveMediaIndex}
									onMediaError={handleMediaError}
									submission={mediaSource as EventSubmission}
									workUrl={workUrl}
									mediaSrc={resolveMediaSrc}
									isPortrait
									locale={locale}
									captionLang={captionLang}
									captionLabel={captionLabel}
									fallbackCaptionSrc={fallbackCaptionSrc}
								/>
								<h1 className={styles.portraitTitle}>
									{currentSubmission.name}
								</h1>
								{currentSubmission.tagline && (
									<p className={styles.portraitTagline}>
										{currentSubmission.tagline}
									</p>
								)}
								<div className={styles.portraitChips}>
									{metaChips}
								</div>
								{highlights.length > 0 ? (
									<ul className={styles.portraitPoints}>
										{highlights.map((item) => (
											<li key={item}>{item}</li>
										))}
									</ul>
								) : (
									<p
										className={
											styles.portraitPointsFallback
										}
									>
										这个作品很神秘，没有提供详细介绍...
									</p>
								)}
								{qrUrl && (
									<div className={styles.portraitActions}>
										<a
											href={qrUrl}
											className={cn(
												styles.voteButton,
												!isVotingOpen &&
													styles.voteButtonGhost,
											)}
											aria-label={
												isVotingOpen
													? "为这个作品投票"
													: undefined
											}
										>
											{isVotingOpen
												? "为这个作品投票"
												: "查看作品详情"}
										</a>
										<div className={styles.portraitRow}>
											{workUrl && (
												<WorkLinkButton
													href={workUrl}
													className={
														styles.portraitButton
													}
												>
													打开作品页面
													<ExternalLink
														aria-hidden
														className={styles.glyph}
													/>
												</WorkLinkButton>
											)}
											<button
												type="button"
												className={
													styles.portraitButton
												}
												aria-label="复制投票链接"
												onClick={() =>
													void copyText(qrUrl)
												}
											>
												<Copy
													aria-hidden
													className={styles.glyph}
												/>
												复制投票链接
											</button>
										</div>
									</div>
								)}
							</div>
						)}
					</div>
					<nav className={styles.portraitNav}>
						<button
							type="button"
							className={styles.navButton}
							aria-label="上一个作品"
							disabled={!hasPrev}
							onClick={handlePrev}
						>
							<ChevronLeft aria-hidden className={styles.glyph} />
							上一个
						</button>
						<span className={styles.count}>{countLabel}</span>
						<button
							type="button"
							className={styles.navButton}
							aria-label="下一个作品"
							disabled={!hasNext}
							onClick={handleNext}
						>
							下一个
							<ChevronRight
								aria-hidden
								className={styles.glyph}
							/>
						</button>
					</nav>
				</div>
			) : (
				<div className={styles.canvas} data-slide-canvas>
					<div className={styles.top}>
						<div className={styles.topLeft}>
							<span className={styles.badge}>投屏模式</span>
							<span className={styles.eventTitle}>
								{eventTitle}
							</span>
						</div>
						<div className={styles.topRight}>
							<button
								type="button"
								role="switch"
								aria-checked={onlyApproved}
								className={styles.switch}
								onClick={() => setOnlyApproved((prev) => !prev)}
							>
								仅展示已通过
								<span
									className={cn(
										styles.switchTrack,
										onlyApproved && styles.switchTrackOn,
									)}
								/>
							</button>
							<button
								type="button"
								className={styles.iconButton}
								aria-label={
									isFullscreen ? "退出全屏" : "进入全屏"
								}
								onClick={() => void toggleFullscreen()}
							>
								{isFullscreen ? (
									<Minimize2
										aria-hidden
										className={styles.glyph}
									/>
								) : (
									<Maximize2
										aria-hidden
										className={styles.glyph}
									/>
								)}
							</button>
							<button
								type="button"
								className={styles.iconButton}
								aria-label="退出投屏模式"
								onClick={handleExit}
							>
								<X aria-hidden className={styles.glyph} />
							</button>
						</div>
					</div>

					{isLoading ? (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white/70">
							<SlideStateContent
								isLoading
								onlyApproved={onlyApproved}
							/>
						</div>
					) : !currentSubmission ? (
						<div className="absolute inset-0 flex flex-col items-center justify-center gap-4 text-white/70">
							<SlideStateContent onlyApproved={onlyApproved} />
						</div>
					) : (
						<div
							key={currentSubmission.id}
							className={styles.enter}
						>
							<header className={styles.titleArea}>
								<div className={styles.titleText}>
									<h1>{currentSubmission.name}</h1>
									{currentSubmission.tagline && (
										<p className={styles.tagline}>
											{currentSubmission.tagline}
										</p>
									)}
								</div>
								<div className={styles.meta}>{metaChips}</div>
							</header>
							<div className={styles.main}>
								<SlideMediaArea
									media={visibleMedia}
									activeIndex={activeMediaIndex}
									onActiveIndexChange={setActiveMediaIndex}
									onMediaError={handleMediaError}
									submission={mediaSource as EventSubmission}
									workUrl={workUrl}
									mediaSrc={resolveMediaSrc}
									isPortrait={false}
									locale={locale}
									captionLang={captionLang}
									captionLabel={captionLabel}
									fallbackCaptionSrc={fallbackCaptionSrc}
								/>
								<aside className={styles.side}>
									{highlights.length > 0 ? (
										<ul className={styles.points}>
											{highlights.map((item) => (
												<li key={item}>{item}</li>
											))}
										</ul>
									) : (
										<p className={styles.pointsFallback}>
											这个作品很神秘，没有提供详细介绍...
										</p>
									)}
									<div className={styles.qrCard}>
										<a
											href={qrUrl}
											target="_blank"
											rel="noreferrer noopener"
											aria-label="作品二维码"
											data-testid="slide-qr"
											className={styles.qrBox}
										>
											<QRCode
												value={qrUrl || " "}
												size={1024}
												style={{
													height: "100%",
													width: "100%",
												}}
											/>
										</a>
										<div className={styles.qrText}>
											<strong>
												{isVotingOpen
													? "扫码投票"
													: "扫码查看"}
											</strong>
											<p>
												{isVotingOpen
													? "手机扫码，为它投一票"
													: "手机扫码，查看作品详情"}
											</p>
											<span
												className={cn(
													styles.live,
													!isVotingOpen &&
														styles.liveOff,
												)}
											>
												<i />
												{isVotingOpen
													? "投票进行中"
													: "投票已结束"}
											</span>
										</div>
									</div>
								</aside>
							</div>
						</div>
					)}

					<div className={styles.bottom}>
						<div className={styles.count}>
							<span>{countLabel}</span>
							<span className={styles.countBar}>
								<b style={{ width: `${progressWidth}%` }} />
							</span>
						</div>
						<div className={styles.nav}>
							<span className={styles.hint}>
								{workUrl && currentSubmission
									? isSlideMediaClickable
										? "← → 或空格切换 · F 全屏 · 点击画面打开作品"
										: "← → 或空格切换 · F 全屏 · 点击「打开作品页面」访问网站"
									: "← → 或空格切换 · F 全屏"}
							</span>
							<button
								type="button"
								className={styles.navButton}
								aria-label="上一个作品"
								disabled={!hasPrev}
								onClick={handlePrev}
							>
								<ChevronLeft
									aria-hidden
									className={styles.glyph}
								/>
								上一个
							</button>
							<button
								type="button"
								className={styles.navButton}
								aria-label="下一个作品"
								disabled={!hasNext}
								onClick={handleNext}
							>
								下一个
								<ChevronRight
									aria-hidden
									className={styles.glyph}
								/>
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

/** 加载中 / 列表为空的共用内容（外层定位由两种布局各自提供） */
function SlideStateContent({
	isLoading = false,
	onlyApproved,
}: {
	isLoading?: boolean;
	onlyApproved: boolean;
}) {
	if (isLoading) {
		return (
			<>
				<div className="size-8 animate-spin rounded-full border-2 border-white/25 border-t-white" />
				<p>正在加载作品…</p>
			</>
		);
	}
	return (
		<>
			<div className="flex size-16 items-center justify-center rounded-full border border-white/15 bg-white/5">
				<Play aria-hidden className="size-7 text-white/50" />
			</div>
			<div className="text-center">
				<p className="text-xl font-semibold text-white">
					暂无可展示的作品
				</p>
				<p className="mt-1 text-sm text-white/60">
					{onlyApproved
						? "当前列表为空，可尝试关闭「仅已通过」过滤"
						: "还没有人提交作品"}
				</p>
			</div>
		</>
	);
}

interface SlideMediaAreaProps {
	media: SlideMedia;
	/** 当前显示的媒体项下标（默认 0 = 快照 → 封面 → 附件链头） */
	activeIndex: number;
	onActiveIndexChange: (index: number) => void;
	/** 图片加载失败时上报其地址，由上层从媒体链里剔除并回退 */
	onMediaError?: (url: string) => void;
	submission: EventSubmission;
	/** 已通过 getSafeExternalUrl 校验的作品链接；null = 不渲染入口 */
	workUrl: string | null;
	/** 源地址 → 可能已预取的本地地址 */
	mediaSrc: (url: string) => string;
	isPortrait: boolean;
	locale: string;
	captionLang: "en" | "zh";
	captionLabel: string;
	fallbackCaptionSrc: string;
}

/**
 * 媒体区（横竖屏共用）：16:9，快照/封面/图片/视频切换、「打开作品页面」
 * 常驻入口、音频播放器（无画面居中 / 画面 + 音频叠加底部）。
 */
function SlideMediaArea({
	media,
	activeIndex,
	onActiveIndexChange,
	onMediaError,
	submission,
	workUrl,
	mediaSrc,
	isPortrait,
	locale,
	captionLang,
	captionLabel,
	fallbackCaptionSrc,
}: SlideMediaAreaProps) {
	const items = media.items;
	const activeItem = items[activeIndex] ?? null;
	const hasRenderableMedia = Boolean(activeItem || media.audio);

	return (
		<figure
			className={cn(
				isPortrait ? styles.portraitMedia : styles.media,
				!hasRenderableMedia && styles.mediaEmpty,
			)}
		>
			{activeItem ? (
				activeItem.kind === "video" ? (
					<video
						key={mediaSrc(activeItem.url)}
						controls
						preload="metadata"
						playsInline
						className={styles.fit}
					>
						<source src={mediaSrc(activeItem.url)} />
						{/* 不带 default：字幕在播放器菜单手动打开，避免播放时默认
						 * 叠加一句话介绍（审查 B5） */}
						<track
							kind="captions"
							srcLang={captionLang}
							label={captionLabel}
							src={fallbackCaptionSrc}
						/>
						您的浏览器不支持视频播放
					</video>
				) : (
					<img
						key={mediaSrc(activeItem.url)}
						src={mediaSrc(activeItem.url)}
						alt={submission.name}
						className={styles.fit}
						onError={() => onMediaError?.(activeItem.url)}
					/>
				)
			) : null}

			{/* 无画面：音频居中 */}
			{!activeItem && media.audio ? (
				<div className={styles.audioCenter}>
					<div className={styles.audioCard}>
						<AudioPlayer
							src={mediaSrc(media.audio.fileUrl)}
							mimeType={media.audio.mimeType}
							locale={locale}
							title={submission.tagline ?? submission.name}
							className="w-full"
						/>
					</div>
				</div>
			) : null}

			{/* 无画面也无音频：虚线占位卡（有链接时整卡可点 + 绿色入口） */}
			{!activeItem && !media.audio ? (
				<div className={styles.emptyFace}>
					<span className={styles.emptyIcon}>
						<ExternalLink aria-hidden className={styles.glyph} />
					</span>
					<p>{workUrl ? "暂无截图或封面" : "暂无演示素材"}</p>
					{workUrl && (
						<WorkLinkButton
							href={workUrl}
							stretched
							className={styles.emLink}
						>
							打开作品页面
							{!isPortrait && (
								<ExternalLink
									aria-hidden
									className={styles.glyph}
								/>
							)}
						</WorkLinkButton>
					)}
				</div>
			) : null}

			{/* 多于一种媒体时左上角切换；只有一种时不显示 */}
			{items.length > 1 ? (
				<div className={styles.mediaTags}>
					{items.map((item, index) => (
						<button
							key={`${item.kind}:${item.url}`}
							type="button"
							className={styles.seg}
							aria-pressed={index === activeIndex}
							onClick={() => onActiveIndexChange(index)}
						>
							{getSlideMediaKindLabel(item.kind)}
						</button>
					))}
				</div>
			) : null}

			{/* 右上角常驻入口；图片类媒体时点画面本身也可打开（视频/纯音频除外） */}
			{workUrl && hasRenderableMedia && (
				<WorkLinkButton
					href={workUrl}
					stretched={
						activeItem !== null && activeItem.kind !== "video"
					}
					className={styles.workLinkPill}
				>
					打开作品页面
					<ExternalLink aria-hidden className={styles.glyph} />
				</WorkLinkButton>
			)}

			{/* 画面 + 音频：播放器叠在媒体区底部 */}
			{media.audio && activeItem && activeItem.kind !== "video" ? (
				<div className={styles.mediaAudio}>
					<div className={styles.audioCard}>
						<AudioPlayer
							src={mediaSrc(media.audio.fileUrl)}
							mimeType={media.audio.mimeType}
							locale={locale}
							title={submission.tagline ?? submission.name}
							className="w-full"
						/>
					</div>
				</div>
			) : null}
		</figure>
	);
}
