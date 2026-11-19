"use client";

import { stageOf } from "@/modules/public/events/lib/event-stage";
import { formatEventTime } from "@/modules/shared/lib/format-event-date";
import type { EventData } from "../types";

/**
 * 现场态条（值表 §10.8 `.banner`，style.css:248-251）：
 * orange-soft 底、20px 圆角、padding 18px 22px、flex gap 16px；
 * dot 10px 圆点橙底 + `pulse 1.6s infinite`（70% 扩散 10px 光环）。
 * 仅进行中（live）阶段渲染。
 */
export function LiveBanner({
	event,
	locale,
}: { event: EventData; locale: string }) {
	const stage = stageOf({
		status: event.status,
		startTime: event.startTime,
		endTime: event.endTime,
		registrationOpen: event.registrationOpen,
		registrationDeadline: event.registrationDeadline ?? null,
		maxAttendees: event.maxAttendees ?? null,
		_count: { registrations: (event.registrations ?? []).length },
	});
	if (stage !== "live") {
		return null;
	}
	const formatLocale = locale.startsWith("zh") ? "zh" : "en";

	return (
		<div
			className="flex flex-wrap items-center gap-4 rounded-[20px] bg-hh-orange-soft px-[18px] py-[22px] text-hh-ink"
			data-testid="event-live-banner"
		>
			<style>
				{
					"@keyframes hh-banner-pulse { 70% { box-shadow: 0 0 0 10px rgba(217, 119, 87, 0); } 100% { box-shadow: 0 0 0 0 rgba(217, 119, 87, 0); } }"
				}
			</style>
			<span
				aria-hidden="true"
				className="h-2.5 w-2.5 shrink-0 rounded-full bg-hh-orange"
				style={{
					animation: "hh-banner-pulse 1.6s infinite",
					boxShadow: "0 0 0 0 rgba(217, 119, 87, 0.6)",
				}}
			/>
			<b className="text-[17px] font-bold">活动进行中</b>
			<span className="text-[13px] text-hh-muted">
				至 {formatEventTime(event.endTime, formatLocale)} · 欢迎现场参与
			</span>
		</div>
	);
}
