import type { SubmissionPageSnapshot } from "./types";

/**
 * 网页快照（add-event-submission-showcase §8/§9/§10）客户端侧纯工具：
 * 支持性判断、文件校验、粘贴取图、上传路径、提交载荷裁决。
 * 展示层组件见 modules/account/events/components/submissions/PageSnapshotField.tsx。
 */

/** 快照图片大小上限（沿用封面图/附件的 10MB 口径，design §10） */
export const PAGE_SNAPSHOT_MAX_SIZE_BYTES = 10 * 1024 * 1024;

/** 提交体里 pageSnapshot 的取值：对象（新增/变化）、null（移除）、undefined（不动） */
export type PageSnapshotPayload = SubmissionPageSnapshot | null | undefined;

/**
 * 当前浏览器是否支持「一键截取」（getDisplayMedia）。
 * 任何异常（含 navigator 不存在的 SSR/旧环境）都返回 false。
 */
export function isScreenCaptureSupported(): boolean {
	try {
		return (
			typeof navigator !== "undefined" &&
			typeof navigator.mediaDevices?.getDisplayMedia === "function"
		);
	} catch {
		return false;
	}
}

/**
 * 校验快照文件：非图片 / 超过 10MB 返回错误文案，合法返回 null。
 * 口径与 ImageUploader 一致（file.type 以 image/ 开头 + 10MB 上限）。
 */
export function validatePageSnapshotFile(file: File): string | null {
	if (!file.type.startsWith("image/")) {
		return "请上传图片文件";
	}
	if (file.size > PAGE_SNAPSHOT_MAX_SIZE_BYTES) {
		return "图片大小不能超过 10MB";
	}
	return null;
}

/**
 * 从剪贴板事件里取第一张图片文件；没有则返回 null。
 * 只认 kind === "file" 且 type 以 image/ 开头的条目。
 */
export function pickImageFromClipboard(
	clipboardData: DataTransfer | null,
): File | null {
	if (!clipboardData?.items) {
		return null;
	}
	for (const item of Array.from(clipboardData.items)) {
		if (item.kind !== "file" || !item.type.startsWith("image/")) {
			continue;
		}
		const file = item.getAsFile();
		if (file) {
			return file;
		}
	}
	return null;
}

/**
 * 快照上传路径（公开 bucket，沿用活动目录约定，design §8）：
 * events/<eventId>/submissions/page-snapshot/<eventId>-<时间戳>-<随机串>.<ext>
 * 扩展名取自文件名并做白名单清洗；无扩展名时省略后缀。
 */
export function buildPageSnapshotUploadPath(
	eventId: string,
	fileName: string,
): string {
	const dot = fileName.lastIndexOf(".");
	const rawExt = dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : "";
	const ext = /^[a-z0-9]{1,8}$/.test(rawExt) ? `.${rawExt}` : "";
	const unique = `${eventId}-${Date.now()}-${Math.random()
		.toString(36)
		.slice(2, 8)}`;
	return `events/${eventId}/submissions/page-snapshot/${unique}${ext}`;
}

function isSamePageSnapshot(
	a: SubmissionPageSnapshot | null | undefined,
	b: SubmissionPageSnapshot | null | undefined,
): boolean {
	// null 与 undefined 同视为「没有快照」，二者等价
	if (a === b || (!a && !b)) {
		return true;
	}
	if (!a || !b) {
		return false;
	}
	return (
		a.url === b.url &&
		a.capturedAt === b.capturedAt &&
		a.width === b.width &&
		a.height === b.height &&
		a.source === b.source
	);
}

/**
 * 裁决提交体里的 pageSnapshot（原则「未改动不发」，避免编辑其他字段时
 * 重复触发服务端图片审核）：
 * - 与初始一致（含双方都为空）→ undefined（不带该字段）
 * - 新增或内容变化 → 完整对象（null 字段归一为 null，符合服务端 zod 口径）
 * - 被移除（初始有、现在没有）→ null
 */
export function resolvePageSnapshotPayload(
	current: SubmissionPageSnapshot | null | undefined,
	initial: SubmissionPageSnapshot | null | undefined,
): PageSnapshotPayload {
	if (isSamePageSnapshot(current, initial)) {
		return undefined;
	}
	if (!current) {
		return null;
	}
	return {
		url: current.url,
		capturedAt: current.capturedAt ?? null,
		width: current.width ?? null,
		height: current.height ?? null,
		source: current.source ?? null,
	};
}
