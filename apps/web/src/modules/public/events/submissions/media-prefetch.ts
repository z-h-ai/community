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
	private readonly maxBytes: number;

	constructor(options: { maxBytes?: number } = {}) {
		this.maxBytes = options.maxBytes ?? PREFETCH_MAX_BYTES;
	}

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
		// 已预取过：直接复用，不重复请求、不新建 object URL（StrictMode 双执行等场景）
		if (this.urls.has(target.url)) {
			return true;
		}
		if (target.sizeBytes > this.maxBytes) {
			return false;
		}
		try {
			const response = await fetch(target.url, {
				signal,
				credentials: "same-origin",
			});
			if (!response.ok || !response.body) {
				return false;
			}
			// 声明大小已知时按响应头提前中止；未知（分块传输）则边读边计数
			const declared = Number(
				response.headers.get("content-length") ?? "0",
			);
			if (declared > this.maxBytes) {
				await response.body.cancel();
				return false;
			}
			const reader = response.body.getReader();
			const parts: Uint8Array[] = [];
			let received = 0;
			for (;;) {
				const { done, value } = await reader.read();
				if (done) {
					break;
				}
				received += value.byteLength;
				if (received > this.maxBytes) {
					await reader.cancel().catch(() => {});
					return false;
				}
				parts.push(value);
			}
			// 合并为单块连续缓冲后再建 Blob（Uint8Array<ArrayBufferLike> 不满足 BlobPart）
			const merged = new Uint8Array(received);
			let offset = 0;
			for (const part of parts) {
				merged.set(part, offset);
				offset += part.byteLength;
			}
			this.urls.set(target.url, URL.createObjectURL(new Blob([merged])));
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
