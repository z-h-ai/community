import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * PERF-MEDIA-03：路演投屏「下一个作品」媒体预取（纯逻辑回归）。
 *
 * 事件（2026-11-28）：会场弱网下切换作品要现拉整段视频，空白等待明显。
 * 播放当前作品时把下一个作品的主媒体拉成本地 Blob，切换时即时起播、可拖动。
 * 这里断言：取哪些媒体、超限不拉、失败不抛、不保留的 Blob 被释放。
 */
import type { EventSubmission } from "@/features/event-submissions/types";
import {
	MediaPrefetchCache,
	PREFETCH_MAX_BYTES,
	pickPrefetchTargets,
} from "../media-prefetch";

const attachment = (over: Partial<EventSubmission["attachments"][number]>) => ({
	id: "a1",
	fileName: "a.mp4",
	fileUrl: "/api/uploads/file/b/a.mp4",
	fileType: "video",
	fileSize: 10,
	order: 0,
	...over,
});

const submission = (over: Partial<EventSubmission>) =>
	({
		id: "s1",
		submissionId: "s1",
		projectId: "p1",
		eventId: "e1",
		name: "作品",
		communityUseAuthorization: true,
		status: "SUBMITTED",
		voteCount: 0,
		attachments: [],
		teamLeader: null,
		teamMembers: [],
		teamSize: 1,
		submitter: { id: "u1", name: "作者" },
		event: { id: "e1", title: "活动" },
		...over,
	}) as EventSubmission;

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

describe("pickPrefetchTargets（选哪些媒体预取）", () => {
	it("视频附件 → 整体拉 Blob", () => {
		const targets = pickPrefetchTargets(
			submission({ attachments: [attachment({ fileType: "video" })] }),
		);
		expect(targets).toEqual([
			{ kind: "blob", url: "/api/uploads/file/b/a.mp4", sizeBytes: 10 },
		]);
	});

	it("封面图 → 只预热浏览器缓存，不拉 Blob", () => {
		const targets = pickPrefetchTargets(
			submission({ coverImage: "/api/uploads/file/b/cover.png" }),
		);
		expect(targets).toEqual([
			{
				kind: "image",
				url: "/api/uploads/file/b/cover.png",
				sizeBytes: 0,
			},
		]);
	});

	it("纯音频作品 → 音频整体拉 Blob", () => {
		const targets = pickPrefetchTargets(
			submission({
				attachments: [
					attachment({
						id: "a2",
						fileName: "song.mp3",
						fileUrl: "/api/uploads/file/b/song.mp3",
						fileType: "audio",
						fileSize: 4096,
					}),
				],
			}),
		);
		expect(targets).toEqual([
			{
				kind: "blob",
				url: "/api/uploads/file/b/song.mp3",
				sizeBytes: 4096,
			},
		]);
	});

	it("没有任何媒体 → 空数组", () => {
		expect(pickPrefetchTargets(submission({}))).toEqual([]);
	});
});

describe("MediaPrefetchCache（拉取 / 超限 / 失败 / 释放）", () => {
	const stubObjectUrl = () => {
		let seq = 0;
		const create = vi.fn(() => `blob:mock-${++seq}`);
		const revoke = vi.fn();
		vi.stubGlobal("URL", {
			...URL,
			createObjectURL: create,
			revokeObjectURL: revoke,
		});
		return { create, revoke };
	};

	it("拉取成功 → 以源 URL 为键返回 object URL", async () => {
		const { create } = stubObjectUrl();
		const fetchMock = vi.fn(
			async () =>
				new Response(new Blob([new Uint8Array(16)]), { status: 200 }),
		);
		vi.stubGlobal("fetch", fetchMock);
		const cache = new MediaPrefetchCache();
		const target = {
			kind: "blob" as const,
			url: "/api/uploads/file/b/a.mp4",
			sizeBytes: 16,
		};
		await expect(cache.prefetch(target)).resolves.toBe(true);
		expect(cache.get("/api/uploads/file/b/a.mp4")).toBe("blob:mock-1");
		expect(create).toHaveBeenCalledTimes(1);
	});

	it("声明大小已超上限 → 不发请求", async () => {
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		const cache = new MediaPrefetchCache();
		await expect(
			cache.prefetch({
				kind: "blob",
				url: "/api/uploads/file/b/huge.mp4",
				sizeBytes: PREFETCH_MAX_BYTES + 1,
			}),
		).resolves.toBe(false);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(cache.get("/api/uploads/file/b/huge.mp4")).toBeNull();
	});

	it("声明大小未知但响应 Content-Length 超限 → 中止，不占内存", async () => {
		stubObjectUrl();
		const body = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new Uint8Array(8));
			},
		});
		const cancel = vi.spyOn(body, "cancel");
		const fetchMock = vi.fn(
			async () =>
				new Response(body, {
					status: 200,
					headers: {
						"Content-Length": String(PREFETCH_MAX_BYTES + 1),
					},
				}),
		);
		vi.stubGlobal("fetch", fetchMock);
		const cache = new MediaPrefetchCache();
		await expect(
			cache.prefetch({
				kind: "blob",
				url: "/api/uploads/file/b/unknown.mp4",
				sizeBytes: 0,
			}),
		).resolves.toBe(false);
		expect(cancel).toHaveBeenCalled();
		expect(cache.get("/api/uploads/file/b/unknown.mp4")).toBeNull();
	});

	it("请求失败（网络错误 / 非 2xx）→ 返回 false，不抛出", async () => {
		stubObjectUrl();
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => {
				throw new TypeError("offline");
			}),
		);
		const cache = new MediaPrefetchCache();
		await expect(
			cache.prefetch({ kind: "blob", url: "/x", sizeBytes: 1 }),
		).resolves.toBe(false);

		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response("nope", { status: 404 })),
		);
		await expect(
			cache.prefetch({ kind: "blob", url: "/y", sizeBytes: 1 }),
		).resolves.toBe(false);
	});

	it("图片目标只预热，不建 Blob", async () => {
		const { create } = stubObjectUrl();
		const fetchMock = vi.fn();
		vi.stubGlobal("fetch", fetchMock);
		const cache = new MediaPrefetchCache();
		await expect(
			cache.prefetch({ kind: "image", url: "/c.png", sizeBytes: 0 }),
		).resolves.toBe(false);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(create).not.toHaveBeenCalled();
	});

	it("release 只保留指定 URL，其余撤销并清空", async () => {
		const { revoke } = stubObjectUrl();
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response(new Blob([new Uint8Array(4)]))),
		);
		const cache = new MediaPrefetchCache();
		await cache.prefetch({ kind: "blob", url: "/a", sizeBytes: 4 });
		await cache.prefetch({ kind: "blob", url: "/b", sizeBytes: 4 });
		cache.release("/b");
		expect(cache.get("/a")).toBeNull();
		expect(cache.get("/b")).toBe("blob:mock-2");
		expect(revoke).toHaveBeenCalledTimes(1);
		expect(revoke).toHaveBeenCalledWith("blob:mock-1");
	});
});

describe("审查跟进：重复预取与无 Content-Length 的超限流", () => {
	it("同一源 URL 重复预取：直接复用，不重复请求、不新建 object URL", async () => {
		const { create } = (() => {
			let seq = 0;
			const create = vi.fn(() => `blob:dup-${++seq}`);
			vi.stubGlobal("URL", {
				...URL,
				createObjectURL: create,
				revokeObjectURL: vi.fn(),
			});
			return { create };
		})();
		const fetchMock = vi.fn(
			async () => new Response(new Blob([new Uint8Array(4)])),
		);
		vi.stubGlobal("fetch", fetchMock);
		const cache = new MediaPrefetchCache();
		const target = { kind: "blob" as const, url: "/dup.mp4", sizeBytes: 4 };
		await expect(cache.prefetch(target)).resolves.toBe(true);
		await expect(cache.prefetch(target)).resolves.toBe(true);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(create).toHaveBeenCalledTimes(1);
		expect(cache.get("/dup.mp4")).toBe("blob:dup-1");
	});

	it("响应无 Content-Length（分块传输）且内容超限：边读边中止，不整包进内存", async () => {
		vi.stubGlobal("URL", {
			...URL,
			createObjectURL: vi.fn(),
			revokeObjectURL: vi.fn(),
		});
		let pulled = 0;
		const cancel = vi.fn();
		const body = new ReadableStream<Uint8Array>({
			pull(controller) {
				// 惰性产出 64KB 分块（共 64 块 = 4MB）：只有被读取才会增长。
				// 必须有限：无限流会在「整包读入」的旧实现上饿死事件循环
				if (pulled >= 64) {
					controller.close();
					return;
				}
				pulled += 1;
				controller.enqueue(new Uint8Array(64 * 1024));
			},
			cancel,
		});
		vi.stubGlobal(
			"fetch",
			vi.fn(async () => new Response(body, { status: 200 })),
		);
		const cache = new MediaPrefetchCache({ maxBytes: 256 * 1024 });
		await expect(
			cache.prefetch({ kind: "blob", url: "/chunked.mp4", sizeBytes: 0 }),
		).resolves.toBe(false);
		expect(cancel).toHaveBeenCalled();
		// 远小于读完 64 块所需的次数：证明确实是边读边中止，而不是整包读完才拒绝
		expect(pulled).toBeLessThan(16);
		expect(cache.get("/chunked.mp4")).toBeNull();
	});
});
