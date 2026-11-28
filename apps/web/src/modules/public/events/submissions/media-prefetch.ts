import type { EventSubmission } from "@/features/event-submissions/types";
/**
 * PERF-MEDIA-03（2026-11-28 路演）：投屏「下一个作品」媒体预取。
 *
 * 事件：会场弱网下切换作品要现拉整段视频，空白等待明显。此前投屏页只挂载
 * 当前作品的媒体，切换即从零开始下载。这里在播放当前作品时把下一个作品的
 * 视频/音频拉成本地 Blob（object URL），切换时即时起播、可拖动；图片只预热
 * 浏览器缓存。超过 PREFETCH_MAX_BYTES 的文件不预取，交给服务端流式分段加载
 * （PERF-MEDIA-01）。预取是尽力而为：失败、省流量模式一律静默回退到原地址。
 */
import { useEffect, useRef, useState } from "react";
import { getSubmissionMedia } from "./types";

/** 预取上限：单个文件超过则不拉（内存与流量保护） */
export const PREFETCH_MAX_BYTES = 200 * 1024 * 1024;

export type PrefetchTarget = {
	/** blob = 整体拉成 Blob；image = 仅预热浏览器缓存 */
	kind: "blob" | "image";
	url: string;
	/** 声明大小（未知为 0，拉取时再按 Content-Length 兜底） */
	sizeBytes: number;
};

const sizeOfAttachment = (submission: EventSubmission, url: string): number =>
	submission.attachments.find((attachment) => attachment.fileUrl === url)
		?.fileSize ?? 0;

/** 作品需要预取的媒体列表（与投屏取数口径一致：封面 > 首个图片/视频，附音频） */
export const pickPrefetchTargets = (
	submission: EventSubmission,
): PrefetchTarget[] => {
	const media = getSubmissionMedia(submission);
	const targets: PrefetchTarget[] = [];
	if (media.visual?.type === "video") {
		targets.push({
			kind: "blob",
			url: media.visual.url,
			sizeBytes: sizeOfAttachment(submission, media.visual.url),
		});
	} else if (media.visual?.type === "image") {
		targets.push({ kind: "image", url: media.visual.url, sizeBytes: 0 });
	}
	if (media.audio) {
		targets.push({
			kind: "blob",
			url: media.audio.fileUrl,
			sizeBytes: sizeOfAttachment(submission, media.audio.fileUrl),
		});
	}
	return targets;
};

/** 源 URL → object URL 的预取缓存；release 撤销不再需要的 Blob */
export class MediaPrefetchCache {
	private readonly urls = new Map<string, string>();

	get(sourceUrl: string): string | null {
		return this.urls.get(sourceUrl) ?? null;
	}

	async prefetch(
		target: PrefetchTarget,
		signal?: AbortSignal,
	): Promise<boolean> {
		if (target.kind === "image") {
			warmImage(target.url);
			return false;
		}
		if (target.sizeBytes > PREFETCH_MAX_BYTES) {
			return false;
		}
		try {
			const response = await fetch(target.url, {
				signal,
				credentials: "same-origin",
			});
			if (!response.ok) {
				return false;
			}
			// 声明大小未知时按响应头兜底：超限即中止，不把大文件读进内存
			const declared = Number(
				response.headers.get("content-length") ?? "0",
			);
			if (declared > PREFETCH_MAX_BYTES) {
				await response.body?.cancel();
				return false;
			}
			const blob = await response.blob();
			if (blob.size > PREFETCH_MAX_BYTES) {
				return false;
			}
			this.urls.set(target.url, URL.createObjectURL(blob));
			return true;
		} catch {
			// 网络错误 / 中断：预取尽力而为，调用方回退源地址
			return false;
		}
	}

	release(...keep: string[]): void {
		for (const [sourceUrl, objectUrl] of this.urls) {
			if (!keep.includes(sourceUrl)) {
				URL.revokeObjectURL(objectUrl);
				this.urls.delete(sourceUrl);
			}
		}
	}
}

const warmImage = (url: string) => {
	if (typeof Image === "undefined") {
		return;
	}
	const image = new Image();
	image.src = url;
};

type ConnectionLike = { saveData?: boolean };

/**
 * 预取下一个作品的媒体；返回「源 URL → 可直接给 <video>/<audio> 用的地址」
 * 解析函数（已预取则给本地 object URL，否则原地址）。
 */
export function useNextMediaPrefetch(
	submissions: EventSubmission[],
	currentIndex: number,
) {
	const cacheRef = useRef<MediaPrefetchCache | null>(null);
	const [, setTick] = useState(0);
	const currentId = submissions[currentIndex]?.id;
	const nextId = submissions[currentIndex + 1]?.id;

	useEffect(() => {
		if (!cacheRef.current) {
			cacheRef.current = new MediaPrefetchCache();
		}
		const cache = cacheRef.current;
		const current = submissions[currentIndex];
		const next = submissions[currentIndex + 1] ?? null;
		// 只保留「当前 + 下一个」用得到的 Blob，其余立即撤销
		const keep = [
			...(current ? pickPrefetchTargets(current) : []),
			...(next ? pickPrefetchTargets(next) : []),
		].map((target) => target.url);
		cache.release(...keep);
		if (!next) {
			return;
		}
		// 省流量模式不预拉大文件
		const connection =
			typeof navigator === "undefined"
				? undefined
				: (navigator as Navigator & { connection?: ConnectionLike })
						.connection;
		if (connection?.saveData) {
			return;
		}
		const controller = new AbortController();
		void (async () => {
			for (const target of pickPrefetchTargets(next)) {
				try {
					if (await cache.prefetch(target, controller.signal)) {
						setTick((tick) => tick + 1);
					}
				} catch {
					// 预取尽力而为：中断/失败回退原地址
				}
			}
		})();
		return () => controller.abort();
		// 以当前/下一个作品 id 为依赖：列表引用变化不重跑
	}, [currentId, nextId, currentIndex]);

	useEffect(() => () => cacheRef.current?.release(), []);

	return (sourceUrl: string): string =>
		cacheRef.current?.get(sourceUrl) ?? sourceUrl;
}
