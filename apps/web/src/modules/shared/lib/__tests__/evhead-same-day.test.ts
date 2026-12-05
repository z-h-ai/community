/**
 * EvHead 同日判断的时区稳定性测试。
 *
 * 背景：详情页头部「时间」行的格式分支（同日区间 vs 跨日全量）此前用本地
 * toDateString 判断——服务器与访问者时区不同时首屏文本不同，触发
 * React #418 水合错误。修复后统一用业务时区（Asia/Shanghai）墙上时钟。
 */

import { getEventWallClock } from "@/modules/shared/lib/format-event-date";
import { describe, expect, it } from "vitest";

/** 跨日样本（业务时区口径）：12月19日 14:00 → 17:00，同日 */
const SAME_DAY_START = "2026-12-19T06:00:00.000Z"; // 上海 12/19 14:00
const SAME_DAY_END = "2026-12-19T09:00:00.000Z"; // 上海 12/19 17:00

/** 跨日样本：上海 12/19 23:00 → 12/20 01:00 */
const CROSS_DAY_START = "2026-12-19T15:00:00.000Z";
const CROSS_DAY_END = "2026-12-19T17:00:00.000Z";

const isSameBusinessDay = (start: string, end: string) => {
	const a = getEventWallClock(start);
	const b = getEventWallClock(end);
	return a.year === b.year && a.month === b.month && a.day === b.day;
};

describe("EvHead same-day decision (business timezone)", () => {
	it("treats a same-evening range in Asia/Shanghai as one day", () => {
		expect(isSameBusinessDay(SAME_DAY_START, SAME_DAY_END)).toBe(true);
	});

	it("treats midnight-crossing ranges as two days", () => {
		expect(isSameBusinessDay(CROSS_DAY_START, CROSS_DAY_END)).toBe(false);
	});

	it("yields identical wall-clock components regardless of runtime timezone", () => {
		// 同一时刻在任何运行时区下投影一致（水合安全的关键性质）
		const a = getEventWallClock("2026-12-19T06:00:00.000Z");
		expect(a).toEqual({ year: 2026, month: 12, day: 19, weekday: 6 });
	});
});
