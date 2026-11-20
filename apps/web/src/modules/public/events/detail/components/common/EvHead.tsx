"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { Badge } from "@community/ui/ui/badge";

import {
	stageOf,
	stageTagLabel,
} from "@/modules/public/events/lib/event-stage";
import {
	formatEventDateLong,
	formatEventTime,
} from "@/modules/shared/lib/format-event-date";
import { HH_TAG } from "../../hh-style";
import type { EventData } from "../types";

/**
 * 详情页深色头（值表 §10.2 `.evhead`，style.css:329-334/390）：
 * ink 底 28px 圆角 padding 40px、grid `1fr 220px`、hero-title
 * `clamp(32px,4.2vw,48px)`、kicker、meta 4 列（dt 12px on-ink-faint /
 * dd en 16px 700）、海报 rotate(2deg) + `0 20px 44px rgba(0,0,0,.5)`、
 * spark 水印 300px right-230 top--150 opacity .18（§12 最终值，全端生效）。
 */
export function EvHead({
	event,
	locale,
	participantCount,
}: {
	event: EventData;
	locale: string;
	participantCount: number;
}) {
	const t = useTranslations();
	const formatLocale = locale.startsWith("zh") ? "zh" : "en";
	const isSameEventDay =
		new Date(event.startTime).toDateString() ===
		new Date(event.endTime).toDateString();
	const dateText = formatEventDateLong(event.startTime, formatLocale);
	const timeText = isSameEventDay
		? `${formatEventTime(event.startTime, formatLocale)} - ${formatEventTime(event.endTime, formatLocale)}`
		: `${formatEventDateLong(event.endTime, formatLocale)} ${formatEventTime(event.endTime, formatLocale)}`;
	const placeText = event.isOnline
		? "线上活动"
		: event.address?.trim() || "地点待定";
	const tags = event.tags ?? [];

	// 深底标签覆盖（style.css:331-332 `.evhead .tag`）与阶段 hot 标签
	const tagOnInk = `${HH_TAG} !bg-hh-on-ink-chip !text-hh-on-ink-label`;
	const tagHotOnInk = `${HH_TAG} !bg-hh-orange !text-hh-white`;
	const stage = stageOf({
		status: event.status,
		startTime: event.startTime,
		endTime: event.endTime,
		registrationOpen: event.registrationOpen,
		registrationDeadline: event.registrationDeadline ?? null,
		maxAttendees: event.maxAttendees ?? null,
		_count: { registrations: (event.registrations ?? []).length },
	});

	return (
		<section
			className="relative overflow-hidden rounded-[28px] bg-hh-ink p-[26px] text-hh-white lg:grid lg:grid-cols-[1fr_220px] lg:items-center lg:gap-9 lg:p-10"
			data-testid="event-evhead"
		>
			{/* spark 水印（T-EVENTS-V31-01：lucide SparklesIcon → /spark-light.svg 真资产，
				统一全站水印口径；写法对齐 u/[username] HH_HERO_SPARK 先例）：
				style.css:390 最终值 300px / right 230 / top -150 / opacity .18 不变 */}
			<img
				src="/spark-light.svg"
				alt=""
				aria-hidden="true"
				className="pointer-events-none absolute top-[-150px] right-[230px] h-[300px] w-[300px] opacity-[0.18]"
			/>

			<div className="relative min-w-0">
				<Link
					href="/events"
					className="text-[13px] text-hh-on-ink-muted transition-colors hover:text-hh-white"
				>
					← 全部活动
				</Link>

				{/* kicker（§2.2）：12px/700/.14em uppercase en 橙 */}
				<p className="mt-[18px] mb-2 font-brand text-[12px] font-bold tracking-[0.14em] text-hh-orange uppercase">
					Community Event
				</p>

				{/* hero-title（§2.2 style.css:28）：clamp(32px,4.2vw,48px) / 800 / 1.15 / -.02em */}
				<h1
					className="mb-4 font-brand text-[clamp(32px,4.2vw,48px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-white"
					title={event.title}
				>
					{event.title}
				</h1>

				<div className="mb-6 flex flex-wrap items-center gap-1.5">
					<Badge className={tagHotOnInk}>
						{stageTagLabel(stage, (key) => t(key))}
					</Badge>
					<Badge className={tagOnInk}>{event.type}</Badge>
					{tags.map((tag) => (
						<Badge key={tag} className={tagOnInk}>
							{tag}
						</Badge>
					))}
				</div>

				{/* meta 4 列（§2.2 style.css:91-93）：dt 12px on-ink-faint / dd en 16px 700；移动 2 列 */}
				<dl className="grid grid-cols-2 gap-x-7 gap-y-3 lg:grid-cols-4">
					<div className="min-w-0">
						<dt className="text-xs text-hh-on-ink-faint">日期</dt>
						<dd className="font-brand text-base font-bold">
							{dateText}
						</dd>
					</div>
					<div className="min-w-0">
						<dt className="text-xs text-hh-on-ink-faint">时间</dt>
						<dd className="font-brand text-base font-bold">
							{timeText}
						</dd>
					</div>
					<div className="min-w-0">
						<dt className="text-xs text-hh-on-ink-faint">报名</dt>
						<dd className="font-brand text-base font-bold">
							{participantCount}
							{typeof event.maxAttendees === "number" ? (
								<span className="text-sm text-hh-on-ink-muted">
									{" "}
									/ {event.maxAttendees}
								</span>
							) : null}
						</dd>
					</div>
					<div className="min-w-0">
						<dt className="text-xs text-hh-on-ink-faint">地点</dt>
						<dd className="max-w-[260px] text-sm leading-[1.6] font-medium">
							{placeText}
						</dd>
					</div>
				</dl>
			</div>

			{/* 海报列（style.css:333）：rotate(2deg) + 0 20px 44px rgba(0,0,0,.5) */}
			<div className="relative mt-6 lg:mt-0">
				{event.coverImage ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={event.coverImage}
						alt={event.title}
						className="aspect-[3/4] w-full rotate-2 rounded-[16px] object-cover shadow-[var(--hh-shadow-poster-head)]"
					/>
				) : (
					<div
						aria-hidden="true"
						className="relative aspect-[3/4] w-full rotate-2 overflow-hidden rounded-[16px] bg-hh-paper shadow-[var(--hh-shadow-poster-head)]"
					>
						<span className="absolute top-[-26%] right-[-14%] block aspect-square w-[64%] rounded-full bg-hh-orange-soft" />
					</div>
				)}
			</div>
		</section>
	);
}
