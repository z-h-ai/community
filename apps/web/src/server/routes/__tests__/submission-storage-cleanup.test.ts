import { beforeEach, describe, expect, it, vi } from "vitest";

// 评审加固（提交作品展示专题）：提交删除链的存储清理。
//
// 1. isEventObjectUrl：判定引用值是否落在 events/<eventId>/ 前缀下
//    （兼容 /api/uploads/file/<bucket>/<key> 站内路径与受管域名绝对地址）；
// 2. filterUnreferencedStorageRefs：从本提交记录上的引用里筛出不再被其它
//    项目 / 提交引用的对象（同活动内他人的附件也落在同一目录下，只看目录
//    前缀挡不住「把自己的附件改成别人的地址再删作品」的越权删除）；
// 3. DELETE /submissions/:id：清理清单只取请求前库里的记录值，且过滤掉仍被
//    其它记录引用的对象；引用查询失败时跳过物理清理，业务删除照常。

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
		$queryRaw: vi.fn(),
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
import {
	STORAGE_OBJECT_REFERENCE_COLUMNS,
	filterUnreferencedStorageRefs,
	isEventObjectUrl,
} from "../../storage/object-cleanup";
import app from "../event-projects";

const EVENT_ID = "evt_uuid_0001";
const SUBMISSION_ID = "sub_uuid_0001";
const PROJECT_ID = "proj_uuid_0001";
const CAPTAIN_ID = "captain-1";
const BUCKET = config.storage.bucketNames.public;
const MANAGED_HOST = new URL(config.storage.endpoints.public).host;
const EVENT_DIR = `events/${EVENT_ID}/`;
const localUrl = (key: string) => `/api/uploads/file/${BUCKET}/${key}`;
const managedUrl = (key: string) => `https://${MANAGED_HOST}/${BUCKET}/${key}`;

let attachments: Array<{ fileUrl: string; fileType: string }>;
let screenshots: string[];

/** 这次 DELETE 上引用清单查询的 SQL 文本与参数 */
function referenceQuery() {
	const query = dbMock.$queryRaw.mock.calls[0][0] as {
		strings: readonly string[];
		values: unknown[];
	};
	return { sql: query.strings.join("?"), values: query.values };
}

/** 引用清单查询返回的一行；recordId 标识引用来自哪条记录 */
function referenceRow(
	kind: string,
	column: string,
	ref: string | null,
	recordId = "other-record",
) {
	return {
		kind,
		column,
		recordId,
		ref,
		ownerId: "someone-else",
		projectOwnerId: null,
		projectMembers: null,
		organizationAdmins: null,
		organizerId: null,
	};
}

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
			shortId: "sh0rt1d",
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
	dbMock.$queryRaw.mockResolvedValue([]);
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

describe("filterUnreferencedStorageRefs：仍被其它记录引用的对象不删", () => {
	const scope = { prefixes: [EVENT_DIR], bucket: BUCKET };

	it("无其它引用 → 活动目录内的引用全部可删，保持原顺序并按对象去重", () => {
		expect(
			filterUnreferencedStorageRefs(
				[
					localUrl(`${EVENT_DIR}submissions/a.png`),
					managedUrl(`${EVENT_DIR}submissions/a.png`),
					localUrl(`${EVENT_DIR}custom-fields/b.pdf`),
				],
				[],
				scope,
			),
		).toEqual([
			localUrl(`${EVENT_DIR}submissions/a.png`),
			localUrl(`${EVENT_DIR}custom-fields/b.pdf`),
		]);
	});

	it("同活动他人的对象：写法不同（绝对地址 / 裸 path / JSON 文本）也算被引用", () => {
		const own = localUrl(`${EVENT_DIR}custom-fields/victim.png`);
		const victimObject = `${EVENT_DIR}custom-fields/victim.png`;
		for (const other of [
			managedUrl(victimObject),
			victimObject,
			JSON.stringify({
				title: "他人作品",
				screenshots: [managedUrl(victimObject)],
			}),
		]) {
			expect(
				filterUnreferencedStorageRefs([own], [other], scope),
				other,
			).toEqual([]);
		}
	});

	it("同目录下的其它文件不算引用", () => {
		expect(
			filterUnreferencedStorageRefs(
				[localUrl(`${EVENT_DIR}custom-fields/a.png`)],
				[
					managedUrl(`${EVENT_DIR}custom-fields/b.png`),
					`${EVENT_DIR}custom-fields/a.pdf`,
				],
				scope,
			),
		).toEqual([localUrl(`${EVENT_DIR}custom-fields/a.png`)]);
	});

	it("跨活动 / 活动目录外 / 外部链接 / 空值不会进清理清单", () => {
		expect(
			filterUnreferencedStorageRefs(
				[
					localUrl("events/evt_other/submissions/a.png"),
					localUrl(`avatars/${CAPTAIN_ID}.png`),
					"https://github.com/some/a.png",
					null,
					undefined,
					"",
				],
				[],
				scope,
			),
		).toEqual([]);
	});
});

describe("DELETE /submissions/:id · 只清理本活动目录下不再被引用的对象", () => {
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

	it("没有任何活动目录内对象时不发引用查询，也不触发清理", async () => {
		attachments = [
			{
				fileUrl: `/api/uploads/file/${BUCKET}/events/evt_other/submissions/a.png`,
				fileType: "image",
			},
		];
		screenshots = ["https://github.com/some/external.png"];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(dbMock.$queryRaw).not.toHaveBeenCalled();
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});

	it("同活动内被他人作品引用的附件不删（把自己的附件改成别人的地址再删作品）", async () => {
		// 他人作品上的引用是受管域名绝对地址，与本记录的站内路径写法不同
		dbMock.$queryRaw.mockResolvedValue([
			referenceRow(
				"project",
				"project_attachment.fileUrl",
				managedUrl(`${EVENT_DIR}custom-fields/victim.png`),
			),
		]);
		attachments = [
			{
				fileUrl: localUrl(`${EVENT_DIR}custom-fields/victim.png`),
				fileType: "image",
			},
			{
				fileUrl: localUrl(`${EVENT_DIR}submissions/mine.png`),
				fileType: "image",
			},
		];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort).toHaveBeenCalledTimes(1);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([
			localUrl(`${EVENT_DIR}submissions/mine.png`),
		]);
	});

	it("被他人作品快照 JSON / 他人提交网页快照引用的截图不删，全部被引用时不触发清理", async () => {
		dbMock.$queryRaw.mockResolvedValue([
			referenceRow(
				"submission",
				"event_project_submission.projectSnapshot",
				JSON.stringify({
					title: "他人作品",
					screenshots: [managedUrl(`${EVENT_DIR}submissions/s1.png`)],
				}),
			),
			referenceRow(
				"submission",
				"event_project_submission.pageSnapshotUrl",
				`${EVENT_DIR}submissions/page-snapshot/s2.png`,
			),
			referenceRow("project", "project.screenshots", null),
		]);
		screenshots = [
			localUrl(`${EVENT_DIR}submissions/s1.png`),
			localUrl(`${EVENT_DIR}submissions/page-snapshot/s2.png`),
		];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});

	it("被他人活动照片 / 活动封面这类记录引用的附件同样不删", async () => {
		dbMock.$queryRaw.mockResolvedValue([
			referenceRow(
				"photo",
				"event_photo.imageUrl",
				managedUrl(`${EVENT_DIR}photos/compressed_1.png`),
			),
			referenceRow(
				"guarded",
				"event.coverImage",
				managedUrl(`${EVENT_DIR}cover.png`),
			),
		]);
		attachments = [
			{
				fileUrl: localUrl(`${EVENT_DIR}photos/compressed_1.png`),
				fileType: "image",
			},
			{
				fileUrl: localUrl(`${EVENT_DIR}cover.png`),
				fileType: "image",
			},
			{
				fileUrl: localUrl(`${EVENT_DIR}submissions/mine.png`),
				fileType: "image",
			},
		];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([
			localUrl(`${EVENT_DIR}submissions/mine.png`),
		]);
	});

	it("本提交自己的 project / submission 行上的引用不算「其它记录引用」", async () => {
		const mine = `${EVENT_DIR}submissions/mine.png`;
		dbMock.$queryRaw.mockResolvedValue([
			referenceRow(
				"project",
				"project_attachment.fileUrl",
				managedUrl(mine),
				PROJECT_ID,
			),
			referenceRow(
				"submission",
				"event_project_submission.projectSnapshot",
				JSON.stringify({ screenshots: [managedUrl(mine)] }),
				SUBMISSION_ID,
			),
		]);
		attachments = [{ fileUrl: localUrl(mine), fileType: "image" }];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([
			localUrl(mine),
		]);
	});

	it("引用查询失败 → 跳过物理清理，业务删除照常提交", async () => {
		dbMock.$queryRaw.mockRejectedValue(new Error("db down"));
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
		attachments = [
			{
				fileUrl: localUrl(`${EVENT_DIR}submissions/mine.png`),
				fileType: "image",
			},
		];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(txMock.eventProjectSubmission.delete).toHaveBeenCalledWith({
			where: { id: SUBMISSION_ID },
		});
		expect(txMock.project.delete).toHaveBeenCalledWith({
			where: { id: PROJECT_ID },
		});
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
		expect(warn).toHaveBeenCalledWith(
			"Failed to look up storage references before submission cleanup",
			{ submissionId: SUBMISSION_ID, error: expect.any(Error) },
		);
		warn.mockRestore();
	});

	it("经短链进入提交页上传的附件（events/<短链 id>/）也清理，并按短链目录查引用", async () => {
		const viaShortId = localUrl("events/sh0rt1d/submissions/mine.png");
		dbMock.$queryRaw.mockResolvedValue([]);
		attachments = [{ fileUrl: viaShortId, fileType: "image" }];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([
			viaShortId,
		]);
		const query = dbMock.$queryRaw.mock.calls[0][0] as {
			values: unknown[];
		};
		expect([
			...new Set(
				query.values.filter((value) =>
					String(value).startsWith("events/"),
				),
			),
		]).toEqual(["events/sh0rt1d/"]);
	});

	it("同一附件地址用于本人另一个提交：那个提交还在时保留，删掉它之后才清理", async () => {
		const shared = localUrl(`${EVENT_DIR}submissions/shared.png`);
		attachments = [{ fileUrl: shared, fileType: "image" }];

		// 第一次删：另一个提交（sub_other，自己的另一个作品）还引用着
		dbMock.$queryRaw.mockResolvedValue([
			referenceRow(
				"submission",
				"event_project_submission.pageSnapshotUrl",
				managedUrl(`events/${EVENT_ID}/submissions/shared.png`),
				"sub_other",
			),
		]);
		expect((await deleteSubmission()).status).toBe(200);
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();

		// 第二次删那个提交：没有别的引用了，照常清理
		dbMock.$queryRaw.mockResolvedValue([]);
		expect((await deleteSubmission()).status).toBe(200);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([
			shared,
		]);
	});

	it("组织者删除他人提交：清理规则相同（只清不再被引用的对象）", async () => {
		// canManageSubmission：活动组织者可管理；会话用户换成组织者
		getSession.mockResolvedValue({ user: { id: "organizer-1" } });
		dbMock.member.findUnique.mockResolvedValue(null);
		const mine = localUrl(`${EVENT_DIR}submissions/mine.png`);
		dbMock.$queryRaw.mockResolvedValue([
			referenceRow(
				"project",
				"project_attachment.fileUrl",
				managedUrl(`${EVENT_DIR}submissions/victim.png`),
			),
		]);
		attachments = [
			{
				fileUrl: localUrl(`${EVENT_DIR}submissions/victim.png`),
				fileType: "image",
			},
			{ fileUrl: mine, fileType: "image" },
		];

		const res = await deleteSubmission();

		expect(res.status).toBe(200);
		expect(deleteStoredObjectsBestEffort.mock.calls[0][0]).toEqual([mine]);
	});

	it("引用查询覆盖清单里的每一列，筛选词是活动目录，且在事务之前取走", async () => {
		attachments = [
			{
				fileUrl: localUrl(`${EVENT_DIR}submissions/mine.png`),
				fileType: "image",
			},
		];

		await deleteSubmission();

		const { sql, values } = referenceQuery();
		const managed = Object.keys(STORAGE_OBJECT_REFERENCE_COLUMNS.managed);
		const guarded = STORAGE_OBJECT_REFERENCE_COLUMNS.guarded.map(
			({ table, column }) => `${table}.${column}`,
		);
		// 能判定属主的列以字面量写进 SQL，一律视为他人在用的列按参数传入
		for (const label of managed) {
			expect(sql, label).toContain(`'${label}'`);
		}
		// 认不出的写法来源也在查询里：正文列按原文包含来查
		expect(sql).toContain('strpos(p."description"');
		expect(sql).toContain('strpos(s."description"');
		for (const label of guarded) {
			expect(values, label).toContain(label);
		}
		expect(sql.match(/ strpos\(/g)).toHaveLength(
			managed.length + guarded.length,
		);
		// 用户可控的入参只有活动目录
		const needles = values.filter(
			(value) => !guarded.includes(String(value)),
		);
		expect([...new Set(needles)]).toEqual([EVENT_DIR]);
		// 引用清单在事务提交前取走（事务会级联删掉 attachments 行）
		expect(dbMock.$queryRaw.mock.invocationCallOrder[0]).toBeLessThan(
			dbMock.$transaction.mock.invocationCallOrder[0],
		);
	});
});
