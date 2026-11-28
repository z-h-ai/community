"use client";

import { useQuery } from "@tanstack/react-query";
import {
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	ChevronUp,
	Maximize2,
	Minimize2,
	Play,
	X,
} from "lucide-react";
import { useLocale } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "react-qr-code";
import { toast } from "sonner";

import { useEventSubmissions } from "@/features/event-submissions/hooks";
import type { EventSubmission } from "@/features/event-submissions/types";
import type { HackathonVoting } from "@/features/hackathon/config";
import { cn } from "@community/lib-shared/utils";
import { AudioPlayer } from "@community/ui/ui/audio-player";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@community/ui/ui/collapsible";
import { Dialog, DialogClose, DialogContent } from "@community/ui/ui/dialog";
import { Switch } from "@community/ui/ui/switch";
import {
	type GallerySubmission,
	demoSubmissionListToGalleryResponse,
} from "./demo-view";
import { useNextMediaPrefetch } from "./media-prefetch";
import { getSubmissionMedia } from "./types";
import { createFallbackCaptionSrc } from "./utils";

/**
 * 值表 §10.8/§10.9 深底（ink 画布）语言：P087 放映页为花火「大屏」投影域，
 * 深底文字一律用 on-ink-* 透明度 token，进度/指示条用 on-ink-track 与
 * track-cnav 槽色，强调用 --orange；花火无绿/紫/蓝系 token。
 */
// DEF-EVENTS-038：移动端 (<sm) 舞台解除 16:9 锁定改为内容自适应高度，
// 避免右栏固定最小宽（clamp 180px）的二维码面板被 overflow-hidden 裁剪；
// sm 及以上保持原版 aspect-video 大屏投影比例不变。
const HH_STAGE =
	"group relative w-full aspect-video overflow-hidden rounded-[28px] border border-hh-on-ink-chip bg-hh-ink-2 shadow-[var(--hh-shadow-poster)] max-sm:aspect-auto";
const HH_GHOST_ICON =
	"flex size-10 items-center justify-center rounded-full bg-hh-glass-arrow text-hh-ink shadow-hh outline-none transition-transform duration-200 ease-hh hover:scale-[1.06] focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";

function clamp(value: number, min: number, max: number) {
	return Math.min(max, Math.max(min, value));
}

function stripHtmlToText(value: string) {
	if (!value) return "";
	try {
		const doc = new DOMParser().parseFromString(value, "text/html");
		return (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
	} catch {
		return value
			.replace(/<[^>]*>/g, " ")
			.replace(/\s+/g, " ")
			.trim();
	}
}

function extractHighlights(
	value: string | null | undefined,
	{
		maxItems = 4,
		limitPerItem = 80,
	}: { maxItems?: number; limitPerItem?: number } = {},
) {
	if (!value) return [];
	const normalized = value.replace(/\r\n/g, "\n").trim();
	if (!normalized) return [];

	let segments = normalized
		.split(/\n+/)
		.map((segment) => segment.replace(/\s+/g, " ").trim())
		.filter(Boolean);

	if (segments.length <= 1) {
		segments = normalized
			.split(/[、，,；;。.!?]/)
			.map((segment) => segment.replace(/\s+/g, " ").trim())
			.filter(Boolean);
	}

	const unique: string[] = [];
	for (const segment of segments) {
		if (!unique.includes(segment)) {
			unique.push(segment);
		}
		if (unique.length >= maxItems * 2) break;
	}

	const result: string[] = [];
	for (const segment of unique) {
		const trimmed = segment.trim();
		if (!trimmed) continue;
		if (trimmed.length <= limitPerItem) {
			result.push(trimmed);
		} else {
			const cut = trimmed.slice(0, limitPerItem);
			const lastSep = cut.lastIndexOf(" ");
			result.push(
				lastSep > Math.floor(limitPerItem * 0.5)
					? `${cut.slice(0, lastSep)}...`
					: `${cut}...`,
			);
		}
		if (result.length >= maxItems) break;
	}

	return result;
}

async function copyText(text: string) {
	try {
		await navigator.clipboard.writeText(text);
		toast.success("链接已复制");
		return;
	} catch {
		// ignore and fallback
	}

	const textArea = document.createElement("textarea");
	textArea.value = text;
	document.body.appendChild(textArea);
	textArea.focus();
	textArea.select();
	try {
		document.execCommand("copy");
		toast.success("链接已复制");
	} catch {
		toast.error("复制失败，请手动复制");
	} finally {
		document.body.removeChild(textArea);
	}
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
	const [isQrCollapsed, setIsQrCollapsed] = useState(false);
	const [isQrZoomOpen, setIsQrZoomOpen] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const [isFullscreen, setIsFullscreen] = useState(false);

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

	const voteLabel = useMemo(() => {
		if (!isVotingOpen) return "扫码查看作品";
		return "扫码投票";
	}, [isVotingOpen]);

	const slideMaxWidth = useMemo(() => {
		const reserved = 180;
		return `min(100vw, calc((100vh - ${reserved}px) * 16 / 9))`;
	}, []);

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

	// RWD-04 / C-09：键盘只在本容器持有焦点时生效，禁止全局 window 捕获
	const handleStageKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (isQrZoomOpen) return;
		if (event.key === "ArrowRight" || event.key === " ") {
			event.preventDefault();
			handleNext();
		}
		if (event.key === "ArrowLeft") {
			event.preventDefault();
			handlePrev();
		}
		if (event.key.toLowerCase() === "f") {
			event.preventDefault();
			void toggleFullscreen();
		}
		if (event.key.toLowerCase() === "q") {
			event.preventDefault();
			setIsQrCollapsed((prev) => !prev);
		}
		if (event.key === "Escape" && document.fullscreenElement) {
			event.preventDefault();
			void document.exitFullscreen();
		}
	};

	const descriptionText = useMemo(() => {
		if (!currentSubmission) return "";
		return stripHtmlToText(currentSubmission.description ?? "");
	}, [currentSubmission]);

	const highlights = useMemo(() => {
		const list = extractHighlights(descriptionText, {
			maxItems: 4,
			limitPerItem: 88,
		});
		if (list.length > 0) return list;
		if (!currentSubmission?.tagline) return [];
		return [currentSubmission.tagline];
	}, [descriptionText, currentSubmission?.tagline]);

	// GallerySubmission 与 EventSubmission 在媒体/附件字段上同构（票数字段可选），
	// 与已签收 SubmissionDetail 的 mediaSource 桥接方式一致
	const mediaSource = currentSubmission as EventSubmission | null;
	const media = useMemo(() => {
		if (!mediaSource) return { visual: null, audio: null };
		return getSubmissionMedia(mediaSource);
	}, [mediaSource]);
	const visual = media.visual;
	const audio = media.audio;
	// PERF-MEDIA-03：后台预取下一个作品的媒体；当前作品已预取则用本地地址
	// （切换即时起播、可拖动），未预取回退源地址
	const resolveMediaSrc = useNextMediaPrefetch(
		submissions as unknown as EventSubmission[],
		currentIndex,
	);
	const visualSrc = visual ? resolveMediaSrc(visual.url) : null;
	const audioSrc = audio ? resolveMediaSrc(audio.fileUrl) : null;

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

	return (
		<div
			ref={containerRef}
			// biome-ignore lint/a11y/noNoninteractiveTabindex: WAI-ARIA 轮播容器需要可聚焦，键盘翻页只在本容器作用域内生效（C-09 禁全局 window 捕获）
			tabIndex={0}
			aria-roledescription="carousel"
			onKeyDown={handleStageKeyDown}
			className="h-[calc(100svh-152px)] w-full overflow-hidden bg-hh-ink text-hh-white outline-none lg:h-[calc(100svh-68px)]"
		>
			<div className="mx-auto flex h-full w-full flex-col gap-4 p-4 sm:p-6 relative z-10">
				<div className="flex items-start justify-between gap-4">
					<div className="min-w-0">
						<div className="flex items-center gap-2">
							<Badge
								variant="outline"
								className="border-hh-on-ink-chip bg-hh-on-ink-chip text-hh-on-ink-label"
							>
								放映模式
							</Badge>
							<div className="text-xs font-bold uppercase tracking-[0.12em] text-hh-on-ink-faint dark:text-hh-on-ink-muted">
								{eventTitle}
							</div>
						</div>
						<p className="mt-1 text-[13px] tracking-wide text-hh-on-ink-muted">
							← / → / 空格切换作品，F 进入全屏
						</p>
					</div>

					<div className="flex items-center gap-2">
						<div className="hidden items-center gap-2 rounded-full border border-hh-on-ink-chip bg-hh-on-ink-chip px-3 py-1.5 transition-colors hover:bg-hh-on-ink-track sm:flex">
							<span className="text-xs text-hh-on-ink-label">
								仅展示已通过
							</span>
							<Switch
								checked={onlyApproved}
								onCheckedChange={setOnlyApproved}
								className="scale-75 data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white"
							/>
						</div>

						<Button
							variant="outline"
							size="icon"
							onClick={() => void toggleFullscreen()}
							className="rounded-full border-transparent bg-hh-on-ink-chip text-hh-on-ink-label shadow-none hover:bg-hh-on-ink-track hover:text-hh-white"
							aria-label={isFullscreen ? "退出全屏" : "进入全屏"}
						>
							{isFullscreen ? (
								<Minimize2 className="size-4" />
							) : (
								<Maximize2 className="size-4" />
							)}
						</Button>

						<Button
							variant="ghost"
							size="icon"
							onClick={handleExit}
							className="rounded-full bg-transparent text-hh-on-ink-muted shadow-none hover:bg-hh-on-ink-chip hover:text-hh-white"
							aria-label="退出"
						>
							<X className="size-4" />
						</Button>
					</div>
				</div>

				<div className="flex-1 flex items-center justify-center min-h-0">
					<div
						className="w-full transition-all duration-500 ease-in-out"
						style={{ maxWidth: slideMaxWidth }}
					>
						<div className={HH_STAGE}>
							{isLoading ? (
								<div className="flex h-full items-center justify-center text-hh-on-ink-muted">
									<div className="animate-pulse flex flex-col items-center gap-4">
										<div className="size-8 animate-spin rounded-full border-2 border-hh-on-ink-track border-t-hh-white" />
										<p>正在加载作品…</p>
									</div>
								</div>
							) : !currentSubmission ? (
								<div className="relative z-10 flex h-full flex-col items-center justify-center gap-4 text-hh-on-ink-muted">
									<div className="rounded-full border border-hh-on-ink-chip bg-hh-on-ink-chip p-4">
										<Play className="ml-1 size-8 text-hh-on-ink-faint" />
									</div>
									<div className="text-center">
										<p className="text-xl font-semibold text-hh-on-ink-label">
											暂无可展示的作品
										</p>
										<p className="mt-1 text-sm text-hh-on-ink-faint dark:text-hh-on-ink-muted">
											{onlyApproved
												? "当前列表为空，可尝试关闭「仅已通过」过滤"
												: "还没有人提交作品"}
										</p>
									</div>
								</div>
							) : (
								<div className="relative z-10 w-full h-full flex">
									{/* Navigation Buttons */}
									<div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 opacity-0 group-hover:opacity-100 transition-all duration-300 -translate-x-2 group-hover:translate-x-0">
										<button
											type="button"
											disabled={!hasPrev}
											onClick={handlePrev}
											aria-label="上一个作品"
											className={cn(
												HH_GHOST_ICON,
												"disabled:pointer-events-none disabled:opacity-40",
											)}
										>
											<ChevronLeft className="size-5" />
										</button>
									</div>
									<div className="absolute right-4 top-1/2 -translate-y-1/2 z-20 opacity-0 group-hover:opacity-100 transition-all duration-300 translate-x-2 group-hover:translate-x-0">
										<button
											type="button"
											disabled={!hasNext}
											onClick={handleNext}
											aria-label="下一个作品"
											className={cn(
												HH_GHOST_ICON,
												"disabled:pointer-events-none disabled:opacity-40",
											)}
										>
											<ChevronRight className="size-5" />
										</button>
									</div>

									{/* DEF-EVENTS-038：<sm 单列堆叠（媒体上/内容+QR 下），sm+ 保持原版 12 列栅格 */}
									<div className="w-full h-full min-h-0 grid grid-cols-1 sm:grid-cols-12">
										{/* Left Column: Media — <sm 保底高度，分隔线转横向 */}
										<div className="col-span-1 flex h-full min-h-0 flex-col border-b border-hh-on-ink-chip bg-hh-on-ink-track/60 p-5 max-sm:min-h-[168px] sm:col-span-8 sm:border-b-0 sm:border-r">
											{/* Media Box */}
											<div
												key={currentSubmission.id}
												className="relative min-h-0 flex-1 overflow-hidden rounded-[20px] border border-hh-on-ink-chip bg-hh-on-ink-track/60"
											>
												{visual &&
												visual.type === "image" ? (
													<img
														key={
															visualSrc ??
															visual.url
														}
														src={
															visualSrc ??
															visual.url
														}
														alt={
															currentSubmission.name
														}
														className="block h-full w-full object-contain p-1 transition-transform duration-700 hover:scale-105"
													/>
												) : visual &&
													visual.type === "video" ? (
													<video
														key={
															visualSrc ??
															visual.url
														}
														controls
														preload="metadata"
														playsInline
														className="block h-full w-full bg-hh-ink-2 object-contain"
													>
														<source
															src={
																visualSrc ??
																visual.url
															}
														/>
														<track
															default
															kind="captions"
															srcLang={
																captionLang
															}
															label={captionLabel}
															src={
																fallbackCaptionSrc
															}
														/>
														您的浏览器不支持视频播放
													</video>
												) : (
													<div className="flex h-full flex-col items-center justify-center gap-3 p-8 text-hh-on-ink-label">
														{audio ? (
															<div className="w-full max-w-md rounded-[16px] border border-hh-on-ink-chip bg-hh-on-ink-track/60 p-4">
																<AudioPlayer
																	src={
																		audioSrc ??
																		audio.fileUrl
																	}
																	mimeType={
																		audio.mimeType
																	}
																	locale={
																		locale
																	}
																	title={
																		currentSubmission.tagline ??
																		currentSubmission.name
																	}
																	className="w-full"
																/>
															</div>
														) : (
															<>
																<div className="rounded-full bg-hh-on-ink-chip p-4">
																	<Maximize2 className="h-6 w-6" />
																</div>
																<p>
																	暂无演示素材
																</p>
															</>
														)}
													</div>
												)}

												{audio &&
												visual &&
												visual.type === "image" ? (
													<div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-hh-ink via-hh-ink/70 to-transparent p-4">
														<div className="rounded-[14px] border border-hh-on-ink-chip bg-hh-on-ink-track/60 p-3">
															<AudioPlayer
																src={
																	audioSrc ??
																	audio.fileUrl
																}
																mimeType={
																	audio.mimeType
																}
																locale={locale}
																title={
																	currentSubmission.tagline ??
																	currentSubmission.name
																}
																className="w-full"
															/>
														</div>
													</div>
												) : null}

												{/* Hover Actions */}
												{currentSubmission.demoUrl && (
													<div className="absolute top-4 right-4 opacity-0 group-hover/media:opacity-100 transition-opacity">
														<Button
															asChild
															size="sm"
															variant="secondary"
															className="shadow-lg"
														>
															<a
																href={
																	currentSubmission.demoUrl
																}
																target="_blank"
																rel="noreferrer noopener"
															>
																访问演示链接
															</a>
														</Button>
													</div>
												)}
											</div>
										</div>

										{/* Right Column: Content & QR — <sm 收紧内边距，保证 QR 面板完整可见 */}
										<div className="col-span-1 h-full min-h-0 flex flex-col p-4 sm:col-span-4 sm:p-8 lg:p-10 relative overflow-hidden">
											{/* Subtle decorative elements */}
											<div className="absolute top-0 left-0 w-full h-32 bg-gradient-to-b from-white/5 to-transparent pointer-events-none" />
											<div className="pointer-events-none absolute bottom-0 left-0 h-32 w-full bg-gradient-to-t from-hh-ink to-transparent" />

											<div className="relative z-10 flex flex-col h-full">
												<div className="flex items-center gap-3 animate-in fade-in slide-in-from-left-4 duration-500">
													<Badge
														variant="secondary"
														className="border-hh-on-ink-chip bg-hh-on-ink-chip px-2.5 py-1 text-hh-on-ink-label tabular-nums"
													>
														#{currentIndex + 1}
													</Badge>
													{showResults && (
														<Badge
															variant="outline"
															className="border-transparent bg-hh-primary px-2.5 py-1 text-hh-white tabular-nums"
														>
															▲{" "}
															{
																currentSubmission.voteCount
															}
														</Badge>
													)}
													{currentSubmission.status ===
														"AWARDED" && (
														<Badge className="border-transparent bg-hh-orange-soft px-2.5 py-1 text-hh-orange-d hover:bg-hh-orange-soft">
															获奖作品
														</Badge>
													)}
												</div>

												<div className="mt-8 flex-1 min-h-0 space-y-6 overflow-hidden">
													<div>
														<h1 className="animate-in fade-in slide-in-from-bottom-4 text-3xl leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-white duration-500 delay-100 lg:text-5xl">
															{
																currentSubmission.name
															}
														</h1>
														{currentSubmission.tagline && (
															<p className="mt-4 animate-in fade-in slide-in-from-bottom-4 text-lg leading-relaxed break-words whitespace-normal text-hh-on-ink-muted duration-500 delay-200 lg:text-2xl">
																{
																	currentSubmission.tagline
																}
															</p>
														)}
													</div>

													<div className="space-y-4 animate-in fade-in slide-in-from-bottom-4 duration-500 delay-300">
														<div className="h-px w-20 bg-gradient-to-r from-hh-on-ink-chip to-transparent" />
														{highlights.length >
														0 ? (
															<ul className="grid gap-3">
																{highlights.map(
																	(
																		item,
																		i,
																	) => (
																		<li
																			key={
																				i
																			}
																			className="flex min-w-0 items-start gap-3 group/item"
																		>
																			<span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-hh-primary transition-transform group-hover/item:scale-125" />
																			<span className="min-w-0 break-words whitespace-normal text-base leading-relaxed text-hh-on-ink-label lg:text-lg">
																				{
																					item
																				}
																			</span>
																		</li>
																	),
																)}
															</ul>
														) : (
															<p className="text-base text-hh-on-ink-faint italic dark:text-hh-on-ink-muted">
																这个作品很神秘，没有提供详细介绍...
															</p>
														)}
													</div>

													<div className="flex flex-wrap items-center gap-3 animate-in fade-in duration-700 delay-500">
														{currentSubmission
															.teamLeader
															?.name && (
															<div className="flex items-center gap-2 rounded-full border border-hh-on-ink-chip bg-hh-on-ink-chip px-3 py-1.5 text-[13px]">
																<span className="text-hh-on-ink-faint dark:text-hh-on-ink-muted">
																	队长
																</span>
																<span className="font-semibold text-hh-on-ink-label">
																	{
																		currentSubmission
																			.teamLeader
																			.name
																	}
																</span>
															</div>
														)}
														{currentSubmission.teamMembers &&
															currentSubmission
																.teamMembers
																.length > 0 && (
																<div className="flex items-center gap-2 rounded-full border border-hh-on-ink-chip bg-hh-on-ink-chip px-3 py-1.5 text-[13px]">
																	<span className="text-hh-on-ink-faint dark:text-hh-on-ink-muted">
																		团队
																	</span>
																	<span className="font-semibold text-hh-on-ink-label">
																		{
																			currentSubmission
																				.teamMembers
																				.length
																		}{" "}
																		人
																	</span>
																</div>
															)}
													</div>
												</div>

												{/* QR Code Section */}
												<div className="mt-auto pt-6 shrink-0">
													<Collapsible
														open={!isQrCollapsed}
														onOpenChange={(open) =>
															setIsQrCollapsed(
																!open,
															)
														}
														className="shrink-0 overflow-hidden rounded-[16px] border border-hh-on-ink-chip bg-hh-on-ink-chip transition-colors duration-200 ease-hh hover:bg-hh-on-ink-track"
													>
														<div
															className="flex items-center justify-between p-4 cursor-pointer"
															onClick={() =>
																setIsQrCollapsed(
																	(prev) =>
																		!prev,
																)
															}
														>
															<div>
																<p className="flex items-center gap-2 text-sm font-semibold text-hh-on-ink-label">
																	{voteLabel}
																	{isVotingOpen && (
																		<span className="relative flex h-2 w-2">
																			<span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-hh-primary opacity-60" />
																			<span className="relative inline-flex h-2 w-2 rounded-full bg-hh-primary" />
																		</span>
																	)}
																</p>
															</div>
															<CollapsibleTrigger
																asChild
															>
																<Button
																	variant="ghost"
																	size="icon"
																	className="size-6 text-hh-on-ink-muted hover:text-hh-white"
																>
																	{isQrCollapsed ? (
																		<ChevronDown className="h-4 w-4" />
																	) : (
																		<ChevronUp className="h-4 w-4" />
																	)}
																</Button>
															</CollapsibleTrigger>
														</div>
														<CollapsibleContent>
															<div className="px-4 pb-4">
																<div className="flex gap-4">
																	<button
																		type="button"
																		className="w-[clamp(180px,15vw,260px)] shrink-0 cursor-zoom-in rounded-[16px] bg-hh-white p-3 shadow-hh transition-transform duration-200 ease-hh hover:scale-[1.01] focus-visible:outline-hidden focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
																		onClick={() =>
																			setIsQrZoomOpen(
																				true,
																			)
																		}
																		aria-label="放大二维码"
																	>
																		<QRCode
																			value={
																				qrUrl ||
																				" "
																			}
																			size={
																				1024
																			}
																			style={{
																				height: "auto",
																				width: "100%",
																			}}
																			className="h-auto w-full"
																		/>
																	</button>
																	<div className="flex flex-col justify-center gap-2 min-w-0">
																		<p className="text-xs leading-relaxed text-hh-on-ink-muted dark:text-hh-on-ink-label">
																			{isVotingOpen
																				? "手机扫码即可投票"
																				: "手机扫码即可查看作品详情"}
																		</p>
																		<div className="flex flex-col gap-2">
																			<Button
																				variant="outline"
																				size="sm"
																				className="h-7 justify-start rounded-full border-transparent bg-hh-on-ink-track px-3 text-xs text-hh-on-ink-label hover:bg-hh-on-ink-chip hover:text-hh-white"
																				onClick={() =>
																					void copyText(
																						qrUrl,
																					)
																				}
																			>
																				复制链接
																			</Button>
																			<Button
																				variant="outline"
																				size="sm"
																				className="h-7 justify-start rounded-full border-transparent bg-hh-on-ink-track px-3 text-xs text-hh-on-ink-label hover:bg-hh-on-ink-chip hover:text-hh-white"
																				onClick={() =>
																					setIsQrZoomOpen(
																						true,
																					)
																				}
																			>
																				放大二维码
																			</Button>
																		</div>
																		{isVotingOpen ? (
																			<div className="flex items-center gap-1.5 text-xs text-hh-orange">
																				<CheckCircle2 className="h-3 w-3" />
																				投票进行中
																			</div>
																		) : (
																			<div className="text-xs text-hh-on-ink-faint dark:text-hh-on-ink-muted">
																				投票已结束
																			</div>
																		)}
																	</div>
																</div>
															</div>
														</CollapsibleContent>
													</Collapsible>
												</div>
											</div>
										</div>
									</div>
								</div>
							)}
						</div>
					</div>
				</div>

				<Dialog open={isQrZoomOpen} onOpenChange={setIsQrZoomOpen}>
					<DialogContent
						showCloseButton={false}
						// MODAL-FIT-R1-C2：二维码放大灯箱宽 calc(min(92vw,70vh)+40px) 在 390 视口为 ~399px 超出屏幕，
						// 移动端补 max-w-[calc(100%-2rem)] 兜底（桌面 sm:max-w-none 不变）
						className="max-h-[calc(100vh-2rem)] w-[calc(min(92vw,70vh)+40px)] max-w-[calc(100%-2rem)] rounded-[24px] border-hh-on-ink-chip bg-hh-ink p-5 text-hh-white sm:max-w-none"
					>
						<div className="flex items-start justify-between gap-3">
							<h2 className="min-w-0 text-2xl leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-white lg:text-4xl">
								<span className="block truncate">
									{currentSubmission?.name ?? voteLabel}
								</span>
							</h2>
							<DialogClose asChild>
								<button
									type="button"
									className="shrink-0 rounded-full bg-hh-on-ink-chip p-2 text-hh-on-ink-muted ring-1 ring-hh-on-ink-chip transition-colors duration-200 ease-hh hover:bg-hh-on-ink-track hover:text-hh-white focus-visible:outline-hidden focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
									aria-label="关闭"
								>
									<X className="h-4 w-4" />
								</button>
							</DialogClose>
						</div>

						<button
							type="button"
							className="mt-4 aspect-square w-full cursor-copy rounded-[20px] bg-hh-white p-4 shadow-hh-lg"
							onClick={() => void copyText(qrUrl)}
							aria-label="点击复制链接"
						>
							<QRCode
								value={qrUrl || " "}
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

				{/* Footer Controls */}
				<div className="flex items-center justify-between px-2 text-sm text-hh-on-ink-muted">
					<div className="flex items-center gap-4">
						<span>
							{isLoading
								? "加载中…"
								: total > 0
									? `共 ${total} 个作品`
									: "暂无作品"}
						</span>
						{!isLoading && total > 0 && (
							<div className="h-1.5 w-24 overflow-hidden rounded-full bg-hh-on-ink-track">
								<div
									className="h-full bg-hh-primary transition-all duration-300 ease-hh"
									style={{
										width: `${((currentIndex + 1) / total) * 100}%`,
									}}
								/>
							</div>
						)}
					</div>

					<div className="flex items-center gap-2">
						<span className="hidden sm:inline">
							Tip: 按空格键切换下一个
						</span>
						<div className="mx-2 h-4 w-px bg-hh-on-ink-chip" />
						<Button
							variant="ghost"
							size="sm"
							disabled={!hasPrev}
							onClick={handlePrev}
							className="h-8 rounded-full px-3 text-hh-on-ink-muted hover:bg-hh-on-ink-chip hover:text-hh-white disabled:opacity-40"
						>
							上一个
						</Button>
						<Button
							variant="ghost"
							size="sm"
							disabled={!hasNext}
							onClick={handleNext}
							className="h-8 rounded-full px-3 text-hh-on-ink-muted hover:bg-hh-on-ink-chip hover:text-hh-white disabled:opacity-40"
						>
							下一个
						</Button>
					</div>
				</div>
			</div>
		</div>
	);
}

function CheckCircle2({ className }: { className?: string }) {
	return (
		<svg
			xmlns="http://www.w3.org/2000/svg"
			width="24"
			height="24"
			viewBox="0 0 24 24"
			fill="none"
			stroke="currentColor"
			strokeWidth="2"
			strokeLinecap="round"
			strokeLinejoin="round"
			className={className}
		>
			<circle cx="12" cy="12" r="10" />
			<path d="m9 12 2 2 4-4" />
		</svg>
	);
}
