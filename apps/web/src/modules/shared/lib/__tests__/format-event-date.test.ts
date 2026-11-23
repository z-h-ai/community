import { describe, expect, test } from "vitest";

import {
	formatEventDateLong,
	formatEventDateShort,
	formatEventTime,
} from "../format-event-date";

/**
 * FIX-R1-03 F-NEW-1 回归：日期格式化固定业务时区 Asia/Shanghai，
 * 同一输入在任何运行时区下输出一致（SSR/CSR 水合一致）。
 * 进程级双时区证明由 `TZ=America/Los_Angeles` / `TZ=Asia/Shanghai`
 * 分别执行本文件（见工单自验记录），本文件内的期望值即业务墙上时钟。
 */

// demo fixture（community-demo.json）ev-lab/ev-next/ev-past 的 +08:00 时间
const FIXTURE_STARTS = [
	"2026-11-16T09:00:00+08:00",
	"2026-12-06T09:00:00+08:00",
	"2026-10-10T09:00:00+08:00",
];

describe("formatEventDateShort", () => {
	test("renders business wall clock regardless of runtime time zone", () => {
		expect(formatEventDateShort("2026-11-16T09:00:00+08:00", "zh")).toBe(
			"11月16日 09:00",
		);
		expect(formatEventDateShort("2026-11-16T09:00:00+08:00", "en")).toBe(
			"Nov 16, 09:00",
		);
		// +08:00 午夜附近的跨日样本：业务日期为 16 日，运行时区不得回退到 15 日
		expect(formatEventDateShort("2026-11-16T00:30:00+08:00", "zh")).toBe(
			"11月16日 00:30",
		);
	});

	test("keeps fixture event labels stable", () => {
		expect(
			FIXTURE_STARTS.map((t) => formatEventDateShort(t, "zh")),
		).toEqual(["11月16日 09:00", "12月6日 09:00", "10月10日 09:00"]);
	});
});

describe("formatEventDateLong", () => {
	test("renders business wall clock with weekday", () => {
		expect(formatEventDateLong("2026-12-06T09:00:00+08:00", "zh")).toBe(
			"12月6日星期日",
		);
		expect(formatEventDateLong("2026-12-06T09:00:00+08:00", "en")).toBe(
			"December 6, Sunday",
		);
	});
});

describe("formatEventTime", () => {
	test("renders business wall clock time", () => {
		expect(formatEventTime("2026-11-18T18:00:00+08:00", "zh")).toBe(
			"18:00",
		);
		expect(formatEventTime("2026-11-18T18:00:00+08:00", "en")).toBe(
			"6:00 PM",
		);
	});
});

describe("invalid input", () => {
	test("rejects invalid dates like the original implementation", () => {
		expect(() => formatEventDateShort("not-a-date", "zh")).toThrow();
	});
});
