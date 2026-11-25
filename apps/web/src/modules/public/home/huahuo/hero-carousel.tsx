"use client";

import { cn } from "@community/lib-shared/utils";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/solid";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import type { HomeCopy } from "./home-copy";
import type {
	HomeEventItem,
	HomeFeaturedSubmission,
	HomeIdentitySample,
	HomeOrganizationSample,
	HomeWall,
} from "./load-home-data";

/**
 * P070 首屏轮播 · IMPL-R1-01 任务 1（HOME-01 四种责任帧）
 *
 * 帧：①社群介绍与加入入口（恒在）②近期活动与活动入口（依赖近期活动数据）
 * ③投稿举例（依赖作品墙/精选投稿）④成员/组织与参与入口（依赖成员或组织数据）。
 * 数据缺失的帧整帧收起（HOME-01：empty 场景不把 undefined 送入详情路由）。
 *
 * 视觉（值表 §10.8）：容器圆角 28px、overflow hidden；.slide 移动 min-height 470px
 * padding 28px 22px 70px、桌面 440px / 48px、grid `1fr auto` gap 40px；四种帧底
 * s-paper / s-ink→paper / s-orange / s-white（用户裁决 2026-11-20：s-ink 纸色化）；
 * on-orange-muted；指示器 `.dot2` 22×4px；箭头 40×40 圆、白 90% 底。
 *
 * 交互（RWD-04 / d-conflicts C-09）：自动 6s，悬停/焦点/触摸暂停；
 * prefers-reduced-motion 不自动播；左右方向键只在本容器持有焦点时生效
 * （ onKeyDown 挂容器，禁止全局 window 捕获）。
 */

const AUTOPLAY_MS = 6000;

const BTN_BASE = cn(
	"inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,background-color] duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
	"active:scale-[0.97]",
);

const BTN_VARIANTS = {
	primary:
		"bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
	ghost: "bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
	ink: "bg-hh-ink text-hh-white hover:bg-hh-ink-2",
	light: "bg-hh-white text-hh-ink shadow-hh hover:shadow-hh-lg",
	line: "bg-transparent text-inherit shadow-[inset_0_0_0_1.5px_currentColor]",
} as const;

type SlideButtonVariant = keyof typeof BTN_VARIANTS;

function SlideActions({
	actions,
}: {
	actions: Array<{
		label: string;
		href: string;
		variant: SlideButtonVariant;
		testId?: string;
	}>;
}) {
	return (
		<div className="flex flex-wrap gap-2.5">
			{actions.map((action) => (
				<Link
					key={action.href + action.label}
					href={action.href}
					data-testid={action.testId}
					className={cn(BTN_BASE, BTN_VARIANTS[action.variant])}
				>
					{action.label}
				</Link>
			))}
		</div>
	);
}

function Kicker({
	children,
	className,
}: {
	children: React.ReactNode;
	className?: string;
}) {
	return (
		<p
			className={cn(
				"text-xs font-bold tracking-[0.14em] uppercase",
				className,
			)}
		>
			{children}
		</p>
	);
}

/** 封面位（海报/mini/自动底），缺失时用花火色底 + 装饰形（值表 §10.2 .cover.auto） */
function CoverTile({
	src,
	alt,
	label,
	sub,
	className,
	tintIndex = 0,
}: {
	src: string | null;
	alt: string;
	label?: string;
	sub?: string;
	className?: string;
	tintIndex?: number;
}) {
	const tints = [
		{ bg: "bg-hh-fill", title: "text-hh-ink", shape: "bg-hh-primary" },
		{
			bg: "bg-hh-primary",
			title: "text-hh-white",
			shape: "bg-hh-white/30",
		},
		{ bg: "bg-hh-paper", title: "text-hh-ink", shape: "bg-hh-ink" },
		{
			bg: "bg-hh-orange-soft",
			title: "text-hh-orange-d",
			shape: "bg-hh-primary",
		},
	] as const;
	const tint = tints[Math.abs(tintIndex) % tints.length];

	// DEF-PUB-024：有图分支加载失败时回落色底兜底，避免破图。
	// 仅靠 onError 会漏掉 hydration 前已失败的 img（SSR 直出首屏图片先于
	// React 事件挂载失败），故挂载后补查 complete && naturalWidth === 0。
	const imgRef = useRef<HTMLImageElement>(null);
	const [imgFailed, setImgFailed] = useState(false);
	useEffect(() => {
		const el = imgRef.current;
		if (el?.complete && el.naturalWidth === 0) setImgFailed(true);
	}, []);

	const showImg = src && !imgFailed;

	if (showImg) {
		return (
			<div
				className={cn(
					"relative overflow-hidden rounded-[16px] bg-hh-fill",
					className,
				)}
			>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					ref={imgRef}
					src={src}
					alt={alt}
					onError={() => setImgFailed(true)}
					className="absolute inset-0 h-full w-full object-cover"
				/>
			</div>
		);
	}

	return (
		<div
			className={cn(
				"relative flex flex-col justify-end overflow-hidden rounded-[16px] p-3",
				tint.bg,
				tint.title,
				className,
			)}
		>
			<span
				aria-hidden="true"
				className={cn(
					"absolute top-[-24%] right-[-14%] aspect-square w-[62%] rounded-full",
					tint.shape,
				)}
			/>
			{label ? (
				<span className="relative z-[1] text-[10px] font-bold tracking-[0.12em] opacity-70">
					{label}
				</span>
			) : null}
			<span className="relative z-[1] mt-0.5 line-clamp-2 text-[13px] leading-[1.3] font-extrabold tracking-[-0.02em]">
				{sub}
			</span>
		</div>
	);
}

function Avatar({
	name,
	image,
	className,
}: {
	name: string;
	image: string | null;
	className?: string;
}) {
	return image ? (
		// eslint-disable-next-line @next/next/no-img-element
		<img
			src={image}
			alt={name}
			title={name}
			className={cn("rounded-full object-cover", className)}
		/>
	) : (
		<span
			title={name}
			className={cn(
				"flex items-center justify-center rounded-full bg-hh-fill text-hh-ink",
				className,
			)}
		>
			{name.slice(0, 1)}
		</span>
	);
}

/**
 * 花火 spark 水印（reference assets/spark-light.svg 的内联 12 芒简化版）：
 * 放射芒用同一 userSpaceOnUse 径向渐变（中心透明 → 芒尖实色）表达「根部渐隐」，
 * 中心保留墨色四角星。纯确定性几何（无随机、无时钟），SSR 稳定。
 */
function SparkMark({ className }: { className?: string }) {
	const rays = Array.from({ length: 12 }, (_, k) => {
		const angle = (k * Math.PI) / 6;
		const dx = Math.cos(angle);
		const dy = Math.sin(angle);
		const px = -dy;
		const py = dx;
		const point = (radius: number, halfWidth: number, side: number) =>
			`${(256 + dx * radius + px * halfWidth * side).toFixed(1)},${(256 + dy * radius + py * halfWidth * side).toFixed(1)}`;
		return `M${point(84, 6.5, 1)} L${point(205, 9.5, 1)} L${point(205, 9.5, -1)} L${point(84, 6.5, -1)} Z`;
	});
	const dots = Array.from({ length: 8 }, (_, k) => {
		const angle = ((k * 45 + 22) * Math.PI) / 180;
		const color = ["#C46246", "#E18D69", "#EDAF86"][k % 3];
		return { angle, color };
	});

	return (
		<svg
			viewBox="0 0 512 512"
			aria-hidden="true"
			focusable="false"
			className={className}
		>
			<defs>
				<radialGradient
					cx="256"
					cy="256"
					r="215"
					gradientUnits="userSpaceOnUse"
					id="hh-spark-deep"
				>
					<stop offset="0" stopColor="#B45238" stopOpacity="0" />
					<stop
						offset="0.55"
						stopColor="#B45238"
						stopOpacity="0.55"
					/>
					<stop offset="1" stopColor="#B45238" />
				</radialGradient>
				<radialGradient
					cx="256"
					cy="256"
					r="215"
					gradientUnits="userSpaceOnUse"
					id="hh-spark-light"
				>
					<stop offset="0" stopColor="#DF8664" stopOpacity="0" />
					<stop
						offset="0.55"
						stopColor="#DF8664"
						stopOpacity="0.55"
					/>
					<stop offset="1" stopColor="#DF8664" />
				</radialGradient>
			</defs>
			{rays.map((d, k) => (
				<path
					key={d.slice(0, 24)}
					d={d}
					fill={
						k % 2 ? "url(#hh-spark-light)" : "url(#hh-spark-deep)"
					}
				/>
			))}
			{dots.map(({ angle, color }, k) => (
				<circle
					key={`${color}-${k}`}
					cx={(256 + Math.cos(angle) * 242).toFixed(1)}
					cy={(256 + Math.sin(angle) * 242).toFixed(1)}
					r={k % 3 === 0 ? 7 : 5}
					fill={color}
					opacity="0.7"
				/>
			))}
			<path
				d="M256,216 Q262,250 296,256 Q262,262 256,296 Q250,262 216,256 Q250,250 256,216Z"
				fill="var(--hh-ink)"
			/>
		</svg>
	);
}

interface SlideSpec {
	key: string;
	/** 帧底（值表 §10.8 s-paper/s-ink/s-orange/s-white） */
	tone: "paper" | "ink" | "orange" | "white";
	mutedClass: string;
	kickerClass: string;
	content: React.ReactNode;
	/** 帧级装饰（spark 水印等，绝对定位于 section 内、不占栅格） */
	watermark?: React.ReactNode;
}

/** 指示器随帧 tone 切色（reference index.html:119 `['var(--ink)','#fff','#fff','var(--ink)']`） */
const CNAV_COLOR: Record<SlideSpec["tone"], string> = {
	paper: "var(--hh-ink)",
	/* s-ink 帧纸色化后指示器同纸色帧（深色） */
	ink: "var(--hh-ink)",
	orange: "#ffffff",
	white: "var(--hh-ink)",
};

export function HeroCarousel({
	recentEvents,
	wall,
	featured,
	members,
	organizations,
	copy,
}: {
	recentEvents: HomeEventItem[];
	wall: HomeWall | null;
	featured: HomeFeaturedSubmission | null;
	members: HomeIdentitySample[];
	organizations: HomeOrganizationSample[];
	copy: HomeCopy;
}) {
	const t = useTranslations("hero");
	/** 词表模板填充（`{n}`/`{total}`）——函数不可跨 RSC 边界，模板数据化 */
	const slideLabel = useCallback(
		(tpl: string, vars: Record<string, number>) =>
			tpl.replace(/\{(\w+)\}/g, (_, key: string) =>
				key in vars ? String(vars[key]) : `{${key}}`,
			),
		[],
	);
	const trackRef = useRef<HTMLDivElement>(null);
	const [index, setIndex] = useState(0);
	const indexRef = useRef(0);
	const [paused, setPaused] = useState(false);
	const [reducedMotion, setReducedMotion] = useState(false);

	useEffect(() => {
		const query = window.matchMedia("(prefers-reduced-motion: reduce)");
		const update = () => setReducedMotion(query.matches);
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);

	const go = useCallback((next: number) => {
		const track = trackRef.current;
		const total = track?.children.length ?? 0;
		if (total === 0) return;
		const target = ((next % total) + total) % total;
		indexRef.current = target;
		setIndex(target);
		track?.scrollTo({
			left: target * (track?.clientWidth ?? 0),
			behavior: "smooth",
		});
	}, []);

	const autoplay = !paused && !reducedMotion;

	useEffect(() => {
		if (!autoplay) return;
		const timer = window.setInterval(() => {
			go(indexRef.current + 1);
		}, AUTOPLAY_MS);
		return () => window.clearInterval(timer);
	}, [autoplay, go]);

	/** 手势拖动 track 时同步指示器（scroll-snap 落点） */
	const handleTrackScroll = () => {
		const track = trackRef.current;
		if (!track || track.clientWidth === 0) return;
		const target = Math.round(track.scrollLeft / track.clientWidth);
		if (target !== indexRef.current && target >= 0) {
			indexRef.current = target;
			setIndex(target);
		}
	};

	const primaryEvent = recentEvents[0] ?? null;
	const wallItems = wall?.items ?? [];
	const miniItems = wallItems.slice(0, 3);
	const hasMembersSlide = members.length > 0 || organizations.length > 0;

	const slides: SlideSpec[] = [];

	// 帧 1：社群介绍与加入入口（恒在，不依赖实体）
	slides.push({
		key: "intro",
		tone: "paper",
		mutedClass: "text-hh-muted",
		kickerClass: "text-hh-orange",
		// spark 水印（值表 §10.8 `.slide .spark-bg`：桌面 420px / right -80 / bottom -150 / .9；
		// s-paper 移动 180px / right -50 / bottom -60 / .5 —— reference style.css:306,395）
		watermark: (
			<SparkMark className="pointer-events-none absolute right-[-80px] bottom-[-150px] w-[420px] opacity-90 max-lg:right-[-50px] max-lg:bottom-[-60px] max-lg:w-[180px] max-lg:opacity-50" />
		),
		content: (
			<div className="grid items-center gap-[22px] lg:grid-cols-[1fr_auto] lg:gap-10">
				<div>
					<Kicker className="text-hh-orange">
						{t("v2.communityTag")}
					</Kicker>
					{/* 双层 hero-title（值表 §2.2 index.html:84-85）：首行 EN 档
						clamp(40px,5.4vw,68px)、次行 CN 档 clamp(24px,3vw,36px) */}
					<h1 className="mt-2 text-hh-ink">
						<span className="block text-[clamp(40px,5.4vw,68px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
							{t("v2.titlePart1")}
						</span>
						<span className="mt-1 block text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
							{t("v2.titlePart2")}
						</span>
					</h1>
					<p
						className={cn(
							"mt-4 mb-6 max-w-[480px] text-sm lg:text-[15px]",
							"text-hh-muted",
						)}
					>
						{t("v2.subtitle1")} {t("v2.subtitle2")}
					</p>
					<SlideActions
						actions={[
							{
								label: t("v2.primaryCta"),
								href: "/auth/login",
								variant: "primary",
							},
							{
								label: t("v2.secondaryCta"),
								href: "#why",
								variant: "ghost",
							},
						]}
					/>
				</div>
			</div>
		),
	});

	// 帧 2：近期活动与活动入口（依赖近期活动实体）
	if (primaryEvent) {
		slides.push({
			key: "recent",
			tone: "ink",
			mutedClass: "text-hh-muted",
			kickerClass: "text-hh-orange",
			content: (
				<div className="grid items-center gap-[22px] lg:grid-cols-[1fr_auto] lg:gap-10">
					<div>
						<div className="mb-3.5 flex flex-wrap gap-1.5">
							<span className="inline-flex h-6 items-center rounded-full bg-hh-primary px-2.5 text-xs font-semibold text-hh-white">
								{copy.kickerRecent}
								{primaryEvent.isEnded
									? ` · ${copy.endedLabel}`
									: ` · ${copy.registeredLabel}`}
							</span>
							<span className="inline-flex h-6 items-center rounded-full bg-hh-fill px-2.5 text-xs font-semibold text-hh-ink">
								{primaryEvent.typeLabel}
							</span>
						</div>
						<h2 className="mb-3 text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink">
							{primaryEvent.title}
						</h2>
						<p className={cn("mb-4 text-sm", "text-hh-muted")}>
							{primaryEvent.startLabel}
							{primaryEvent.venue
								? ` · ${primaryEvent.venue}`
								: ""}
							{primaryEvent.hostName
								? ` · ${primaryEvent.hostName}`
								: ""}
						</p>
						{/* 值表 §10.6 s-ink 报名面（GAP-07）：深底进度条（槽
							--hh-on-ink-progress、填充橙）+「已有 N 人报名 · 还剩 M 个名额」；
							名额未配置（capacity null）时只出报名数行，不造数据 */}
						{primaryEvent.registeredCount !== null && (
							<div className="mb-4 max-w-[380px]">
								<div className="h-1.5 overflow-hidden rounded-full bg-hh-fill">
									<i
										className="block h-full rounded-full bg-hh-primary transition-[width] duration-[600ms] ease-hh"
										style={{
											width:
												primaryEvent.capacity &&
												primaryEvent.capacity > 0
													? `${Math.min(100, Math.round((primaryEvent.registeredCount / primaryEvent.capacity) * 100))}%`
													: "0%",
										}}
									/>
								</div>
								<p className="mt-2 text-[13px] text-hh-muted">
									已有 {primaryEvent.registeredCount} 人报名
									{primaryEvent.capacity &&
									primaryEvent.capacity >
										primaryEvent.registeredCount
										? ` · 还剩 ${primaryEvent.capacity - primaryEvent.registeredCount} 个名额`
										: ""}
								</p>
							</div>
						)}
						<SlideActions
							actions={[
								{
									label:
										primaryEvent.myRegistration ===
										"APPROVED"
											? "✓ 已确认"
											: copy.recentCta,
									href: primaryEvent.href,
									variant:
										primaryEvent.myRegistration ===
										"APPROVED"
											? "light"
											: "primary",
								},
								{
									label: copy.allEventsCta,
									href: "/events",
									variant: "line",
								},
							]}
						/>
					</div>
					<div className="order-first lg:order-none">
						<CoverTile
							src={primaryEvent.coverImage}
							alt={primaryEvent.title}
							label={copy.kickerRecent}
							sub={primaryEvent.title}
							className="aspect-[3/2] w-[150px] shadow-[var(--hh-shadow-poster)] lg:aspect-[4/3] lg:w-[220px]"
						/>
					</div>
				</div>
			),
		});
	}

	// 帧 3：投稿举例（依赖作品墙/精选投稿实体）
	if (featured && miniItems.length > 0 && wall) {
		slides.push({
			key: "works",
			tone: "orange",
			mutedClass: "text-hh-on-orange-muted",
			kickerClass: "text-hh-white/80",
			content: (
				<div className="grid items-center gap-[22px] lg:grid-cols-[1fr_auto] lg:gap-10">
					<div>
						<Kicker className="text-hh-white/80">
							{copy.kickerWall}
						</Kicker>
						<h2 className="mt-2 mb-3 text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-white">
							{featured.eventTitle}
						</h2>
						<p
							className={cn(
								"mb-5 max-w-[380px] text-sm",
								"text-hh-on-orange-muted",
							)}
						>
							{featured.title}
						</p>
						<SlideActions
							actions={[
								{
									label: copy.wallCta,
									href: `${wall.eventHref}/submissions`,
									variant: "light",
								},
								{
									label: copy.orgsCta,
									href: "/orgs",
									variant: "line",
								},
							]}
						/>
					</div>
					<div className="order-first grid grid-cols-3 gap-2 lg:order-none lg:gap-3">
						{miniItems.map((item, itemIndex) => (
							<Link
								key={item.id}
								href={item.href}
								aria-label={item.title}
								className={cn(
									"block outline-none focus-visible:ring-[3px] focus-visible:ring-hh-white/60",
									itemIndex === 1 &&
										"max-lg:translate-y-0 lg:-translate-y-[18px]",
								)}
							>
								<CoverTile
									src={item.coverImage}
									alt={item.title}
									label={wall.eventLabel ?? ""}
									sub={item.title}
									tintIndex={itemIndex}
									className="aspect-[3/4] w-full shadow-[var(--hh-shadow-poster-mini)]"
								/>
							</Link>
						))}
					</div>
				</div>
			),
		});
	}

	// 帧 4：成员/组织与参与入口（依赖成员或组织实体）
	if (hasMembersSlide) {
		slides.push({
			key: "members",
			tone: "white",
			mutedClass: "text-hh-muted",
			kickerClass: "text-hh-orange",
			content: (
				<div className="grid items-center gap-[22px] lg:grid-cols-[1fr_auto] lg:gap-10">
					<div>
						<Kicker className="text-hh-orange">
							{copy.kickerMembers}
						</Kicker>
						<h2 className="mt-2 mb-3 text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink">
							{organizations[0]?.name ?? copy.kickerMembers}
						</h2>
						<p
							className={cn(
								"mb-5 max-w-[380px] text-sm",
								"text-hh-muted",
							)}
						>
							{members
								.slice(0, 4)
								.map((member) => member.name)
								.join(" · ")}
						</p>
						<SlideActions
							actions={[
								{
									label: copy.membersCta,
									href: primaryEvent?.href ?? "/events",
									variant: "ink",
								},
								{
									label: copy.orgsCta,
									href: organizations[0]
										? `/orgs/${organizations[0].slug}`
										: "/orgs",
									variant: "ghost",
								},
							]}
						/>
					</div>
					{/* 值表 §7 faces2：桌面 repeat(4,54px) gap10、移动 repeat(6,1fr) 44px 且换到上文（GAP-08） */}
					<div className="order-first grid grid-cols-6 gap-2.5 lg:order-none lg:grid-cols-[repeat(4,54px)]">
						{members.slice(0, 12).map((member, memberIndex) => (
							<Avatar
								key={`${member.name}-${memberIndex}`}
								name={member.name}
								image={member.image}
								className={cn(
									"size-11 text-base font-bold lg:size-[54px] lg:text-xl",
									memberIndex % 3 === 0 &&
										"bg-hh-ink text-hh-white",
									memberIndex % 3 === 1 &&
										"bg-hh-primary text-hh-white",
									memberIndex % 3 === 2 &&
										"bg-hh-paper text-hh-ink",
								)}
							/>
						))}
					</div>
				</div>
			),
		});
	}

	const toneClass = {
		paper: "bg-hh-paper",
		/* 用户裁决（2026-11-20）：原版 s-ink 暖黑改暖纸色，全站无黑块 */
		ink: "bg-hh-paper",
		orange: "bg-hh-primary",
		white: "bg-hh-surface",
	} as const;

	/** 指示器当前帧颜色（槽固定 --hh-track-cnav，填充 currentColor） */
	const cnavColor = CNAV_COLOR[slides[index]?.tone ?? "paper"];

	const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
		if (event.key === "ArrowLeft") {
			event.preventDefault();
			go(index - 1);
		} else if (event.key === "ArrowRight") {
			event.preventDefault();
			go(index + 1);
		}
	};

	return (
		<div
			aria-roledescription="carousel"
			className="relative overflow-hidden rounded-[28px]"
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocus={() => setPaused(true)}
			onBlur={() => setPaused(false)}
			onTouchStart={() => setPaused(true)}
			onKeyDown={handleKeyDown}
		>
			<div
				ref={trackRef}
				onScroll={handleTrackScroll}
				className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
			>
				{slides.map((slide, slideIndex) => (
					<section
						key={slide.key}
						aria-label={slideLabel(copy.slideLabels.slideOf, {
							n: slideIndex + 1,
							total: slides.length,
						})}
						className={cn(
							"relative min-w-full snap-start",
							"min-h-[520px] px-[22px] pt-7 pb-[70px] lg:min-h-[440px] lg:px-12 lg:pt-12 lg:pb-12",
							toneClass[slide.tone],
						)}
					>
						{slide.watermark}
						{slide.content}
					</section>
				))}
			</div>

			{/* 指示器（值表 §10.8 `.cnav .dot2`：22×4px 圆角槽 + 内部 i 用 `prog 6s linear`
				从 0 宽涨满；暂停/reduced-motion 时 animation-play-state paused；
				指示器颜色随帧 tone 切 ink/#fff —— reference index.html:119 mark()） */}
			<div
				className="absolute bottom-[26px] left-[22px] z-[3] flex items-center gap-2 lg:bottom-6 lg:left-12"
				style={{ color: cnavColor }}
			>
				{slides.map((slide, slideIndex) => {
					const active = slideIndex === index;
					return (
						<button
							key={slide.key}
							type="button"
							aria-label={slideLabel(copy.slideLabels.goTo, {
								n: slideIndex + 1,
							})}
							aria-current={active}
							onClick={() => go(slideIndex)}
							className="relative h-1 w-[22px] overflow-hidden rounded-[4px] outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
							style={{ background: "var(--hh-track-cnav)" }}
						>
							<i
								/* key 随当前帧重挂 → 动画重置（reference `void offsetWidth` 重排技巧）。
								 * MAJOR 返工：进度动画改 animate-prog utility（@theme --animate-prog），
								 * 仅暂停态用内联 animation-play-state 覆写。 */
								key={active ? `prog-${index}` : "idle"}
								className={cn(
									"absolute inset-y-0 left-0 block w-0 rounded-[4px] bg-current",
									active && "animate-prog",
								)}
								style={
									active && !autoplay
										? { animationPlayState: "paused" }
										: undefined
								}
							/>
						</button>
					);
				})}
			</div>

			{/* 箭头（值表 §10.8 `.carrows`：右下定位 lg right 24 / bottom 18、40×40 圆白 90% 底；
				移动 36×36、right 14 / bottom 14 可见 —— reference style.css:372） */}
			<div className="absolute right-3.5 bottom-3.5 z-[3] flex items-center gap-2 lg:right-6 lg:bottom-[18px]">
				<button
					type="button"
					aria-label={copy.slideLabels.prev}
					onClick={() => go(index - 1)}
					className="flex size-9 items-center justify-center rounded-full bg-hh-glass-arrow text-lg text-hh-ink shadow-hh outline-none transition-transform duration-200 ease-hh hover:scale-[1.06] focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 lg:size-10"
				>
					<ChevronLeftIcon className="size-4" />
				</button>
				<button
					type="button"
					aria-label={copy.slideLabels.next}
					onClick={() => go(index + 1)}
					className="flex size-9 items-center justify-center rounded-full bg-hh-glass-arrow text-lg text-hh-ink shadow-hh outline-none transition-transform duration-200 ease-hh hover:scale-[1.06] focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 lg:size-10"
				>
					<ChevronRightIcon className="size-4" />
				</button>
			</div>
		</div>
	);
}
