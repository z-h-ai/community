import { describe, expect, it } from "vitest";

/**
 * add-event-submission-showcase §12：投屏 / 详情媒体链（纯逻辑回归）。
 * 投屏链：网页快照 → 封面图 → 第一个图片/视频附件 → 第一个视频附件（按 url 去重）；
 * 详情链：视频 > 图片 > 封面图 > 网页快照；audio 提取规则不变。
 */
import type { EventSubmission } from "@/features/event-submissions/types";
import {
	getSlideMedia,
	getSubmissionMedia,
	getSubmissionMediaForDetail,
} from "../types";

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

const pageSnapshot = (url: string) => ({
	url,
	capturedAt: "2026-01-01T00:00:00.000Z",
	width: 1920,
	height: 1080,
	source: "capture" as const,
});

describe("getSlideMedia（投屏媒体链）", () => {
	it("只有快照 → items 只含 snapshot，visual 映射为 image", () => {
		const s = submission({
			pageSnapshot: pageSnapshot("/api/uploads/snapshots/s1.png"),
		});
		expect(getSlideMedia(s)).toEqual({
			items: [{ kind: "snapshot", url: "/api/uploads/snapshots/s1.png" }],
			audio: null,
		});
		expect(getSubmissionMedia(s).visual).toEqual({
			type: "image",
			url: "/api/uploads/snapshots/s1.png",
		});
	});

	it("快照 + 封面 → 顺序为 snapshot 在前、cover 在后", () => {
		const items = getSlideMedia(
			submission({
				pageSnapshot: pageSnapshot("/snap.png"),
				coverImage: "/cover.png",
			}),
		).items;
		expect(items).toEqual([
			{ kind: "snapshot", url: "/snap.png" },
			{ kind: "cover", url: "/cover.png" },
		]);
	});

	it("快照与封面 url 相同 → 去重只保留 snapshot", () => {
		const items = getSlideMedia(
			submission({
				pageSnapshot: pageSnapshot("/same.png"),
				coverImage: "/same.png",
			}),
		).items;
		expect(items).toEqual([{ kind: "snapshot", url: "/same.png" }]);
	});

	it("快照 + 视频附件 → 快照在前，getSubmissionMedia visual 取第一项", () => {
		const s = submission({
			pageSnapshot: pageSnapshot("/snap.png"),
			attachments: [attachment({ fileType: "video", fileUrl: "/v.mp4" })],
		});
		const media = getSlideMedia(s);
		expect(media.items).toEqual([
			{ kind: "snapshot", url: "/snap.png" },
			{ kind: "video", url: "/v.mp4", name: "a.mp4" },
		]);
		expect(getSubmissionMedia(s).visual).toEqual({
			type: "image",
			url: "/snap.png",
		});
	});

	it("只有视频附件 → visual 为 video（与原行为一致）", () => {
		const s = submission({
			attachments: [attachment({ fileType: "video", fileUrl: "/v.mp4" })],
		});
		expect(getSlideMedia(s).items).toEqual([
			{ kind: "video", url: "/v.mp4", name: "a.mp4" },
		]);
		expect(getSubmissionMedia(s)).toEqual({
			visual: { type: "video", url: "/v.mp4" },
			audio: null,
		});
	});

	it("无快照：封面 > 第一个图片/视频附件，与原优先级一致", () => {
		const s = submission({
			coverImage: "/cover.png",
			attachments: [
				attachment({
					id: "a2",
					fileName: "pic.png",
					fileUrl: "/pic.png",
					fileType: "image",
					order: 1,
				}),
			],
		});
		expect(getSlideMedia(s).items).toEqual([
			{ kind: "cover", url: "/cover.png" },
			{ kind: "image", url: "/pic.png", name: "pic.png" },
		]);
		expect(getSubmissionMedia(s).visual).toEqual({
			type: "image",
			url: "/cover.png",
		});
	});

	it("封面 + 演示视频（最常见的组合）→ 两者都在链里，投屏上可以切到视频", () => {
		const s = submission({
			coverImage: "/cover.png",
			attachments: [
				attachment({
					id: "a2",
					fileName: "cover.png",
					fileUrl: "/cover.png",
					fileType: "image",
					order: 0,
				}),
				attachment({
					id: "a3",
					fileName: "demo.mp4",
					fileUrl: "/demo.mp4",
					order: 1,
				}),
			],
		});
		expect(getSlideMedia(s).items).toEqual([
			{ kind: "cover", url: "/cover.png" },
			{ kind: "video", url: "/demo.mp4", name: "demo.mp4" },
		]);
		// 默认显示的仍是第一项（封面），不会自动跳到视频
		expect(getSubmissionMedia(s).visual).toEqual({
			type: "image",
			url: "/cover.png",
		});
	});

	it("视频已是第一个图片/视频附件时只出现一次", () => {
		const items = getSlideMedia(
			submission({
				attachments: [
					attachment({
						id: "a1",
						fileName: "demo.mp4",
						fileUrl: "/demo.mp4",
						order: 0,
					}),
					attachment({
						id: "a2",
						fileName: "late.png",
						fileUrl: "/late.png",
						fileType: "image",
						order: 9,
					}),
				],
			}),
		).items;
		expect(items).toEqual([
			{ kind: "video", url: "/demo.mp4", name: "demo.mp4" },
		]);
	});

	it("附件按 order 排序后取第一个图片/视频", () => {
		const items = getSlideMedia(
			submission({
				attachments: [
					attachment({
						id: "a2",
						fileName: "late.png",
						fileUrl: "/late.png",
						fileType: "image",
						order: 9,
					}),
					attachment({
						id: "a3",
						fileName: "early.png",
						fileUrl: "/early.png",
						fileType: "image",
						order: 1,
					}),
				],
			}),
		).items;
		expect(items).toEqual([
			{ kind: "image", url: "/early.png", name: "early.png" },
		]);
	});

	it("音频附件不进 items，audio 提取规则不变", () => {
		const s = submission({
			attachments: [
				attachment({
					id: "a2",
					fileName: "song.mp3",
					fileUrl: "/song.mp3",
					fileType: "audio",
					mimeType: "audio/mpeg",
					order: 2,
				}),
				attachment({ fileType: "video", fileUrl: "/v.mp4", order: 1 }),
			],
		});
		const media = getSlideMedia(s);
		expect(media.items).toEqual([
			{ kind: "video", url: "/v.mp4", name: "a.mp4" },
		]);
		expect(media.audio?.fileUrl).toBe("/song.mp3");
		expect(media.audio?.mimeType).toBe("audio/mpeg");
		expect(getSubmissionMedia(s).audio?.fileUrl).toBe("/song.mp3");
	});

	it("两个音频附件按 order 取第一个", () => {
		const audio = getSlideMedia(
			submission({
				attachments: [
					attachment({
						id: "a2",
						fileName: "second.mp3",
						fileUrl: "/second.mp3",
						fileType: "audio",
						mimeType: null,
						order: 2,
					}),
					attachment({
						id: "a3",
						fileName: "first.mp3",
						fileUrl: "/first.mp3",
						fileType: "audio",
						mimeType: null,
						order: 1,
					}),
				],
			}),
		).audio;
		expect(audio?.fileUrl).toBe("/first.mp3");
		expect(audio?.mimeType).toBeNull();
	});

	it("什么都没有 → items 为空、visual 为 null", () => {
		const s = submission({});
		expect(getSlideMedia(s)).toEqual({ items: [], audio: null });
		expect(getSubmissionMedia(s)).toEqual({ visual: null, audio: null });
	});
});

describe("getSubmissionMediaForDetail（详情媒体链）", () => {
	it("有视频附件时视频优先，快照排在最后不出现", () => {
		const s = submission({
			pageSnapshot: pageSnapshot("/snap.png"),
			coverImage: "/cover.png",
			attachments: [attachment({ fileType: "video", fileUrl: "/v.mp4" })],
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "video",
			url: "/v.mp4",
			name: "a.mp4",
		});
	});

	it("图片附件标 origin: attachment", () => {
		const s = submission({
			pageSnapshot: pageSnapshot("/snap.png"),
			attachments: [
				attachment({
					fileName: "pic.png",
					fileUrl: "/pic.png",
					fileType: "image",
				}),
			],
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "image",
			url: "/pic.png",
			name: "pic.png",
			origin: "attachment",
		});
	});

	it("只有封面和快照时封面优先，标 origin: cover", () => {
		const s = submission({
			pageSnapshot: pageSnapshot("/snap.png"),
			coverImage: "/cover.png",
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "image",
			url: "/cover.png",
			name: "作品",
			origin: "cover",
		});
	});

	it("无视频、无图片、无封面时用快照兜底，标 origin: snapshot", () => {
		const s = submission({
			pageSnapshot: pageSnapshot("/snap.png"),
			attachments: [
				attachment({
					fileName: "song.mp3",
					fileUrl: "/song.mp3",
					fileType: "audio",
				}),
			],
		});
		expect(getSubmissionMediaForDetail(s)).toEqual({
			type: "image",
			url: "/snap.png",
			name: "作品",
			origin: "snapshot",
		});
	});

	it("什么都没有 → null", () => {
		expect(getSubmissionMediaForDetail(submission({}))).toBeNull();
	});
});
