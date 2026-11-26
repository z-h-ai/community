"use client";

import { getEventSubmissions } from "@/features/event-submissions/api";
import { HH_BTN_SM } from "@/modules/account/events/components/huahuo-events";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	ArrowLeft,
	ChevronLeft,
	ChevronRight,
	Maximize,
	PartyPopper,
	Pause,
	Play,
	Trophy,
	Users,
} from "lucide-react";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";

/**
 * P077 活动颁奖大屏（花火形态）· 工单 IMPL-R1-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）+ B08
 * SubmissionsSlideDeck 已签收大屏语言（on-ink token 只复用不自造）：
 * - 舞台画布：bg-hh-ink 全幅（值表 §1.1 --ink 墨底），去旧紫/蓝渐变与
 *   SVG 点阵底纹；高度取大屏页先例 100svh-152px / lg:100svh-68px（TopBar）。
 * - 控制条（返回/暂停/全屏语义保留）：border-hh-on-ink-chip +
 *   bg-hh-on-ink-chip 玻璃 chip，按钮 on-ink-label → hover on-ink-track。
 * - 排名徽记：值表无金银铜色系（无 amber/gray/blue），奖杯统一
 *   on-ink-chip 圆 + --primary 橙图标；名次徽标 bg-hh-primary 白字
 *   （§10.5 .tag hot 同源）；奖名文案（含 🥇🥈🥉🏆 字符）零改动。
 * - 获奖卡：rounded-[24px] + border-hh-on-ink-chip + bg-hh-on-ink-chip +
 *   海报阴影（--hh-shadow-poster，B08 先例）。
 * - 数字（票数/名次/进度）：tabular-nums（§2.2，值表无 mono → Manrope 栈，
 *   B08 P010 先例，不自造 mono）。
 * - 指示点：B01 hero-carousel 指示点口径——未选中 8px、选中加宽 pill。
 * - 键盘：全局 window 监听是旧页缺陷，按 B01 口径迁为容器 onKeyDown +
 *   tabIndex（WAI-ARIA 轮播容器，禁全局捕获，C-09）；按键语义零改动。
 */

/** 大屏 chip 玻璃按钮（B08 SubmissionsSlideDeck 控制条语言） */
const HH_STAGE_BTN =
	"rounded-full border-transparent bg-hh-on-ink-chip text-hh-on-ink-label shadow-none hover:bg-hh-on-ink-track hover:text-hh-white";

/** 舞台容器（bg-hh-ink + 大屏页高度先例，B08 SubmissionsSlideDeck） */
const HH_STAGE =
	"h-[calc(100svh-152px)] w-full overflow-hidden bg-hh-ink text-hh-white outline-none lg:h-[calc(100svh-68px)]";

interface Submission {
	id: string;
	name: string;
	description?: string;
	teamLeader?: { name: string };
	teamMembers?: Array<{ name: string }>;
	coverImage?: string;
	rank: number;
	voteCount: number;
}

export default function AwardsCeremonyPage() {
	const router = useRouter();
	const params = useParams();
	const [eventId, setEventId] = useState("");
	const [eventTitle, setEventTitle] = useState("");
	const [topThree, setTopThree] = useState<Submission[]>([]);
	const [currentIndex, setCurrentIndex] = useState(0);
	const [loading, setLoading] = useState(true);
	const [autoPlay, setAutoPlay] = useState(false);
	const [isFullscreen, setIsFullscreen] = useState(false);
	const [showIntro, setShowIntro] = useState(true);

	// Parse params
	useEffect(() => {
		const paramValue = params?.eventId;
		if (typeof paramValue === "string") {
			setEventId(paramValue);
		}
	}, [params]);

	// Fetch top 3 submissions by vote count
	useEffect(() => {
		if (!eventId) return;

		const fetchData = async () => {
			try {
				// Fetch submissions sorted by vote count
				const data = await getEventSubmissions(eventId, {
					sort: "voteCount",
					includeVotes: true,
				});

				if (data) {
					const submissions = data.submissions || [];

					// Sort by vote count (desc), then by createdAt (asc) for tie-breaking
					const sortedSubmissions = submissions.sort(
						(a: any, b: any) => {
							const voteCountDiff =
								(b.voteCount || 0) - (a.voteCount || 0);
							if (voteCountDiff !== 0) return voteCountDiff;
							// If vote counts are equal, earlier submission ranks higher
							return (
								new Date(a.createdAt).getTime() -
								new Date(b.createdAt).getTime()
							);
						},
					);

					// Get exactly top 3 by vote count and assign ranks
					const top3 = sortedSubmissions
						.slice(0, 3)
						.map((sub: any, index: number) => ({
							id: sub.id,
							name: sub.name,
							description: sub.description,
							teamLeader: sub.teamLeader,
							teamMembers: sub.teamMembers,
							coverImage: sub.coverImage,
							rank: index + 1,
							voteCount: sub.voteCount || 0,
						}));

					setTopThree(top3);
					// Start from the last place (3rd place if 3 items, or last item)
					if (top3.length > 0) {
						setCurrentIndex(top3.length - 1);
					}
				}

				// Fetch event title
				const eventResponse = await fetch(`/api/events/${eventId}`);
				if (eventResponse.ok) {
					const eventData = await eventResponse.json();
					setEventTitle(eventData.data?.title || "");
				}
			} catch (error) {
				console.error("Error fetching awards data:", error);
			} finally {
				setLoading(false);
			}
		};

		fetchData();
	}, [eventId]);

	// Auto-play functionality
	useEffect(() => {
		if (!autoPlay || topThree.length === 0 || showIntro) return;

		const interval = setInterval(() => {
			// Go backwards: 3rd -> 2nd -> 1st
			setCurrentIndex((prev) => {
				if (prev <= 0) return topThree.length - 1;
				return prev - 1;
			});
		}, 8000); // Change every 8 seconds

		return () => clearInterval(interval);
	}, [autoPlay, topThree.length, showIntro]);

	// Fullscreen toggle
	const toggleFullscreen = () => {
		if (!document.fullscreenElement) {
			document.documentElement.requestFullscreen();
			setIsFullscreen(true);
		} else {
			document.exitFullscreen();
			setIsFullscreen(false);
		}
	};

	// Keyboard navigation（B01 口径：容器 onKeyDown，禁全局 window 捕获）
	const handleStageKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
		if (showIntro) {
			if (e.key === "Enter" || e.key === " " || e.key === "ArrowRight") {
				setShowIntro(false);
			}
			return;
		}

		if (e.key === "ArrowLeft") {
			// Previous means going to lower rank (higher index)
			// e.g. 1st (0) -> 2nd (1)
			setCurrentIndex((prev) =>
				prev < topThree.length - 1 ? prev + 1 : 0,
			);
		} else if (e.key === "ArrowRight") {
			// Next means going to higher rank (lower index)
			// e.g. 3rd (2) -> 2nd (1)
			setCurrentIndex((prev) =>
				prev > 0 ? prev - 1 : topThree.length - 1,
			);
		} else if (e.key === "f" || e.key === "F") {
			toggleFullscreen();
		} else if (e.key === " ") {
			e.preventDefault();
			setAutoPlay((prev) => !prev);
		}
	};

	const currentWinner = topThree[currentIndex];

	const getAwardName = (rank: number) => {
		switch (rank) {
			case 1:
				return "🥇 人气一等奖";
			case 2:
				return "🥈 人气二等奖";
			case 3:
				return "🥉 人气三等奖";
			default:
				return "🏆 特别奖";
		}
	};

	// Strip HTML tags from description
	const stripHtml = (html?: string) => {
		if (!html) return "";
		return html.replace(/<[^>]*>?/gm, "");
	};

	if (loading) {
		return (
			<div
				className={cn(
					HH_STAGE,
					"flex items-center justify-center bg-hh-ink",
				)}
			>
				<div className="text-center">
					<Trophy className="mx-auto mb-4 size-16 animate-bounce text-hh-primary" />
					<p className="text-xl text-hh-on-ink-muted">加载中...</p>
				</div>
			</div>
		);
	}

	if (topThree.length === 0) {
		return (
			<div
				className={cn(
					HH_STAGE,
					"flex items-center justify-center bg-hh-ink",
				)}
			>
				<div className="text-center text-hh-white">
					<Trophy className="mx-auto mb-4 size-16 text-hh-primary" />
					<p className="mb-4 text-2xl font-bold">暂无获奖数据</p>
					<p className="mb-6 text-hh-on-ink-muted">
						还没有作品获得足够的投票
					</p>
					<Button
						onClick={() => router.back()}
						variant="ghost"
						size="sm"
						className={cn(HH_STAGE_BTN, HH_BTN_SM)}
					>
						<ArrowLeft className="size-4" />
						返回活动
					</Button>
				</div>
			</div>
		);
	}

	return (
		<div
			// biome-ignore lint/a11y/noNoninteractiveTabindex: WAI-ARIA 大屏容器需要可聚焦，键盘翻页只在本容器作用域内生效（C-09 禁全局 window 捕获，B01 口径）
			tabIndex={0}
			aria-roledescription="carousel"
			onKeyDown={handleStageKeyDown}
			className={cn(HH_STAGE, "relative")}
		>
			{/* Control bar（返回/暂停/全屏语义保留） */}
			{!isFullscreen && (
				<div className="relative z-10 flex items-center justify-between gap-2 border-b border-hh-on-ink-chip bg-hh-on-ink-chip px-4 py-2.5">
					<Button
						onClick={() => router.back()}
						variant="ghost"
						size="sm"
						className={cn(HH_STAGE_BTN, HH_BTN_SM)}
					>
						<ArrowLeft className="size-4" />
						返回
					</Button>
					<h1 className="min-w-0 flex-1 truncate text-center text-[15px] font-bold tracking-[-0.01em] text-hh-white">
						{eventTitle} - 人气奖颁奖典礼
					</h1>
					<div className="flex items-center gap-1.5">
						<Button
							onClick={() => setAutoPlay(!autoPlay)}
							variant="ghost"
							size="sm"
							className={cn(HH_STAGE_BTN, HH_BTN_SM)}
							disabled={showIntro}
							aria-label={autoPlay ? "暂停轮播" : "开始轮播"}
						>
							{autoPlay ? (
								<Pause className="size-4" />
							) : (
								<Play className="size-4" />
							)}
						</Button>
						<Button
							onClick={toggleFullscreen}
							variant="ghost"
							size="sm"
							className={cn(HH_STAGE_BTN, HH_BTN_SM)}
							aria-label={isFullscreen ? "退出全屏" : "进入全屏"}
						>
							<Maximize className="size-4" />
						</Button>
					</div>
				</div>
			)}

			{/* Main content */}
			<div className="relative z-10 flex min-h-[calc(100%-57px)] flex-col items-center justify-center overflow-y-auto p-4 sm:p-8">
				<div className="mx-auto w-full max-w-7xl">
					{showIntro ? (
						/* Intro Screen */
						<div className="animate-fade-in space-y-10 text-center sm:space-y-12">
							<div className="space-y-6">
								<div className="relative inline-block">
									<div className="relative z-10 animate-pulse rounded-full border border-hh-on-ink-chip bg-hh-on-ink-chip p-6 sm:p-8">
										<Trophy className="size-16 text-hh-primary sm:size-24" />
									</div>
								</div>

								<div className="space-y-4">
									<h2 className="text-[clamp(32px,5vw,56px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-white">
										颁奖盛典
									</h2>
									<p className="text-[clamp(18px,2.2vw,24px)] leading-[1.4] font-semibold text-hh-primary dark:text-hh-on-ink-muted">
										即将揭晓最终结果
									</p>
								</div>
							</div>

							<div className="pt-2">
								<Button
									onClick={() => setShowIntro(false)}
									size="lg"
									className="h-[46px] bg-none bg-hh-primary px-8 text-lg text-hh-white font-semibold shadow-hh-primary transition-transform hover:scale-[1.03] hover:shadow-[var(--hh-shadow-primary-hover)]"
								>
									<PartyPopper className="size-6" />
									开始揭晓
								</Button>
							</div>

							<p className="mt-6 text-sm text-hh-on-ink-faint dark:text-hh-on-ink-muted">
								按{" "}
								<span className="rounded-[8px] bg-hh-on-ink-chip px-2 py-1 text-hh-on-ink-label">
									空格
								</span>{" "}
								或{" "}
								<span className="rounded-[8px] bg-hh-on-ink-chip px-2 py-1 text-hh-on-ink-label">
									→
								</span>{" "}
								开始
							</p>
						</div>
					) : (
						/* Award Slide */
						<div className="animate-slide-up">
							{/* Award header */}
							<div className="mb-8 space-y-6 text-center sm:mb-12">
								{/* Trophy icon（值表无金银铜：chip 圆 + 橙图标） */}
								<div className="mb-4 flex justify-center">
									<div className="rounded-full border border-hh-on-ink-chip bg-hh-on-ink-chip p-6 transition-transform duration-500 ease-hh hover:scale-105 sm:p-8">
										<Trophy className="size-14 text-hh-primary sm:size-20" />
									</div>
								</div>

								{/* Award name */}
								<div className="space-y-4">
									<Badge className="bg-hh-primary px-5 py-1.5 text-base text-hh-white">
										{getAwardName(currentWinner.rank)}
									</Badge>
									<h2 className="text-[clamp(32px,5vw,56px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-white">
										恭喜获奖！
									</h2>
									<p className="text-[clamp(18px,2.2vw,24px)] leading-[1.4] font-semibold text-hh-on-ink-muted tabular-nums">
										获得 {currentWinner.voteCount} 票
									</p>
								</div>
							</div>

							{/* Winning submission（获奖卡：24px 圆角 + chip 玻璃 + 海报阴影） */}
							<div className="rounded-[24px] border border-hh-on-ink-chip bg-hh-on-ink-chip p-6 shadow-[var(--hh-shadow-poster)] sm:p-8">
								<div className="flex flex-col items-center gap-6 sm:flex-row sm:items-start sm:gap-8">
									{/* Cover image */}
									{currentWinner.coverImage && (
										<div className="shrink-0">
											<div className="size-40 overflow-hidden rounded-[16px] border border-hh-on-ink-chip bg-hh-on-ink-track/60 sm:size-48">
												<Image
													src={
														currentWinner.coverImage
													}
													alt={currentWinner.name}
													width={192}
													height={192}
													className="h-full w-full object-cover"
												/>
											</div>
										</div>
									)}

									{/* Project info */}
									<div className="flex-1 space-y-4 text-center sm:text-left">
										<div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start sm:gap-4">
											<Badge className="bg-hh-primary px-4 py-1.5 text-lg text-hh-white tabular-nums">
												第 {currentWinner.rank} 名
											</Badge>
											<h3 className="text-[clamp(24px,2.6vw,36px)] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-white">
												{currentWinner.name}
											</h3>
										</div>

										{/* Description */}
										{currentWinner.description && (
											<p className="line-clamp-3 text-lg leading-[1.6] text-hh-on-ink-muted sm:text-xl">
												{stripHtml(
													currentWinner.description,
												)}
											</p>
										)}

										{/* Team info */}
										<div className="flex items-start justify-center gap-3 pt-2 text-hh-on-ink-label sm:justify-start">
											<Users className="mt-1 size-6 shrink-0 text-hh-on-ink-faint" />
											<div className="space-y-2">
												{currentWinner.teamLeader && (
													<p className="text-xl">
														<span className="text-hh-on-ink-faint dark:text-hh-on-ink-muted">
															队长：
														</span>
														<span className="font-semibold">
															{
																currentWinner
																	.teamLeader
																	.name
															}
														</span>
													</p>
												)}
												{currentWinner.teamMembers &&
													currentWinner.teamMembers
														.length > 0 && (
														<p className="text-lg">
															<span className="text-hh-on-ink-faint dark:text-hh-on-ink-muted">
																队员：
															</span>
															{currentWinner.teamMembers
																.map(
																	(m) =>
																		m.name,
																)
																.join("、")}
														</p>
													)}
											</div>
										</div>
									</div>
								</div>
							</div>

							{/* Navigation（B01 指示点：选中加宽 pill） */}
							<div className="mt-8 flex flex-col items-center justify-center gap-4 sm:mt-12 sm:flex-row sm:gap-6">
								<Button
									onClick={() =>
										setCurrentIndex((prev) =>
											prev < topThree.length - 1
												? prev + 1
												: 0,
										)
									}
									variant="ghost"
									size="lg"
									className={cn(
										HH_STAGE_BTN,
										"px-6 text-base",
									)}
									aria-label="上一名"
								>
									<ChevronLeft className="size-5" />
									上一名
								</Button>

								<div className="flex items-center gap-2">
									{topThree.map((_, index) => (
										<button
											key={index}
											onClick={() =>
												setCurrentIndex(index)
											}
											aria-label={`第 ${index + 1} 名`}
											className={cn(
												"h-2 rounded-full transition-all",
												index === currentIndex
													? "w-6 bg-hh-white"
													: "w-2 bg-hh-on-ink-track hover:bg-hh-on-ink-chip",
											)}
										/>
									))}
								</div>

								<Button
									onClick={() =>
										setCurrentIndex((prev) =>
											prev > 0
												? prev - 1
												: topThree.length - 1,
										)
									}
									variant="ghost"
									size="lg"
									className={cn(
										HH_STAGE_BTN,
										"px-6 text-base",
									)}
									aria-label="下一名 (更靠前)"
								>
									下一名 (更靠前)
									<ChevronRight className="size-5" />
								</Button>
							</div>

							{/* Progress indicator */}
							<div className="mt-6 text-center sm:mt-8">
								<p className="text-sm text-hh-on-ink-muted tabular-nums">
									{currentIndex + 1} / {topThree.length}
								</p>
								{!isFullscreen && (
									<p className="mt-2 text-xs text-hh-on-ink-faint dark:text-hh-on-ink-muted">
										提示：使用 ← → 切换获奖作品 | 空格键
										切换自动播放 | F 键全屏
									</p>
								)}
							</div>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
