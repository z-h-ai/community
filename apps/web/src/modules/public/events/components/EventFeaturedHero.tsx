"use client";

import { getEventWallClock } from "@/modules/shared/lib/format-event-date";
import { cn } from "@community/lib-shared/utils";
import { CalendarDaysIcon, MapPinIcon } from "@heroicons/react/24/outline";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
	type RegistrationState,
	eventCountLine,
	eventCta,
	eventSubmissionCta,
	stageOf,
	stageTagLabel,
} from "../lib/event-stage";
import { type EventCardEvent, getEventTypeLabel } from "./EventCard";
import {
	HH_DOTS,
	HH_DOTS_BTN,
	HH_DOTS_BTN_ON,
	HH_FEAT,
	HH_FEAT_DESC,
	HH_FEAT_POSTER,
	HH_FEAT_TITLE,
	HH_META_L,
	HH_TL_CTA_GHOST,
	HH_TL_CTA_PRIMARY,
} from "./huahuo-events-list";

const AUTOPLAY_INTERVAL_MS = 5000;

interface EventFeaturedHeroProps {
	/** 推荐选集（调用侧截好 ≤5 条；≤1 条时不轮播不出 dots） */
	events: EventCardEvent[];
	registrationByEvent: Map<string, RegistrationState>;
}

/**
 * 原型 `.card.feat` 推荐大卡 + 海报轮播（5s setInterval、dots 胶囊、
 * fade 切换）：非结束场次按开始时间正序、featured 优先、封顶 5（调用侧）。
 *
 * 无障碍/降级：hover/focus/touch 按住暂停；prefers-reduced-motion 停自动播；
 * 单条候选不挂 timer、不出 dots（原型 feat() 单元素路径）。
 */
export function EventFeaturedHero({
	events,
	registrationByEvent,
}: EventFeaturedHeroProps) {
	const t = useTranslations();
	const locale = useLocale();
	const [index, setIndex] = useState(0);
	const [paused, setPaused] = useState(false);
	const [reducedMotion, setReducedMotion] = useState(false);
	// DEF-PUB-024：海报加载失败回落无图兜底，避免破图（轮播切换活动时重置）。
	// onError 挂载于 hydration 后，SSR 直出首屏海报若在此之前已失败会丢事件，
	// 故 ref 挂载后补查 complete && naturalWidth === 0。
	const posterRef = useRef<HTMLImageElement>(null);
	const [posterFailed, setPosterFailed] = useState(false);

	useEffect(() => {
		const el = posterRef.current;
		if (posterFailed === false && el?.complete && el.naturalWidth === 0) {
			setPosterFailed(true);
		}
	}, [posterFailed, index]);

	useEffect(() => {
		const query = window.matchMedia("(prefers-reduced-motion: reduce)");
		const update = () => setReducedMotion(query.matches);
		update();
		query.addEventListener("change", update);
		return () => query.removeEventListener("change", update);
	}, []);

	const autoplay = events.length > 1 && !paused && !reducedMotion;

	// 轮播切换后重置海报失败态（新活动重新尝试加载）
	useEffect(() => {
		setPosterFailed(false);
	}, [index, events.length]);

	useEffect(() => {
		if (!autoplay) return;
		const timer = window.setInterval(() => {
			setIndex((current) => (current + 1) % events.length);
		}, AUTOPLAY_INTERVAL_MS);
		return () => window.clearInterval(timer);
	}, [autoplay, events.length]);

	const go = useCallback(
		(next: number) => {
			setIndex(((next % events.length) + events.length) % events.length);
		},
		[events.length],
	);

	const event = events[index];
	if (!event) return null;

	const detailHref = `/events/${event.shortId || event.id}`;
	// 直接传 t：eventCta 内部 seatsLeft 文案要带 {n} 插值，单参闭包会丢 vars
	const cta = eventCta(event, registrationByEvent.get(event.id) ?? null, t);
	// GOLD-03 外部投稿入口（推荐 hero）：与时间线/网格同口径判定
	const submissionHref = eventSubmissionCta(
		event,
		registrationByEvent.get(event.id) ?? null,
	)?.href;
	const clock = getEventWallClock(event.startTime);
	const venue = event.isOnline
		? t("events.onlineEvent")
		: event.address || t("events.addressTBD");
	const dateText =
		locale === "zh"
			? `${clock.year}年${clock.month}月${clock.day}日`
			: `${clock.year}-${String(clock.month).padStart(2, "0")}-${String(clock.day).padStart(2, "0")}`;
	const poster = event.coverImage || event.photos?.[0]?.imageUrl;
	// 原型 hero 描述用短描述；richContent 是 HTML 不能直接放 <p>，截断纯文本兜底
	const description =
		event.shortDescription ||
		(event.description
			? event.description.replace(/<[^>]*>/g, "").slice(0, 80)
			: "");

	return (
		<div
			data-testid="event-featured-hero"
			className={HH_FEAT}
			onMouseEnter={() => setPaused(true)}
			onMouseLeave={() => setPaused(false)}
			onFocus={() => setPaused(true)}
			onBlur={() => setPaused(false)}
			onTouchStart={() => setPaused(true)}
		>
			{/* 海报列（投影 0 14px 32px） */}
			<Link
				href={detailHref}
				tabIndex={-1}
				aria-label={event.title}
				// 值表 §8：海报移动 4:3、≥901px 3:4（.tl .poster 口径）；absolute img 依赖容器 aspect 撑高
				className={cn(
					HH_FEAT_POSTER,
					"block aspect-[4/3] lg:aspect-[3/4]",
				)}
			>
				{poster && !posterFailed ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						key={event.id}
						ref={posterRef}
						src={poster}
						alt=""
						onError={() => setPosterFailed(true)}
						className="absolute inset-0 h-full w-full object-cover"
					/>
				) : (
					<span
						aria-hidden="true"
						className="absolute inset-0 bg-hh-paper"
					>
						<span
							aria-hidden="true"
							className="absolute top-[-26%] right-[-14%] block aspect-square w-[64%] rounded-full bg-hh-orange-soft"
						/>
					</span>
				)}
			</Link>

			{/* 内容列：tags + 标题 + meta + CTA 行 + dots */}
			<div className="min-w-0">
				<div className="mb-2.5 flex flex-wrap items-center gap-1.5">
					<span
						className={cn(
							"inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
							stageOf(event) === "result"
								? "bg-hh-fill text-hh-muted"
								: "bg-hh-orange-soft text-hh-orange-d",
						)}
					>
						{stageTagLabel(stageOf(event), (key) => t(key))}
					</span>
					<span className="inline-flex h-6 shrink-0 items-center rounded-full bg-hh-fill px-2.5 text-xs font-semibold whitespace-nowrap text-hh-muted">
						{getEventTypeLabel(event.type, (key) => t(key))}
					</span>
				</div>

				<h2 className={HH_FEAT_TITLE}>
					<Link href={detailHref} className="outline-none">
						{event.title}
					</Link>
				</h2>

				<p
					className={cn(
						HH_META_L,
						"mt-1.5 flex flex-wrap items-center gap-x-1.5",
					)}
				>
					<CalendarDaysIcon
						aria-hidden="true"
						className="h-3.5 w-3.5"
					/>
					{dateText}
					<span aria-hidden="true">·</span>
					<MapPinIcon aria-hidden="true" className="h-3.5 w-3.5" />
					<span className="truncate">{venue}</span>
					<span aria-hidden="true">·</span>
					{eventCountLine(event, t)}
				</p>

				<p className={HH_FEAT_DESC}>{description}</p>

				<div className="mt-4 flex flex-wrap items-center gap-2">
					{submissionHref ? (
						<Link
							href={submissionHref}
							className={HH_TL_CTA_PRIMARY}
						>
							{t("events.list.cta.submitWork")}
						</Link>
					) : null}
					<Link
						href={cta.href}
						className={
							cta.variant === "primary"
								? HH_TL_CTA_PRIMARY
								: HH_TL_CTA_GHOST
						}
					>
						{cta.label}
					</Link>
					<Link href={detailHref} className={HH_TL_CTA_GHOST}>
						{t("events.list.cta.details")}
					</Link>
				</div>

				{events.length > 1 ? (
					<div
						className={HH_DOTS}
						role="tablist"
						aria-label={t("events.list.featuredLabel")}
					>
						{events.map((candidate, dotIndex) => (
							<button
								key={candidate.id}
								type="button"
								role="tab"
								aria-selected={dotIndex === index}
								aria-label={t("events.list.featuredDot", {
									n: dotIndex + 1,
								})}
								onClick={() => go(dotIndex)}
								className={cn(
									HH_DOTS_BTN,
									dotIndex === index && HH_DOTS_BTN_ON,
								)}
							/>
						))}
					</div>
				) : null}
			</div>
		</div>
	);
}
