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

/** 焦点落在其上时不抢用投屏快捷键的元素标签：表单控件 + 可激活元素 + 媒体 */
const SLIDE_KEY_IGNORED_TAGS = new Set([
	"BUTTON",
	"A",
	"VIDEO",
	"AUDIO",
	"SELECT",
	"TEXTAREA",
	"INPUT",
]);

/**
 * keydown 事件目标是否应排除投屏快捷键（纯函数，审查 B4）。
 * 输入控件（INPUT/TEXTAREA/SELECT/contentEditable）要正常输入；按钮/链接用
 * 空格与回车激活自身，视频/音频用空格暂停、方向键快进快退——焦点在这些元素
 * 上时都不再处理翻页与全屏。node 测试环境没有 HTMLElement，按鸭子类型只读
 * tagName / isContentEditable（浏览器里 keydown 目标是 Element，行为一致）。
 */
export function isInteractiveTarget(target: unknown): boolean {
	if (!target || typeof target !== "object") {
		return false;
	}
	const element = target as {
		tagName?: unknown;
		isContentEditable?: unknown;
	};
	if (element.isContentEditable === true) {
		return true;
	}
	return (
		typeof element.tagName === "string" &&
		SLIDE_KEY_IGNORED_TAGS.has(element.tagName)
	);
}

/** 要正常输入的表单控件：落在这些元素上时，所有投屏快捷键都让位 */
const SLIDE_TEXT_ENTRY_TAGS = new Set(["INPUT", "TEXTAREA", "SELECT"]);

/** 用方向键快进快退的媒体元素 */
const SLIDE_MEDIA_TAGS = new Set(["VIDEO", "AUDIO"]);

function hasTag(target: unknown, tags: Set<string>): boolean {
	if (!target || typeof target !== "object") return false;
	const tagName = (target as { tagName?: unknown }).tagName;
	return typeof tagName === "string" && tags.has(tagName);
}

/**
 * 这次按键是否应让位给焦点所在的元素（纯函数）。
 *
 * 只有「空格」需要让位：按钮/链接用空格激活自身，视频/音频用空格暂停。
 * 翻页笔发出的 PageUp/PageDown 和方向键必须在任何焦点下都有效——主持人常用
 * 鼠标点一下「全屏」或「下一个」，接着就用翻页笔翻页；若因为焦点还停在按钮上
 * 就不翻页，现场会以为翻页笔失灵（真实环境验收发现）。
 * 例外：表单控件照常输入；视频/音频上左右方向键留给播放器快进快退。
 */
export function shouldYieldSlideKey(target: unknown, key: string): boolean {
	if (!target || typeof target !== "object") return false;
	if (
		(target as { isContentEditable?: unknown }).isContentEditable === true
	) {
		return true;
	}
	if (hasTag(target, SLIDE_TEXT_ENTRY_TAGS)) return true;
	if (key === " " && isInteractiveTarget(target)) return true;
	if (
		(key === "ArrowLeft" || key === "ArrowRight") &&
		hasTag(target, SLIDE_MEDIA_TAGS)
	) {
		return true;
	}
	return false;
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
