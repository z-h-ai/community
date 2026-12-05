import { beforeEach, describe, expect, it, vi } from "vitest";

// 评审加固（提交作品展示专题）：提交删除链的存储清理。
//
// 1. isEventObjectUrl：判定引用值是否落在 events/<eventId>/ 前缀下
//    （兼容 /api/uploads/file/<bucket>/<key> 站内路径与受管域名绝对地址）；
// 2. DELETE /submissions/:id：附件/截图引用是客户端可传字段，可能指向本站
//    任意对象，只有确认落在当前活动目录下的才进物理删除，其余交给
//    scripts/storage-orphan-audit.ts 盘点兜底。

const {
	getSession,
	findEventByIdOrShortId,
	deleteStoredObjectsBestEffort,
	dbMock,
	txMock,
} = vi.hoisted(() => {
	const txMock = {
		eventProjectSubmission: { delete: vi.fn() },
		project: { delete: vi.fn() },
	};
	const dbMock = {
		$transaction: vi.fn(),
		eventProjectSubmission: { findUnique: vi.fn() },
		member: { findUnique: vi.fn() },
	};
	return {
		getSession: vi.fn(),
		findEventByIdOrShortId: vi.fn(),
		deleteStoredObjectsBestEffort: vi.fn(),
		dbMock,
		txMock,
	};
});

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@community/lib-server/database", () => ({
	findEventByIdOrShortId,
}));

vi.mock("@community/lib-server/database/prisma", () => ({
	db: dbMock,
}));

vi.mock("@/features/notifications/service", () => ({
	NotificationService: { createNotification: vi.fn() },
}));

vi.mock("@community/lib-server/content-moderation", async (importOriginal) => {
	const actual =
		await importOriginal<
			typeof import("@community/lib-server/content-moderation")
		>();
	return { ...actual, ensureImageSafe: vi.fn() };
});

vi.mock("../../storage/object-cleanup", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("../../storage/object-cleanup")>();
	return { ...actual, deleteStoredObjectsBestEffort };
});

import { config } from "@community/config";
import { isEventObjectUrl } from "../../storage/object-cleanup";
import app from "../event-projects";

const EVENT_ID = "evt_uuid_0001";
const SUBMISSION_ID = "sub_uuid_0001";
const PROJECT_ID = "proj_uuid_0001";
const CAPTAIN_ID = "captain-1";
const BUCKET = config.storage.bucketNames.public;
const MANAGED_HOST = new URL(config.storage.endpoints.public).host;

let attachments: Array<{ fileUrl: string; fileType: string }>;
let screenshots: string[];

function storedSubmission() {
	return {
		id: SUBMISSION_ID,
		eventId: EVENT_ID,
		projectId: PROJECT_ID,
		userId: CAPTAIN_ID,
		project: {
			id: PROJECT_ID,
			userId: CAPTAIN_ID,
			attachments,
			screenshots,
		},
		event: {
			id: EVENT_ID,
			organizerId: "organizer-1",
			organizationId: null,
			submissionsEnabled: true,
		},
	};
}

function deleteSubmission() {
	return app.request(`/submissions/${SUBMISSION_ID}`, {
		method: "DELETE",
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue({ user: { id: CAPTAIN_ID } });
	attachments = [];
	screenshots = [];
	dbMock.$transaction.mockImplementation(async (run) => run(txMock));
	dbMock.eventProjectSubmission.findUnique.mockImplementation(async () =>
		storedSubmission(),
	);
	txMock.eventProjectSubmission.delete.mockResolvedValue({});
	txMock.project.delete.mockResolvedValue({});
	deleteStoredObjectsBestEffort.mockResolvedValue({
		deleted: 0,
		failed: 0,
		skipped: 0,
	});
});

describe("isEventObjectUrl：活动目录前缀判定", () => {
	it("站内回读路径 / 受管域名绝对地址 / 裸 storage path 落在本活动目录下 → true", () => {
		for (const url of [
			`/api/uploads/file/${BUCKET}/events/${EVENT_ID}/submissions/a.png`,
			`/api/uploads/file/${BUCKET}/events/${EVENT_ID}/custom-fields/a.png`,
			`https://${MANAGED_HOST}/${BUCKET}/events/${EVENT_ID}/submissions/a.png`,
			`events/${EVENT_ID}/submissions/a.png`,
		]) {
			expect(isEventObjectUrl(url, EVENT_ID, BUCKET), url).toBe(true);
		}
	});

	it("其它活动目录 / 活动目录外对象 → false", () => {
		for (const url of [
			`/api/uploads/file/${BUCKET}/events/evt_other/submissions/a.png`,
			`/api/uploads/file/${BUCKET}/avatars/${CAPTAIN_ID}.png`,
			`https://${MANAGED_HOST}/${BUCKET}/events/evt_other/submissions/a.png`,
			`events/${EVENT_ID.slice(0, -1)}/submissions/a.png`,
		]) {
			expect(isEventObjectUrl(url, EVENT_ID, BUCKET), url).toBe(false);
		}
	});

	it("外部链接 / 空值 → false", () => {
		expect(
			isEventObjectUrl(
				"https://github.com/some/repo/a.png",
				EVENT_ID,
				BUCKET,
			),
		).toBe(false);
		expect(isEventObjectUrl(null, EVENT_ID, BUCKET)).toBe(false);
		expect(isEventObjectUrl("", EVENT_ID, BUCKET)).toBe(false);
	});
});

describe("DELETE /submissions/:id · 只清理本活动目录下的对象", () => {
	it("活动目录内的附件/截图进清理，跨活动与外部引用被过滤", async () => {
		attachments = [
			{
				fileUrl: `/api/uploads/file/${BUCKET}/events/${EVENT_ID}/submissions/a.png`,
				fileType: "image",
			},
			{
				fileUrl: `/api/uploads/file/${BUCKET}/events/evt_other/submissions/b.png`,
				fileType: "image",
			},
			{
				fileUrl: "https://github.com/some/external.png",
				fileType: "image",
			},
			{
				fileUrl: `https://${MANAGED_HOST}/${BUCKET}/events/${EVENT_ID}/custom-fields/c.png`,
				fileType: "image",
			},
		];
		screenshots = [
			`/api/uploads/file/${BUCKET}/events/${EVENT_ID}/submissions/d.png`,
			`/api/uploads/file/${BUCKET}/avatars/${CAPTAIN_ID}.png`,
		];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort).toHaveBeenCalledTimes(1);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([
			`/api/uploads/file/${BUCKET}/events/${EVENT_ID}/submissions/a.png`,
			`https://${MANAGED_HOST}/${BUCKET}/events/${EVENT_ID}/custom-fields/c.png`,
			`/api/uploads/file/${BUCKET}/events/${EVENT_ID}/submissions/d.png`,
		]);
	});

	it("没有任何活动目录内对象时不触发清理", async () => {
		attachments = [
			{
				fileUrl: `/api/uploads/file/${BUCKET}/events/evt_other/submissions/a.png`,
				fileType: "image",
			},
		];
		screenshots = ["https://github.com/some/external.png"];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});
});
