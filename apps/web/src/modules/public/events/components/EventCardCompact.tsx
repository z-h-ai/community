"use client";

import type { SubmissionCta } from "@/modules/public/events/lib/event-stage";
import { formatEventDateShort } from "@/modules/shared/lib/format-event-date";
import { cn } from "@community/lib-shared/utils";
import { Card } from "@community/ui/ui/card";
import {
	CalendarIcon,
	MapPinIcon,
	SettingsIcon,
	UploadIcon,
	UsersIcon,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import type { EventCardEvent } from "./EventCard";
import {
	getEventTypeLabel,
	getRegistrationStatusLabel,
	getStatusStyle,
} from "./EventCard";
import { GradientCover } from "./GradientCover";

/**
 * P088 活动卡（移动紧凑版）· 工单 IMPL-R1-01 任务 4
 *
 * 视觉：卡片语言 `.card`（圆角 20px、1px --line、surface、--shadow；hover 升
 * --shadow-lg）、缩略图 56px 圆角 12px、标签沿用 EventCard 的花火状态色
 * （hot/tag/tag.warn —— shared badge-styles 禁改，本地映射）。
 * QA-01：整卡 `min-w-0`，标题/地点 `line-clamp-1`/`truncate`，390 视口不撑宽。
 */

interface EventCardCompactProps {
	event: EventCardEvent;
	/** Registration status badge for "my events" tab */
	registrationStatus?: string;
	/** URL to manage page for "manage" tab */
	manageUrl?: string;
	/**
	 * DEF-CROSS-02（B1）：卡片层「提交作品」直达入口（判定同 EventCard，
	 * 调用方经 event-stage.eventSubmissionCta），传入即渲染 CTA 行。
	 * DEF-EVENTS-034（G03）：升级为 { href, labelKey }（/new 与 /edit 分流）。
	 */
	submissionCta?: SubmissionCta;
}

const REGISTRATION_TAG_CLASS: Record<string, string> = {
	APPROVED: "bg-hh-orange-soft text-hh-orange-d",
	PENDING: "bg-hh-warn-bg text-hh-warn-text",
	WAITLISTED: "bg-hh-fill text-hh-muted",
	REJECTED: "bg-hh-fill text-hh-muted",
	CANCELLED: "bg-hh-fill text-hh-muted",
};

const TAG_BASE = cn(
	"inline-flex h-5 shrink-0 items-center rounded-full px-2 text-[11px] font-semibold whitespace-nowrap",
);

export function EventCardCompact({
	event,
	registrationStatus,
	manageUrl,
	submissionCta,
}: EventCardCompactProps) {
	const t = useTranslations();
	const locale = useLocale();

	const coverImage = event.coverImage || event.photos?.[0]?.imageUrl;

	const venue = event.isOnline
		? t("events.onlineEvent")
		: event.address || t("events.addressTBD");

	const statusStyle = getStatusStyle(event.status, t);

	return (
		<Card
			className={cn(
				"group relative w-full min-w-0 overflow-hidden rounded-[20px] border border-hh-line bg-hh-surface p-0 shadow-hh",
				"transition-[box-shadow] duration-[250ms] ease-hh hover:shadow-hh-lg",
			)}
		>
			<Link
				href={`/events/${event.shortId || event.id}`}
				aria-label={event.title}
				className="flex min-h-[44px] min-w-0 items-start gap-3 p-3 outline-none"
			>
				{/* 缩略图 56px 圆角 12px */}
				<div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[12px] border border-hh-line bg-hh-fill">
					{/* EV-2（T-EVENTS-V32-01）：无封面或加载失败 → hash 稳定渐变 + 首字（小缩略） */}
					<GradientCover
						id={event.id}
						title={event.title}
						coverImage={coverImage}
						variant="thumb"
						className="absolute inset-0"
					/>
					{event.featured ? (
						<span className="absolute top-0.5 left-0.5 rounded-full bg-hh-primary px-1.5 py-0.5 text-[9px] font-bold text-hh-white uppercase">
							{t("events.card.featured")}
						</span>
					) : null}
				</div>

				<div className="flex min-w-0 flex-1 flex-col gap-1">
					{/* 标签行 */}
					<div className="flex min-w-0 flex-wrap items-center gap-1">
						<span
							className={cn(TAG_BASE, "bg-hh-fill text-hh-muted")}
						>
							{getEventTypeLabel(event.type, t)}
						</span>
						{statusStyle ? (
							<span
								className={cn(TAG_BASE, statusStyle.className)}
							>
								{statusStyle.label}
							</span>
						) : null}
						{/* DEF-EVENTS-029：文案出中文（复用 EventCard 映射），不再直出英文枚举 */}
						{registrationStatus ? (
							<span
								className={cn(
									TAG_BASE,
									REGISTRATION_TAG_CLASS[
										registrationStatus
									] ?? REGISTRATION_TAG_CLASS.CANCELLED,
								)}
							>
								{getRegistrationStatusLabel(registrationStatus)}
							</span>
						) : null}
					</div>

					{/* 标题 */}
					<h3 className="line-clamp-1 text-[15px] leading-tight font-bold text-hh-ink">
						{event.title}
					</h3>

					{event.series ? (
						<p className="truncate text-[11px] font-semibold text-hh-muted">
							{event.series.title}
						</p>
					) : null}

					{/* 元信息 */}
					<div className="flex min-w-0 items-center gap-3 text-[12px] text-hh-muted">
						<span className="flex min-w-0 shrink-0 items-center gap-1">
							<CalendarIcon className="h-3 w-3 shrink-0" />
							<span className="truncate">
								{formatEventDateShort(event.startTime, locale)}
							</span>
						</span>
						<span className="flex min-w-0 items-center gap-1">
							<MapPinIcon className="h-3 w-3 shrink-0" />
							<span className="truncate">{venue}</span>
						</span>
					</div>

					{/* Footer */}
					<div className="flex min-w-0 items-center justify-between gap-2 border-t border-hh-line pt-1 text-[11px]">
						<span className="truncate text-hh-muted">
							{event.organization?.name || event.organizer?.name}
						</span>
						<span className="flex shrink-0 items-center gap-1 font-semibold text-hh-muted">
							<UsersIcon className="h-3 w-3" />
							{event._count.registrations}
						</span>
					</div>
				</div>
			</Link>

			{/* DEF-CROSS-02（B1）：投稿入口行（判定在调用方，与详情页同口径） */}
			{submissionCta ? (
				<div className="border-t border-hh-line px-3 pt-1.5 pb-1">
					<Link
						href={submissionCta.href}
						className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-hh-orange-soft px-3.5 text-[13px] font-semibold text-hh-orange-d transition-colors duration-200 ease-hh hover:bg-hh-primary hover:text-hh-white"
						onClick={(e) => e.stopPropagation()}
					>
						<UploadIcon className="h-3.5 w-3.5" />
						{t(submissionCta.labelKey)}
					</Link>
				</div>
			) : null}

			{/* 管理入口 */}
			{manageUrl ? (
				<div className="border-t border-hh-line px-3 py-1.5">
					<Link
						href={manageUrl}
						className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-hh-fill px-3.5 text-[13px] font-semibold text-hh-ink transition-colors duration-200 ease-hh hover:bg-hh-orange-soft hover:text-hh-orange-d"
						onClick={(e) => e.stopPropagation()}
					>
						<SettingsIcon className="h-3.5 w-3.5" />
						{t("eventManagement.manage")}
					</Link>
				</div>
			) : null}
		</Card>
	);
}
