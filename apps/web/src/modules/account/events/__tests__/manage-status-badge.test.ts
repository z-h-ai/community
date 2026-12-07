import { describe, expect, it } from "vitest";
import { manageStatusBadge } from "../utils/manage-status-badge";

/** HH-ITER-R1-A1：管理台头部状态徽章——时间推导口径（存储 status 不动） */
describe("manageStatusBadge", () => {
	const T0 = new Date("2026-12-07T10:00:00.000Z");

	it("进行中：startTime≤now≤endTime（PUBLISHED 存储态）", () => {
		const badge = manageStatusBadge(
			{
				status: "PUBLISHED",
				startTime: "2026-12-07T09:00:00.000Z",
				endTime: "2026-12-07T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("进行中");
		expect(badge.className).toContain("bg-hh-orange-soft");
	});

	it("已结束：endTime<now 优先于进行中判定", () => {
		const badge = manageStatusBadge(
			{
				status: "PUBLISHED",
				startTime: "2026-12-06T09:00:00.000Z",
				endTime: "2026-12-06T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("已结束");
	});

	it("未开始：now<startTime", () => {
		const badge = manageStatusBadge(
			{
				status: "PUBLISHED",
				startTime: "2026-12-09T09:00:00.000Z",
				endTime: "2026-12-10T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("未开始");
	});

	it("REGISTRATION_CLOSED 存储态不再影响展示：时间进行中仍显示进行中", () => {
		const badge = manageStatusBadge(
			{
				status: "REGISTRATION_CLOSED",
				startTime: "2026-12-07T09:00:00.000Z",
				endTime: "2026-12-07T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("进行中");
	});

	it("ONGOING 存储态 endTime 未过恒为进行中（提前开始不回落未开始）", () => {
		const badge = manageStatusBadge(
			{
				status: "ONGOING",
				startTime: "2026-12-08T09:00:00.000Z",
				endTime: "2026-12-09T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("进行中");
	});

	it("ONGOING 存储态 endTime 已过为已结束", () => {
		const badge = manageStatusBadge(
			{
				status: "ONGOING",
				startTime: "2026-12-06T09:00:00.000Z",
				endTime: "2026-12-06T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("已结束");
	});

	it("COMPLETED 终态优先显示已结束（存量人工结束数据）", () => {
		const badge = manageStatusBadge(
			{
				status: "COMPLETED",
				startTime: "2026-12-08T09:00:00.000Z",
				endTime: "2026-12-09T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("已结束");
	});

	it("DRAFT 恒为草稿（人工态，时间无关）", () => {
		const badge = manageStatusBadge(
			{
				status: "DRAFT",
				startTime: "2026-12-07T09:00:00.000Z",
				endTime: "2026-12-07T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("草稿");
		expect(badge.className).toContain("bg-hh-warn-bg");
	});

	it("CANCELLED 恒为已取消（人工终态）", () => {
		const badge = manageStatusBadge(
			{
				status: "CANCELLED",
				startTime: "2026-12-07T09:00:00.000Z",
				endTime: "2026-12-07T11:00:00.000Z",
			},
			T0,
		);
		expect(badge.label).toBe("已取消");
	});
});
