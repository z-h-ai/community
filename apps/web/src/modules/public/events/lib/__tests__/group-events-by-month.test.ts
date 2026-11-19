import { describe, expect, it } from "vitest";
import type { EventCardEvent } from "../../components/EventCard";
import {
	groupEventsByMonth,
	sortEventsForTimeline,
} from "../group-events-by-month";

function makeEvent(
	id: string,
	startTime: string,
	registrations = 0,
): EventCardEvent {
	return {
		id,
		shortId: id,
		title: id,
		description: "",
		type: "MEETUP",
		status: "PUBLISHED",
		startTime,
		endTime: startTime,
		isOnline: false,
		isExternalEvent: false,
		tags: [],
		featured: false,
		viewCount: 0,
		createdAt: "2026-01-01T00:00:00.000Z",
		_count: { registrations },
	};
}

// 业务时区 Asia/Shanghai = UTC+8：
// "2026-01-31T20:00:00Z" 是上海 2 月 1 日凌晨 → 分组应归 2026-02
describe("groupEventsByMonth", () => {
	it("按业务时区墙钟月份分组并保序", () => {
		const groups = groupEventsByMonth([
			makeEvent("a", "2026-03-10T02:00:00.000Z"),
			makeEvent("b", "2026-03-20T02:00:00.000Z"),
			makeEvent("c", "2026-04-02T02:00:00.000Z"),
		]);
		expect(groups.map((g) => `${g.year}-${g.month}`)).toEqual([
			"2026-3",
			"2026-4",
		]);
		expect(groups[0].events.map((e) => e.id)).toEqual(["a", "b"]);
		expect(groups[0].events).toHaveLength(2);
	});

	it("月末 UTC 时刻按上海墙钟归入下一个月", () => {
		const groups = groupEventsByMonth([
			makeEvent("x", "2026-01-31T20:00:00.000Z"), // 上海 2026-02-01 04:00
		]);
		expect(groups).toHaveLength(1);
		expect(groups[0].year).toBe(2026);
		expect(groups[0].month).toBe(2);
	});

	it("空列表 → 空分组", () => {
		expect(groupEventsByMonth([])).toEqual([]);
	});
});

describe("sortEventsForTimeline", () => {
	it("near：未结束按开始时间正序在前，已结束按开始时间倒序在后", () => {
		const sorted = sortEventsForTimeline(
			[
				makeEvent("past2", "2026-01-10T02:00:00.000Z"),
				makeEvent("future2", "2026-12-10T02:00:00.000Z"),
				makeEvent("past1", "2026-02-10T02:00:00.000Z"),
				makeEvent("future1", "2026-11-25T02:00:00.000Z"),
			],
			"near",
			new Date("2026-11-20T12:00:00.000Z"),
		);
		expect(sorted.map((e) => e.id)).toEqual([
			"future1",
			"future2",
			"past1",
			"past2",
		]);
	});

	it("hot：按报名人数倒序", () => {
		const sorted = sortEventsForTimeline(
			[
				makeEvent("low", "2026-03-10T02:00:00.000Z", 2),
				makeEvent("high", "2026-03-11T02:00:00.000Z", 40),
				makeEvent("mid", "2026-03-12T02:00:00.000Z", 10),
			],
			"hot",
			new Date("2026-11-20T12:00:00.000Z"),
		);
		expect(sorted.map((e) => e.id)).toEqual(["high", "mid", "low"]);
	});
});
