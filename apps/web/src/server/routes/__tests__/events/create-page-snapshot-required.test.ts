import { describe, expect, it } from "vitest";

// HH-ITER-R1-A6：投稿网页快照 create 必填、update 不强制。
//
// 口径：schema 保持 nullable().optional()（create/update 共用同一
// baseSubmissionSchema，在 schema 层强制会把编辑也拦下）；闸抽成
// assertPageSnapshotRequired 纯函数，仅 create 处理器接线——
// 独立于 demoUrlEnabled（活动关闭「项目链接」也要求快照）。
// 有效性以 url 非空为准（对象形状合法性仍由 zod 兜底）。
import { assertPageSnapshotRequired } from "../../event-projects";

describe("assertPageSnapshotRequired（create 快照必填闸）", () => {
	it("缺快照（null）→ 400「网页快照（pageSnapshot）为必填」", () => {
		expect(() => assertPageSnapshotRequired(null)).toThrowError(
			/网页快照（pageSnapshot）为必填/,
		);
	});

	it("缺字段（undefined）→ 同样 400", () => {
		expect(() => assertPageSnapshotRequired(undefined)).toThrowError(
			/网页快照（pageSnapshot）为必填/,
		);
	});

	it("有快照但 url 为空串 → 400（无效快照不算数）", () => {
		expect(() =>
			assertPageSnapshotRequired({
				url: "",
				capturedAt: null,
				width: null,
				height: null,
				source: null,
			}),
		).toThrowError(/网页快照（pageSnapshot）为必填/);
	});

	it("带合法快照（站内路径）→ 通过不抛", () => {
		expect(() =>
			assertPageSnapshotRequired({
				url: "/api/uploads/file/snapshot.png",
				capturedAt: "2026-12-07T00:00:00.000Z",
				width: 1280,
				height: 720,
				source: "capture",
			}),
		).not.toThrow();
	});

	it("带合法快照（http 绝对地址）→ 通过不抛", () => {
		expect(() =>
			assertPageSnapshotRequired({
				url: "https://example.com/snapshot.png",
				capturedAt: null,
				width: null,
				height: null,
				source: "upload",
			}),
		).not.toThrow();
	});
});
