import type { EventSubmission } from "@/features/event-submissions/types";

/**
 * 媒体类型定义
 */
export type VisualMediaType =
	| {
			type: "image";
			url: string;
			name?: string;
			/** add-event-submission-showcase §12：标明图片来源（附件 / 封面 / 网页快照） */
			origin?: "attachment" | "cover" | "snapshot";
	  }
	| { type: "video"; url: string; name?: string }
	| null;

export type AudioMediaType = {
	fileUrl: string;
	mimeType?: string | null;
} | null;

/** 投屏媒体项（add-event-submission-showcase §12）：快照 / 封面 / 附件统一形态 */
export interface SlideMediaItem {
	kind: "snapshot" | "cover" | "image" | "video";
	url: string;
	name?: string;
}

export interface SubmissionMedia {
	visual: VisualMediaType;
	audio: AudioMediaType;
}

export interface SlideMedia {
	items: SlideMediaItem[];
	audio: AudioMediaType;
}

/**
 * 投屏媒体链（add-event-submission-showcase §12）：
 * 网页快照 → 封面图 → 第一个图片/视频附件 → 第一个视频附件；按 url 去重，
 * 缺哪层就不出现。音频提取规则不变（按 order 排序后取第一个 audio 附件）。
 */
export function getSlideMedia(submission: EventSubmission): SlideMedia {
	const attachments = (submission.attachments ?? [])
		.slice()
		.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

	const firstAudio =
		attachments.find((attachment) => attachment.fileType === "audio") ??
		null;

	const items: SlideMediaItem[] = [];
	const pushItem = (item: SlideMediaItem) => {
		if (item.url && !items.some((existing) => existing.url === item.url)) {
			items.push(item);
		}
	};

	// 1. 网页快照
	if (submission.pageSnapshot?.url) {
		pushItem({ kind: "snapshot", url: submission.pageSnapshot.url });
	}

	// 2. 封面图
	if (submission.coverImage) {
		pushItem({ kind: "cover", url: submission.coverImage });
	}

	// 3. 第一个图片或视频附件
	const firstVisual = attachments.find(
		(attachment) =>
			attachment.fileType === "image" || attachment.fileType === "video",
	);
	if (firstVisual) {
		pushItem({
			kind: firstVisual.fileType === "video" ? "video" : "image",
			url: firstVisual.fileUrl,
			name: firstVisual.fileName,
		});
	}

	// 4. 第一个视频附件。封面图就是第一张图片附件，会占掉第 3 步的名额；
	//    「封面 + 演示视频」是黑客松最常见的组合，少了这一步视频在投屏上
	//    永远切不出来（真实环境验收发现）。已在前面的视频按 url 去重。
	const firstVideo = attachments.find(
		(attachment) => attachment.fileType === "video",
	);
	if (firstVideo) {
		pushItem({
			kind: "video",
			url: firstVideo.fileUrl,
			name: firstVideo.fileName,
		});
	}

	return { items, audio: firstAudio };
}

/**
 * 从作品中提取媒体信息（用于投屏模式）
 * 基于 getSlideMedia：visual 取 items 第一项，audio 规则不变。
 * 无快照的存量数据与原「封面图 > 第一个图片/视频附件」优先级完全一致。
 */
export function getSubmissionMedia(
	submission: EventSubmission,
): SubmissionMedia {
	const { items, audio } = getSlideMedia(submission);
	const first = items[0];

	if (!first) {
		return { visual: null, audio };
	}

	return first.kind === "video"
		? { visual: { type: "video", url: first.url }, audio }
		: { visual: { type: "image", url: first.url }, audio };
}

/**
 * 从作品中提取媒体信息（用于详情页）
 * 优先级：第一个视频附件 > 第一个图片附件 > 封面图 > 网页快照（§12）
 */
export function getSubmissionMediaForDetail(
	submission: EventSubmission,
): VisualMediaType {
	if (submission.attachments.length > 0) {
		// 优先查找视频
		const video = submission.attachments.find(
			(a) => a.fileType === "video",
		);
		if (video) {
			return {
				type: "video",
				url: video.fileUrl,
				name: video.fileName,
			};
		}

		// 其次查找图片
		const image = submission.attachments.find(
			(a) => a.fileType === "image",
		);
		if (image) {
			return {
				type: "image",
				url: image.fileUrl,
				name: image.fileName,
				origin: "attachment",
			};
		}
	}

	// 最后使用封面图
	if (submission.coverImage) {
		return {
			type: "image",
			url: submission.coverImage,
			name: submission.name,
			origin: "cover",
		};
	}

	// 封面图也没有时用网页快照兜底
	if (submission.pageSnapshot?.url) {
		return {
			type: "image",
			url: submission.pageSnapshot.url,
			name: submission.name,
			origin: "snapshot",
		};
	}

	return null;
}

/**
 * 从作品中提取音频附件
 */
export function getSubmissionAudio(
	submission: EventSubmission,
): AudioMediaType {
	const attachments = (submission.attachments ?? [])
		.slice()
		.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

	return (
		attachments.find((attachment) => attachment.fileType === "audio") ??
		null
	);
}
