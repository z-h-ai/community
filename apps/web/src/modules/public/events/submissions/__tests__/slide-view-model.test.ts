import { describe, expect, it } from "vitest";

/**
 * add-event-submission-showcase：投屏页纯视图逻辑回归。
 * 键盘映射（决策 13）：→/空格/PageDown 下一个，←/PageUp 上一个，
 * F 全屏，Escape 退出全屏，Q 键已随二维码折叠移除；
 * 媒体切换按钮文案（§12 kind → 文案）。
 */
import {
	getSlideMediaKindLabel,
	resolveSlideKeyAction,
} from "../slide-view-model";

describe("resolveSlideKeyAction（投屏键盘映射）", () => {
	it("ArrowRight / 空格 / PageDown → next", () => {
		expect(resolveSlideKeyAction("ArrowRight")).toBe("next");
		expect(resolveSlideKeyAction(" ")).toBe("next");
		expect(resolveSlideKeyAction("PageDown")).toBe("next");
	});

	it("ArrowLeft / PageUp → prev", () => {
		expect(resolveSlideKeyAction("ArrowLeft")).toBe("prev");
		expect(resolveSlideKeyAction("PageUp")).toBe("prev");
	});

	it("f / F → fullscreen（大小写均可）", () => {
		expect(resolveSlideKeyAction("f")).toBe("fullscreen");
		expect(resolveSlideKeyAction("F")).toBe("fullscreen");
	});

	it("Escape → exit-fullscreen", () => {
		expect(resolveSlideKeyAction("Escape")).toBe("exit-fullscreen");
	});

	it("其余按键返回 null（含已移除的 q / Q）", () => {
		expect(resolveSlideKeyAction("q")).toBeNull();
		expect(resolveSlideKeyAction("Q")).toBeNull();
		expect(resolveSlideKeyAction("Enter")).toBeNull();
		expect(resolveSlideKeyAction("ArrowUp")).toBeNull();
		expect(resolveSlideKeyAction("Spacebar")).toBeNull();
		expect(resolveSlideKeyAction("")).toBeNull();
	});
});

describe("getSlideMediaKindLabel（媒体切换按钮文案）", () => {
	it("snapshot → 网页快照", () => {
		expect(getSlideMediaKindLabel("snapshot")).toBe("网页快照");
	});

	it("cover → 封面", () => {
		expect(getSlideMediaKindLabel("cover")).toBe("封面");
	});

	it("image → 图片", () => {
		expect(getSlideMediaKindLabel("image")).toBe("图片");
	});

	it("video → 视频", () => {
		expect(getSlideMediaKindLabel("video")).toBe("视频");
	});
});
