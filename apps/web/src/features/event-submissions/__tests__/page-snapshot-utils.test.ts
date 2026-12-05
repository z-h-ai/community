import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * add-event-submission-showcase §8–§10：网页快照客户端纯工具回归。
 * 覆盖：支持性判断、文件校验、粘贴取图、上传路径、提交载荷裁决
 * （「未改动不发」：一致 → undefined，新增/变化 → 对象，移除 → null）。
 */
import {
	buildPageSnapshotUploadPath,
	isScreenCaptureSupported,
	pickImageFromClipboard,
	resolvePageSnapshotPayload,
	validatePageSnapshotFile,
} from "../page-snapshot-utils";
import type { SubmissionPageSnapshot } from "../types";

afterEach(() => {
	vi.unstubAllGlobals();
});

function makeSnapshot(
	overrides: Partial<SubmissionPageSnapshot> = {},
): SubmissionPageSnapshot {
	return {
		url: "https://cdn.example.com/snap.jpg",
		capturedAt: "2026-12-05T06:30:00.000Z",
		width: 1920,
		height: 1080,
		source: "capture",
		...overrides,
	};
}

describe("isScreenCaptureSupported", () => {
	it("getDisplayMedia 可用时返回 true", () => {
		vi.stubGlobal("navigator", {
			mediaDevices: { getDisplayMedia: () => undefined },
		});
		expect(isScreenCaptureSupported()).toBe(true);
	});

	it("mediaDevices 不存在时返回 false", () => {
		vi.stubGlobal("navigator", {});
		expect(isScreenCaptureSupported()).toBe(false);
	});

	it("mediaDevices 缺 getDisplayMedia 时返回 false", () => {
		vi.stubGlobal("navigator", { mediaDevices: {} });
		expect(isScreenCaptureSupported()).toBe(false);
	});

	it("访问 navigator 抛异常时返回 false", () => {
		vi.stubGlobal("navigator", {});
		Object.defineProperty(globalThis, "navigator", {
			configurable: true,
			get() {
				throw new Error("boom");
			},
		});
		expect(isScreenCaptureSupported()).toBe(false);
	});
});

describe("validatePageSnapshotFile", () => {
	it("图片文件返回 null", () => {
		const file = new File(["hello"], "snapshot.png", {
			type: "image/png",
		});
		expect(validatePageSnapshotFile(file)).toBeNull();
	});

	it("非图片文件返回「请上传图片文件」", () => {
		const file = new File(["x"], "notes.txt", { type: "text/plain" });
		expect(validatePageSnapshotFile(file)).toBe("请上传图片文件");
	});

	it("type 为空的文件按非图片拒绝", () => {
		const file = new File(["x"], "no-type");
		expect(validatePageSnapshotFile(file)).toBe("请上传图片文件");
	});

	it("超过 10MB 返回「图片大小不能超过 10MB」", () => {
		const file = new File(
			[new Uint8Array(10 * 1024 * 1024 + 1)],
			"big.png",
			{ type: "image/png" },
		);
		expect(validatePageSnapshotFile(file)).toBe("图片大小不能超过 10MB");
	});

	it("正好 10MB 的图片合法", () => {
		const file = new File([new Uint8Array(10 * 1024 * 1024)], "edge.jpg", {
			type: "image/jpeg",
		});
		expect(validatePageSnapshotFile(file)).toBeNull();
	});
});

interface FakeClipboardItem {
	kind: string;
	type: string;
	file: File | null;
}

function fakeClipboardData(items: FakeClipboardItem[]): DataTransfer {
	return {
		items: items.map((item) => ({
			kind: item.kind,
			type: item.type,
			getAsFile: () => item.file,
		})),
	} as unknown as DataTransfer;
}

describe("pickImageFromClipboard", () => {
	const png = new File(["png"], "pasted.png", { type: "image/png" });

	it("clipboardData 为 null 返回 null", () => {
		expect(pickImageFromClipboard(null)).toBeNull();
	});

	it("没有 items 返回 null", () => {
		expect(
			pickImageFromClipboard({} as unknown as DataTransfer),
		).toBeNull();
	});

	it("items 为空返回 null", () => {
		expect(pickImageFromClipboard(fakeClipboardData([]))).toBeNull();
	});

	it("取到第一张图片文件", () => {
		expect(
			pickImageFromClipboard(
				fakeClipboardData([
					{ kind: "file", type: "image/png", file: png },
				]),
			),
		).toBe(png);
	});

	it("文本条目被跳过，取后面的图片", () => {
		expect(
			pickImageFromClipboard(
				fakeClipboardData([
					{ kind: "string", type: "text/plain", file: null },
					{ kind: "file", type: "image/jpeg", file: png },
				]),
			),
		).toBe(png);
	});

	it("非图片的文件条目被跳过", () => {
		const txt = new File(["x"], "a.txt", { type: "text/plain" });
		expect(
			pickImageFromClipboard(
				fakeClipboardData([
					{ kind: "file", type: "text/plain", file: txt },
				]),
			),
		).toBeNull();
	});

	it("getAsFile 返回 null 的图片条目被跳过", () => {
		expect(
			pickImageFromClipboard(
				fakeClipboardData([
					{ kind: "file", type: "image/png", file: null },
				]),
			),
		).toBeNull();
	});
});

describe("buildPageSnapshotUploadPath", () => {
	it("放在活动目录的 page-snapshot 子目录下，保留小写扩展名", () => {
		const path = buildPageSnapshotUploadPath("evt-1", "Frame.PNG");
		expect(path).toMatch(
			/^events\/evt-1\/submissions\/page-snapshot\/evt-1-\d+-[a-z0-9]{2,8}\.png$/,
		);
	});

	it("同一事件两次生成的路径互不相同", () => {
		expect(buildPageSnapshotUploadPath("evt-1", "a.jpg")).not.toBe(
			buildPageSnapshotUploadPath("evt-1", "a.jpg"),
		);
	});

	it("无扩展名的文件省略后缀", () => {
		const path = buildPageSnapshotUploadPath("evt-2", "snapshot");
		expect(path).toMatch(
			/^events\/evt-2\/submissions\/page-snapshot\/evt-2-\d+-[a-z0-9]{2,8}$/,
		);
	});

	it("可疑扩展名被清洗掉（只保留白名单后缀）", () => {
		const path = buildPageSnapshotUploadPath("evt-3", "evil.jpe!g");
		expect(path).toMatch(
			/^events\/evt-3\/submissions\/page-snapshot\/evt-3-\d+-[a-z0-9]{2,8}$/,
		);
		expect(path.endsWith(".jpe!g")).toBe(false);
	});
});

describe("resolvePageSnapshotPayload", () => {
	it("双方都为空 → undefined（不带字段）", () => {
		expect(resolvePageSnapshotPayload(null, null)).toBeUndefined();
		expect(resolvePageSnapshotPayload(undefined, null)).toBeUndefined();
	});

	it("与初始完全一致 → undefined（未改动不发）", () => {
		const snapshot = makeSnapshot();
		expect(resolvePageSnapshotPayload(snapshot, snapshot)).toBeUndefined();
	});

	it("新增（初始为空）→ 完整对象", () => {
		const snapshot = makeSnapshot();
		expect(resolvePageSnapshotPayload(snapshot, null)).toEqual(snapshot);
	});

	it("移除（初始有、现在没有）→ null", () => {
		expect(resolvePageSnapshotPayload(null, makeSnapshot())).toBeNull();
	});

	it("内容变化（换图）→ 新对象", () => {
		const current = makeSnapshot({
			url: "https://cdn.example.com/new.jpg",
		});
		const payload = resolvePageSnapshotPayload(current, makeSnapshot());
		expect(payload).toEqual(current);
	});

	it("截取时间变化也算改动", () => {
		const current = makeSnapshot({
			capturedAt: "2026-12-05T07:00:00.000Z",
		});
		expect(
			resolvePageSnapshotPayload(current, makeSnapshot()),
		).not.toBeUndefined();
	});

	it("undefined 的可选字段归一为 null（对齐服务端 zod 口径）", () => {
		const current = {
			url: "https://cdn.example.com/snap.jpg",
			capturedAt: undefined,
			width: undefined,
			height: undefined,
			source: undefined,
		} as unknown as SubmissionPageSnapshot;
		expect(resolvePageSnapshotPayload(current, null)).toEqual({
			url: "https://cdn.example.com/snap.jpg",
			capturedAt: null,
			width: null,
			height: null,
			source: null,
		});
	});
});
