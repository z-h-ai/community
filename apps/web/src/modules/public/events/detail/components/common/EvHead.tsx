"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";

import { Badge } from "@community/ui/ui/badge";

import { GradientCover } from "@/modules/public/events/components/GradientCover";
import {
	stageOf,
	stageTagLabel,
} from "@/modules/public/events/lib/event-stage";
import {
	formatEventDateLong,
	formatEventTime,
	getEventWallClock,
} from "@/modules/shared/lib/format-event-date";
import { HH_TAG } from "../../hh-style";
import type { EventData } from "../types";

/**
 * 详情页头（值表 §10.2 `.evhead`，style.css:329-334/390）。
 * 用户裁决（2026-11-20）：底色由原版 ink 暖黑改为暖纸色 bg-hh-paper（全站统一
 * 浅色调、无黑块），文字体系随之反转；布局/圆角/栅格/kicker/meta/海报 rotate
 * 保持值表规格。中文化：kicker「社区活动」、类型徽章走 events.types.* 显式映射。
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
	// 同日判断必须用业务时区（Asia/Shanghai）墙上时钟：本地 toDateString 会随
	// 访问者时区翻转，SSR/水合首屏文本不同 → React #418（FIX-R1-03 同类问题）
	const startWall = getEventWallClock(event.startTime);
	const endWall = getEventWallClock(event.endTime);
	const isSameEventDay =
		startWall.year === endWall.year &&
		startWall.month === endWall.month &&
		startWall.day === endWall.day;
	const dateText = formatEventDateLong(event.startTime, formatLocale);
	const timeText = isSameEventDay
		? `${formatEventTime(event.startTime, formatLocale)} - ${formatEventTime(event.endTime, formatLocale)}`
		: `${formatEventDateLong(event.endTime, formatLocale)} ${formatEventTime(event.endTime, formatLocale)}`;
	const placeText = event.isOnline
		? "线上活动"
		: event.address?.trim() || "地点待定";
	const tags = event.tags ?? [];

	// 类型徽章中文化（events.types.*，键显式列出以过 next-intl strict 校验）
	const eventTypeLabel: Record<string, string> = {
		MEETUP: t("events.types.meetup"),
		HACKATHON: t("events.types.hackathon"),
	};

	// 纸底标签（原版 `.tag` fill 底 ink 字）与阶段 hot 标签（橙底白字不变）
	const tagOnPaper = `${HH_TAG} !bg-hh-fill !text-hh-ink`;
	const tagHotOnPaper = `${HH_TAG} !bg-hh-orange !text-hh-white`;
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
			className="relative overflow-hidden rounded-[28px] bg-hh-paper p-[26px] text-hh-ink lg:grid lg:grid-cols-[1fr_220px] lg:items-center lg:gap-9 lg:p-10"
			data-testid="event-evhead"
		>
			{/* spark 水印（T-EVENTS-V31-01：lucide SparklesIcon → /spark-light.svg 真资产，
				统一全站水印口径；写法对齐 u/[username] HH_HERO_SPARK 先例）：
				style.css:390 最终值 300px / right 230 / top -150 / opacity .18 不变 */}
			<img
				src="/spark-light.svg"
				alt=""
				aria-hidden="true"
				className="pointer-events-none absolute top-[-150px] right-[230px] h-[300px] w-[300px] opacity-[0.25]"
			/>

			<div className="relative min-w-0">
				<Link
					href="/events"
					className="text-[13px] text-hh-muted transition-colors hover:text-hh-ink"
				>
					← 全部活动
				</Link>

				{/* kicker（§2.2）：12px/700/.14em uppercase 橙；文案中文化（用户裁决） */}
				<p className="mt-[18px] mb-2 font-brand text-[12px] font-bold tracking-[0.14em] text-hh-orange uppercase">
					社区活动
				</p>

				{/* hero-title（§2.2 style.css:28）：clamp(32px,4.2vw,48px) / 800 / 1.15 / -.02em */}
				<h1
					className="mb-4 font-brand text-[clamp(32px,4.2vw,48px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink"
					title={event.title}
				>
					{event.title}
				</h1>

				<div className="mb-6 flex flex-wrap items-center gap-1.5">
					<Badge className={tagHotOnPaper}>
						{stageTagLabel(stage, (key) => t(key))}
					</Badge>
					<Badge className={tagOnPaper}>
						{eventTypeLabel[String(event.type)] ?? event.type}
					</Badge>
					{tags.map((tag) => (
						<Badge key={tag} className={tagOnPaper}>
							{tag}
						</Badge>
					))}
				</div>

				{/* meta 4 列（§2.2 style.css:91-93）：dt 12px on-ink-faint / dd en 16px 700；移动 2 列 */}
				<dl className="grid grid-cols-2 gap-x-7 gap-y-3 lg:grid-cols-4">
					<div className="min-w-0">
						<dt className="text-xs text-hh-muted">日期</dt>
						<dd className="font-brand text-base font-bold">
							{dateText}
						</dd>
					</div>
					<div className="min-w-0">
						<dt className="text-xs text-hh-muted">时间</dt>
						<dd className="font-brand text-base font-bold">
							{timeText}
						</dd>
					</div>
					<div className="min-w-0">
						<dt className="text-xs text-hh-muted">报名</dt>
						<dd className="font-brand text-base font-bold">
							{participantCount}
							{typeof event.maxAttendees === "number" ? (
								<span className="text-sm text-hh-muted">
									{" "}
									/ {event.maxAttendees}
								</span>
							) : null}
						</dd>
					</div>
					<div className="min-w-0">
						<dt className="text-xs text-hh-muted">地点</dt>
						<dd className="max-w-[260px] text-sm leading-[1.6] font-medium">
							{placeText}
						</dd>
					</div>
				</dl>
			</div>

			{/* 海报列（style.css:333）：rotate(2deg)；阴影随纸色化改常规 shadow-hh-lg。
				2026-11-26：历史活动 coverImage 存 COS 死链（桶文件已失），裸 img 破图
				暴露——统一走 GradientCover，加载失败自动降级花火渐变+标题排版封面 */}
			<div className="relative mt-6 lg:mt-0">
				<GradientCover
					id={event.id}
					title={event.title}
					coverImage={event.coverImage}
					alt={event.title}
					className="aspect-[3/4] w-full rotate-2 rounded-[16px] shadow-hh-lg"
				/>
			</div>
		</section>
	);
}
