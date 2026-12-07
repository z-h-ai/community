import { describe, expect, it } from "vitest";

// HH-ITER-R1-A2：报名/提交时间解耦——create 链收录 projectSubmissionDeadline。
//
// 统筹口径：未传时后端默认 = endTime 当日 23:59:59。event 时间列为
// timestamp 无时区、Prisma 按 UTC 读写，默认值必须与 endTime 的存取口径
// 一致（取 endTime 的 UTC 字面日历日构造，勿用本地时区 setHours——
// 上轮坑登记：直接 now()±interval 会偏 8h）。
import {
	eventSchema,
	resolveDefaultProjectSubmissionDeadline,
} from "../../events";

describe("resolveDefaultProjectSubmissionDeadline", () => {
	it("endTime 的 UTC 字面当日 23:59:59（与列存取口径一致）", () => {
		// 库里 endTime 字面值 2026-12-20 01:00（UTC）→ 默认截止同日 23:59:59
		const endTime = new Date("2026-12-20T01:00:00.000Z");
		const deadline = resolveDefaultProjectSubmissionDeadline(endTime);
		expect(deadline.toISOString()).toBe("2026-12-20T23:59:59.000Z");
	});

	it("跨月/闰秒边界： endTime=月末 23:00 → 当日 23:59:59", () => {
		const endTime = new Date("2026-01-31T23:00:00.000Z");
		const deadline = resolveDefaultProjectSubmissionDeadline(endTime);
		expect(deadline.toISOString()).toBe("2026-01-31T23:59:59.000Z");
	});
});

describe("eventSchema 收录 projectSubmissionDeadline", () => {
	const BASE = {
		title: "测试活动",
		type: "MEETUP",
		isOnline: true,
		status: "PUBLISHED",
		richContent: "<p>内容</p>",
		startTime: "2026-12-20T01:00:00.000Z",
		endTime: "2026-12-20T10:00:00.000Z",
		contentImages: [],
		tags: [],
		questions: [],
		ticketTypes: [],
		volunteerRoles: [],
	};

	it("显式 string 转 Date", () => {
		const result = eventSchema.safeParse({
			...BASE,
			projectSubmissionDeadline: "2026-12-20T23:59:59.000Z",
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.projectSubmissionDeadline).toEqual(
				new Date("2026-12-20T23:59:59.000Z"),
			);
		}
	});

	it("显式 null 清除期限", () => {
		const result = eventSchema.safeParse({
			...BASE,
			projectSubmissionDeadline: null,
		});
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.projectSubmissionDeadline).toBeNull();
		}
	});

	it("未传时 undefined（默认值由路由组装处按 endTime 兜底）", () => {
		const result = eventSchema.safeParse(BASE);
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.projectSubmissionDeadline).toBeUndefined();
		}
	});
});
