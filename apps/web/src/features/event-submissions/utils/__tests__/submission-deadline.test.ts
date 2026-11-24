import { describe, expect, it } from "vitest";

import {
	getSubmissionDeadline,
	isSubmissionDeadlinePassed,
} from "../submission-deadline";

// DEF-EVENTS-021（B4）· TC-EVENTS-023：投稿截止时间前端感知判定。
// 与服务端投稿门同口径：`new Date() > projectSubmissionDeadline` → 拦。
// 未配置截止时间恒为「未过」（无截止 = 不因截止关闸），脏值容错为 null。

describe("isSubmissionDeadlinePassed（DEF-EVENTS-021）", () => {
	it("未配置截止时间 → 恒未过（不因截止关闸）", () => {
		expect(isSubmissionDeadlinePassed({})).toBe(false);
		expect(isSubmissionDeadlinePassed(null)).toBe(false);
		expect(
			isSubmissionDeadlinePassed({ projectSubmissionDeadline: null }),
		).toBe(false);
	});

	it("截止未到 → 未过（入口保持）", () => {
		const now = new Date("2026-11-24T12:00:00Z");
		expect(
			isSubmissionDeadlinePassed(
				{ projectSubmissionDeadline: "2026-11-24T13:00:00Z" },
				now,
			),
		).toBe(false);
	});

	it("截止已过 → 已过（入口应关闭）", () => {
		const now = new Date("2026-11-24T12:00:00Z");
		expect(
			isSubmissionDeadlinePassed(
				{ projectSubmissionDeadline: "2026-11-24T11:00:00Z" },
				now,
			),
		).toBe(true);
		// 恰好等于截止时刻 → 未过（与服务端 `>` 严格比较一致）
		expect(
			isSubmissionDeadlinePassed(
				{ projectSubmissionDeadline: "2026-11-24T12:00:00Z" },
				now,
			),
		).toBe(false);
	});

	it("接受 Date 或 ISO 字符串两种形态（SSR Date / API JSON 字符串）", () => {
		const now = new Date("2026-11-24T12:00:00Z");
		expect(
			isSubmissionDeadlinePassed(
				{ projectSubmissionDeadline: new Date("2026-11-24T11:00:00Z") },
				now,
			),
		).toBe(true);
	});

	it("脏值（不可解析时间）容错为 null → 未过", () => {
		expect(
			isSubmissionDeadlinePassed(
				{ projectSubmissionDeadline: "not-a-date" },
				new Date(),
			),
		).toBe(false);
		expect(getSubmissionDeadline({ projectSubmissionDeadline: "x" })).toBe(
			null,
		);
	});
});
