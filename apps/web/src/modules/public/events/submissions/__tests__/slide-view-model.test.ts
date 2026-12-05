import { describe, expect, it } from "vitest";

/**
 * add-event-submission-showcase：投屏页纯视图逻辑回归。
 * 键盘映射（决策 13）：→/空格/PageDown 下一个，←/PageUp 上一个，
 * F 全屏，Escape 退出全屏，Q 键已随二维码折叠移除；
 * 快捷键目标排除（审查 B4）：焦点在输入控件/按钮/链接/媒体上时不处理；
 * 媒体切换按钮文案（§12 kind → 文案）。
 */
import {
	getSlideMediaKindLabel,
	isInteractiveTarget,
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

describe("isInteractiveTarget（快捷键目标排除，审查 B4）", () => {
	it("表单控件（INPUT/TEXTAREA/SELECT）与 contentEditable → 排除", () => {
		expect(isInteractiveTarget({ tagName: "INPUT" })).toBe(true);
		expect(isInteractiveTarget({ tagName: "TEXTAREA" })).toBe(true);
		expect(isInteractiveTarget({ tagName: "SELECT" })).toBe(true);
		expect(isInteractiveTarget({ isContentEditable: true })).toBe(true);
	});

	it("按钮 / 链接 / 视频 / 音频 → 排除（空格与方向键留给元素自身）", () => {
		expect(isInteractiveTarget({ tagName: "BUTTON" })).toBe(true);
		expect(isInteractiveTarget({ tagName: "A" })).toBe(true);
		expect(isInteractiveTarget({ tagName: "VIDEO" })).toBe(true);
		expect(isInteractiveTarget({ tagName: "AUDIO" })).toBe(true);
	});

	it("普通容器 → 不排除（翻页快捷键照常生效）", () => {
		expect(isInteractiveTarget({ tagName: "DIV" })).toBe(false);
		expect(isInteractiveTarget({ tagName: "BODY" })).toBe(false);
		expect(isInteractiveTarget({ tagName: "FIGURE" })).toBe(false);
		expect(isInteractiveTarget({ isContentEditable: false })).toBe(false);
	});

	it("非元素目标（null / 原始值）→ 不排除", () => {
		expect(isInteractiveTarget(null)).toBe(false);
		expect(isInteractiveTarget(undefined)).toBe(false);
		expect(isInteractiveTarget("div")).toBe(false);
		expect(isInteractiveTarget(42)).toBe(false);
		expect(isInteractiveTarget({})).toBe(false);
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
