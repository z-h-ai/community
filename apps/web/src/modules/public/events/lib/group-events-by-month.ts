import { getEventWallClock } from "@/modules/shared/lib/format-event-date";
/**
 * 时间线月份分组与排序 · 花火参考原型 events.html 列表段（sort + reduce 分组）。
 *
 * 排序口径（原型 list.sort）：
 * - near「按时间」：未结束按开始时间正序在前，已结束按开始时间倒序在后；
 * - hot「按报名人数」：报名数倒序，此时单组不渲染月份标题（原型 [['', list]]）。
 *
 * 分组口径：业务时区（Asia/Shanghai）墙钟「YYYY 年 M 月」，投影复用
 * getEventWallClock（SSR/CSR 一致，月末 UTC 时刻归入上海墙钟所在月）。
 */
import type { EventCardEvent } from "../components/EventCard";
import { type StageEvent, stageOf } from "./event-stage";

export type TimelineSort = "near" | "hot";

export interface EventMonthGroup {
	/** `YYYY-M`（hot 排序单组时为 null，渲染端不显示标题） */
	key: string | null;
	year: number;
	month: number;
	events: EventCardEvent[];
}

export function sortEventsForTimeline(
	events: EventCardEvent[],
	sort: TimelineSort,
	now: Date = new Date(),
): EventCardEvent[] {
	const list = [...events];
	if (sort === "hot") {
		return list.sort(
			(a, b) => b._count.registrations - a._count.registrations,
		);
	}
	const isResult = (event: StageEvent) => stageOf(event, now) === "result";
	return list.sort((a, b) => {
		const aResult = isResult(a);
		const bResult = isResult(b);
		if (aResult !== bResult) return aResult ? 1 : -1;
		const aTime = new Date(a.startTime).getTime();
		const bTime = new Date(b.startTime).getTime();
		return aResult ? bTime - aTime : aTime - bTime;
	});
}

export function groupEventsByMonth(
	events: EventCardEvent[],
	now: Date = new Date(),
): EventMonthGroup[] {
	const groups: EventMonthGroup[] = [];
	const index = new Map<string, EventMonthGroup>();

	for (const event of events) {
		const clock = getEventWallClock(event.startTime);
		const key = `${clock.year}-${clock.month}`;
		let group = index.get(key);
		if (!group) {
			group = { key, year: clock.year, month: clock.month, events: [] };
			index.set(key, group);
			groups.push(group);
		}
		group.events.push(event);
	}
	return groups;
}
