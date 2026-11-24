"use client";

import { getEventWallClock } from "@/modules/shared/lib/format-event-date";
import { cn } from "@community/lib-shared/utils";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import {
	type RegistrationState,
	eventCountLine,
	eventCta,
	eventSubmissionCta,
	isStageActive,
	stageOf,
	stageTagLabel,
} from "../lib/event-stage";
import {
	type EventMonthGroup,
	groupEventsByMonth,
} from "../lib/group-events-by-month";
import { type EventCardEvent, getEventTypeLabel } from "./EventCard";
import { GradientCover } from "./GradientCover";
import {
	HH_META_L,
	HH_MONTH_COUNT,
	HH_MONTH_HEAD,
	HH_TL,
	HH_TL_CTA_CELL,
	HH_TL_CTA_GHOST,
	HH_TL_CTA_PRIMARY,
	HH_TL_POSTER,
	HH_TL_ROW,
	HH_TL_ROW_LIVE,
} from "./huahuo-events-list";

const WEEKDAY_KEYS = [
	"events.list.weekday.sun",
	"events.list.weekday.mon",
	"events.list.weekday.tue",
	"events.list.weekday.wed",
	"events.list.weekday.thu",
	"events.list.weekday.fri",
	"events.list.weekday.sat",
] as const;

interface EventTimelineListProps {
	/** 已经过排序（sortEventsForTimeline）的列表 */
	events: EventCardEvent[];
	/** eventId → 我的报名状态（游客传空 Map） */
	registrationByEvent: Map<string, RegistrationState>;
	/** DEF-EVENTS-034（G03）：eventId → 本人最新投稿（/edit 分流；游客传空 Map） */
	mySubmissionByEvent?: Map<string, { id: string }>;
}

/** 月份分组标题（原型：`YYYY 年 M 月 · N 场`；hot 排序单组不渲染标题） */
function MonthHeading({ group }: { group: EventMonthGroup }) {
	const t = useTranslations();
	if (!group.key) {
		return <div aria-hidden="true" className="h-5" />;
	}
	return (
		<h3 data-testid="event-month-heading" className={HH_MONTH_HEAD}>
			{t("events.list.monthGroup", {
				year: group.year,
				month: group.month,
			})}
			<span className={HH_MONTH_COUNT}>
				{t("events.list.monthCount", { n: group.events.length })}
			</span>
		</h3>
	);
}

/** 行卡中间列 tags 行：阶段标签（活跃 hot / 其余默认）+ 类型标签 */
function StageTags({ event }: { event: EventCardEvent }) {
	const t = useTranslations();
	const stage = stageOf(event);
	return (
		<div className="mb-1.5 flex flex-wrap items-center gap-1.5">
			<span
				className={cn(
					"inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap",
					isStageActive(stage)
						? "bg-hh-orange-soft text-hh-orange-d"
						: "bg-hh-fill text-hh-muted",
				)}
			>
				{stageTagLabel(stage, (key) => t(key))}
			</span>
			<span className="inline-flex h-6 shrink-0 items-center rounded-full bg-hh-fill px-2.5 text-xs font-semibold whitespace-nowrap text-hh-muted">
				{getEventTypeLabel(event.type, (key) => t(key))}
			</span>
		</div>
	);
}

/** 行卡（原型 `.tl .ev`）：海报 84px｜tags+标题+meta-l｜CTA（移动换行占满） */
function TimelineRow({
	event,
	registration,
	mySubmission,
}: {
	event: EventCardEvent;
	registration: RegistrationState | null;
	/** DEF-EVENTS-034（G03）：本人最新投稿，有则「修改作品」/edit 分流 */
	mySubmission?: { id: string };
}) {
	const t = useTranslations();
	const locale = useLocale();
	const detailHref = `/events/${event.shortId || event.id}`;
	const stage = stageOf(event);
	// 直接传 t：eventCta/eventCountLine 内部要带插值 vars，单参闭包会丢 {n}
	const cta = eventCta(event, registration, t);
	// DEF-EVENTS-033（G03）：默认时间线视图补外部投稿 CTA（判定与 grid 卡/
	// 详情页 Sidebar 同口径 event-stage.eventSubmissionCta；APPROVED + 投稿
	// 开放才渲染，未报名/待审/关闭不渲染）。存在时报名 CTA 降为 ghost，
	// 投稿为主按钮。
	const submissionCta = eventSubmissionCta(event, registration, mySubmission);
	const clock = getEventWallClock(event.startTime);

	const venue = event.isOnline
		? t("events.onlineEvent")
		: event.address || t("events.addressTBD");

	const dateText =
		locale === "zh"
			? `${clock.month}月${clock.day}日 ${t(WEEKDAY_KEYS[clock.weekday])}`
			: `${clock.month}/${clock.day} ${t(WEEKDAY_KEYS[clock.weekday])}`;

	const poster = event.coverImage || event.photos?.[0]?.imageUrl;

	return (
		<article
			data-testid="event-timeline-row"
			className={cn(HH_TL_ROW, isStageActive(stage) && HH_TL_ROW_LIVE)}
		>
			{/* 海报列（原型 .tl .poster 12px 圆角） */}
			<Link
				href={detailHref}
				aria-label={event.title}
				tabIndex={-1}
				className={cn(HH_TL_POSTER, "relative block")}
			>
				{/* EV-2（T-EVENTS-V32-01）：无封面或加载失败 → hash 稳定渐变 + 首字 */}
				<GradientCover
					id={event.id}
					title={event.title}
					coverImage={poster}
					variant="poster"
					className="absolute inset-0"
				/>
			</Link>

			{/* 主体列：tags + 标题 + meta-l（日期时间 · 地点 · countLine） */}
			<div className="min-w-0">
				<StageTags event={event} />
				<h3 className="line-clamp-2 text-base leading-[1.4] font-bold text-hh-ink">
					<Link href={detailHref} className="outline-none">
						{event.title}
					</Link>
				</h3>
				{/* M3（T-EVENTS-V31-04）：原型 .ev .meta-l 无截断，换行全显
					（events.html:27/105——「已有 N 人报名」不被省略号吞掉） */}
				<p className={cn(HH_META_L, "mt-1")}>
					{dateText} · {venue} · {eventCountLine(event, t)}
				</p>
			</div>

			{/* CTA 列（移动 col-span-full 占满，原型 RWD-10） */}
			<div
				className={cn(
					HH_TL_CTA_CELL,
					"flex flex-wrap items-center gap-2",
				)}
			>
				{submissionCta ? (
					<Link
						href={submissionCta.href}
						className={HH_TL_CTA_PRIMARY}
					>
						{t(submissionCta.labelKey)}
					</Link>
				) : null}
				<Link
					href={cta.href}
					className={
						submissionCta
							? HH_TL_CTA_GHOST
							: cta.variant === "primary"
								? HH_TL_CTA_PRIMARY
								: HH_TL_CTA_GHOST
					}
				>
					{cta.label}
				</Link>
			</div>
		</article>
	);
}

/**
 * 时间线视图（原型 `.tl`）：月份分组标题 + 竖线行卡列表。
 * 事件列表已排序；分组保序渲染（SSR/CSR 墙钟一致，见 group-events-by-month）。
 */
export function EventTimelineList({
	events,
	registrationByEvent,
	mySubmissionByEvent,
}: EventTimelineListProps) {
	const groups = groupEventsByMonth(events);

	return (
		<div data-testid="events-timeline">
			{groups.map((group) => (
				<section key={group.key ?? "__all__"}>
					<MonthHeading group={group} />
					<div className={HH_TL}>
						{group.events.map((event) => (
							<TimelineRow
								key={event.id}
								event={event}
								registration={
									registrationByEvent.get(event.id) ?? null
								}
								mySubmission={mySubmissionByEvent?.get(
									event.id,
								)}
							/>
						))}
					</div>
				</section>
			))}
		</div>
	);
}
