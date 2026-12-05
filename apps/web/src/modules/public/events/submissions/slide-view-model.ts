import type { SlideMediaItem } from "./types";

/**
 * 投屏页纯视图逻辑（add-event-submission-showcase 决策 13 / §12）。
 * 抽成纯函数便于在 vitest node 环境单测（组件不可挂载）。
 */

/** 投屏键盘动作：翻页 / 全屏 / 退出全屏 */
export type SlideKeyAction = "next" | "prev" | "fullscreen" | "exit-fullscreen";

/**
 * keydown 的 event.key → 投屏动作（纯函数）。
 * → / 空格 / PageDown = 下一个；← / PageUp = 上一个（翻页笔发 PageUp/PageDown）；
 * F = 全屏；Escape = 退出全屏；其余按键返回 null（不拦截）。
 * Q 键（旧二维码折叠）已随折叠功能移除。
 */
export function resolveSlideKeyAction(key: string): SlideKeyAction | null {
	switch (key) {
		case "ArrowRight":
		case " ":
		case "PageDown":
			return "next";
		case "ArrowLeft":
		case "PageUp":
			return "prev";
		case "f":
		case "F":
			return "fullscreen";
		case "Escape":
			return "exit-fullscreen";
		default:
			return null;
	}
}

/** 媒体切换按钮文案（kind → 按钮文案） */
const SLIDE_MEDIA_KIND_LABEL: Record<SlideMediaItem["kind"], string> = {
	snapshot: "网页快照",
	cover: "封面",
	image: "图片",
	video: "视频",
};

export function getSlideMediaKindLabel(kind: SlideMediaItem["kind"]): string {
	return SLIDE_MEDIA_KIND_LABEL[kind];
}
