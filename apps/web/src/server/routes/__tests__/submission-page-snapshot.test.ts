import { beforeEach, describe, expect, it, vi } from "vitest";

// add-event-submission-showcase §8/§11：活动作品提交的网页快照。
//
// 覆盖五块：
// 1. 请求体 pageSnapshot 字段校验（站内路径或 http/https、正整数尺寸、null = 移除）；
// 2. 公开序列化 serializeSubmissionPageSnapshot（无快照 → null，脏 source 兜底）；
// 3. 创建 / 部分更新端点的持久化与图片审核链（快照替换/移除不再物理删旧对象）；
// 4. 快照-only PATCH 不重置审核状态（组织者重截/移除不打回已通过/已获奖作品）；
// 5. 活动关闭「项目链接」时 PATCH 忽略非空快照（与创建同口径）。

const {
	getSession,
	findEventByIdOrShortId,
	ensureImageSafe,
	deleteStoredObjectsBestEffort,
	dbMock,
	txMock,
} = vi.hoisted(() => {
	const txMock = {
		project: { create: vi.fn(), update: vi.fn() },
		projectMember: {
			findMany: vi.fn(),
			createMany: vi.fn(),
			deleteMany: vi.fn(),
		},
		eventProjectSubmission: { create: vi.fn(), update: vi.fn() },
	};
	const dbMock = {
		$transaction: vi.fn(),
		eventProjectSubmission: { findUnique: vi.fn() },
		eventRegistration: { findUnique: vi.fn() },
		member: { findUnique: vi.fn() },
		user: { count: vi.fn() },
	};
	return {
		getSession: vi.fn(),
		findEventByIdOrShortId: vi.fn(),
		ensureImageSafe: vi.fn(),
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
	return { ...actual, ensureImageSafe };
});

vi.mock("../../storage/object-cleanup", async (importOriginal) => {
	const actual =
		await importOriginal<typeof import("../../storage/object-cleanup")>();
	return { ...actual, deleteStoredObjectsBestEffort };
});

import app from "../event-projects";
import {
	createSubmissionSchema,
	pageSnapshotSchema,
	serializeSubmissionPageSnapshot,
	updateSubmissionSchema,
} from "../event-projects";

const EVENT_ID = "evt_uuid_0001";
const SUBMISSION_ID = "sub_uuid_0001";
const PROJECT_ID = "proj_uuid_0001";
const CAPTAIN_ID = "captain-1";
const SNAPSHOT_URL = "https://cdn.example.com/snapshots/old.png";
const NEW_SNAPSHOT_URL = "https://cdn.example.com/snapshots/new.png";
const CAPTURED_AT = "2026-12-05T10:00:00.000Z";

function userRow(id: string) {
	return {
		id,
		name: id,
		image: null,
		username: null,
		email: null,
		bio: null,
		userRoleString: null,
		phoneNumber: null,
		wechatId: null,
		region: null,
		currentWorkOn: null,
	};
}

/** 库内快照 url（null = 没有快照） */
let storedSnapshotUrl: string | null;
/** 库内审核状态（默认待审；快照-only PATCH 用例会改成 APPROVED/AWARDED） */
let storedStatus: string;
/** 活动的投稿表单配置（null = 全部默认启用） */
let submissionFormConfig: Record<string, unknown> | null;

function storedSubmission() {
	return {
		id: SUBMISSION_ID,
		eventId: EVENT_ID,
		projectId: PROJECT_ID,
		userId: CAPTAIN_ID,
		status: storedStatus,
		reviewNote: storedStatus === "SUBMITTED" ? null : "上一轮审核意见",
		judgeScore: storedStatus === "SUBMITTED" ? null : 88,
		reviewedAt: storedStatus === "SUBMITTED" ? null : new Date(CAPTURED_AT),
		reviewedBy: storedStatus === "SUBMITTED" ? null : "organizer-1",
		title: "火花队作品",
		description: "",
		demoUrl: null,
		pageSnapshotUrl: storedSnapshotUrl,
		pageSnapshotCapturedAt: storedSnapshotUrl
			? new Date("2026-12-01T08:00:00.000Z")
			: null,
		pageSnapshotWidth: storedSnapshotUrl ? 1920 : null,
		pageSnapshotHeight: storedSnapshotUrl ? 1080 : null,
		pageSnapshotSource: storedSnapshotUrl ? "capture" : null,
		project: {
			id: PROJECT_ID,
			userId: CAPTAIN_ID,
			title: "火花队作品",
			tagline: null,
			description: null,
			url: null,
			communityUseAuth: true,
			customFields: null,
			attachments: [],
			screenshots: [],
			user: userRow(CAPTAIN_ID),
			members: [
				{
					userId: CAPTAIN_ID,
					role: "LEADER",
					user: userRow(CAPTAIN_ID),
				},
			],
			_count: { votes: 0, members: 1 },
		},
		event: {
			id: EVENT_ID,
			title: "花火黑客松",
			type: "HACKATHON",
			requireProjectSubmission: true,
			submissionsEnabled: true,
			submissionFormConfig,
			hackathonConfig: null,
			organizerId: "organizer-1",
			organizationId: null,
		},
		user: userRow(CAPTAIN_ID),
		reviewer: null,
		awards: [],
	};
}

function createEvent() {
	return {
		id: EVENT_ID,
		type: "HACKATHON",
		organizerId: "organizer-1",
		organizationId: null,
		requireProjectSubmission: true,
		submissionsEnabled: true,
		submissionFormConfig,
		projectSubmissionDeadline: null,
		endTime: null,
		hackathonConfig: null,
		submissionsOpen: true,
	};
}

function patch(payload: Record<string, unknown>) {
	return app.request(`/submissions/${SUBMISSION_ID}`, {
		method: "PATCH",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload),
	});
}

function createSubmission(payload: Record<string, unknown>) {
	return app.request(`/events/${EVENT_ID}/submissions`, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(payload),
	});
}

/** PATCH 事务里写入 eventProjectSubmission 的 data（未调用时为 undefined） */
function patchedSubmissionData() {
	const call = txMock.eventProjectSubmission.update.mock.calls[0]?.[0] as
		| { data: Record<string, unknown> }
		| undefined;
	return call?.data;
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue({ user: { id: CAPTAIN_ID } });
	storedSnapshotUrl = null;
	storedStatus = "SUBMITTED";
	submissionFormConfig = null;
	findEventByIdOrShortId.mockResolvedValue(createEvent());
	dbMock.$transaction.mockImplementation(async (run) => run(txMock));
	dbMock.eventProjectSubmission.findUnique.mockImplementation(async () =>
		storedSubmission(),
	);
	dbMock.eventRegistration.findUnique.mockResolvedValue({
		status: "APPROVED",
	});
	dbMock.user.count.mockImplementation(async ({ where }) =>
		Array.isArray(where.id.in) ? where.id.in.length : 0,
	);
	txMock.project.create.mockResolvedValue({
		id: PROJECT_ID,
		title: "火花队作品",
		description: "",
		tagline: null,
		url: null,
		stage: null,
		screenshots: [],
		submittedAt: new Date("2026-12-05T09:00:00.000Z"),
	});
	txMock.projectMember.deleteMany.mockResolvedValue({ count: 0 });
	txMock.projectMember.createMany.mockResolvedValue({ count: 0 });
	txMock.eventProjectSubmission.create.mockResolvedValue({
		id: SUBMISSION_ID,
	});
	ensureImageSafe.mockResolvedValue({
		isApproved: true,
		reason: null,
		result: { provider: "test" },
	});
	deleteStoredObjectsBestEffort.mockResolvedValue({
		deleted: 1,
		failed: 0,
		failures: [],
	});
});

describe("pageSnapshotSchema：请求体快照字段校验", () => {
	const validSnapshot = {
		url: "https://cdn.example.com/snapshots/new.png",
		capturedAt: CAPTURED_AT,
		width: 1920,
		height: 1080,
		source: "capture",
	};

	it("合法快照通过", () => {
		expect(pageSnapshotSchema.safeParse(validSnapshot).success).toBe(true);
	});

	it("只带 url 通过（其余字段可省略）", () => {
		expect(
			pageSnapshotSchema.safeParse({ url: NEW_SNAPSHOT_URL }).success,
		).toBe(true);
	});

	it("javascript: / data: / ftp: / 协议相对地址 / 非站内路径一律拒绝", () => {
		for (const url of [
			"javascript:alert(1)",
			"data:text/html,x",
			"ftp://a.com/x",
			"//evil.example.com/x.png",
			"snapshots/relative.png",
			"",
		]) {
			const result = pageSnapshotSchema.safeParse({ url });
			expect(result.success, url).toBe(false);
		}
	});

	it("local 上传驱动返回的站内绝对路径通过（否则无对象存储的部署保存不了快照）", () => {
		const url =
			"/api/uploads/file/hackweek-public/events/e1/snapshots/a.png";
		const result = pageSnapshotSchema.safeParse({ ...validSnapshot, url });
		expect(result.success).toBe(true);
	});

	it("source 只接受 capture / upload", () => {
		expect(
			pageSnapshotSchema.safeParse({ ...validSnapshot, source: "other" })
				.success,
		).toBe(false);
		expect(
			pageSnapshotSchema.safeParse({ ...validSnapshot, source: "upload" })
				.success,
		).toBe(true);
		expect(
			pageSnapshotSchema.safeParse({ ...validSnapshot, source: null })
				.success,
		).toBe(true);
	});

	it("width / height 必须是正整数", () => {
		for (const width of [0, -1, 1.5]) {
			const result = pageSnapshotSchema.safeParse({
				...validSnapshot,
				width,
			});
			expect(result.success, `width: ${width}`).toBe(false);
		}
		for (const height of [0, -1, 1.5]) {
			const result = pageSnapshotSchema.safeParse({
				...validSnapshot,
				height,
			});
			expect(result.success, `height: ${height}`).toBe(false);
		}
	});

	it("capturedAt 必须是 ISO 字符串（可空）", () => {
		expect(
			pageSnapshotSchema.safeParse({ ...validSnapshot, capturedAt: null })
				.success,
		).toBe(true);
		expect(
			pageSnapshotSchema.safeParse({
				...validSnapshot,
				capturedAt: "2026/12/05 10:00",
			}).success,
		).toBe(false);
	});
});

describe("createSubmissionSchema / updateSubmissionSchema：pageSnapshot 接线", () => {
	it("创建：带合法 pageSnapshot 通过", () => {
		const result = createSubmissionSchema.safeParse({
			name: "火花队作品",
			communityUseAuthorization: true,
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				capturedAt: CAPTURED_AT,
				width: 1920,
				height: 1080,
				source: "capture",
			},
		});
		expect(result.success).toBe(true);
	});

	it("更新：pageSnapshot 为 null 通过（null = 移除）", () => {
		const result = updateSubmissionSchema.safeParse({ pageSnapshot: null });
		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.pageSnapshot).toBeNull();
		}
	});

	it("更新：不传 pageSnapshot 通过（= 不改），非法快照仍拒绝", () => {
		expect(updateSubmissionSchema.safeParse({}).success).toBe(true);
		expect(
			updateSubmissionSchema.safeParse({
				pageSnapshot: { url: "javascript:alert(1)" },
			}).success,
		).toBe(false);
	});
});

describe("serializeSubmissionPageSnapshot：公开序列化", () => {
	it("有快照：返回对象，capturedAt 序列化为 ISO 字符串", () => {
		expect(
			serializeSubmissionPageSnapshot({
				pageSnapshotUrl: SNAPSHOT_URL,
				pageSnapshotCapturedAt: new Date("2026-12-01T08:00:00.000Z"),
				pageSnapshotWidth: 1920,
				pageSnapshotHeight: 1080,
				pageSnapshotSource: "capture",
			}),
		).toEqual({
			url: SNAPSHOT_URL,
			capturedAt: "2026-12-01T08:00:00.000Z",
			width: 1920,
			height: 1080,
			source: "capture",
		});
	});

	it("capturedAt 为 null 时返回 null", () => {
		expect(
			serializeSubmissionPageSnapshot({
				pageSnapshotUrl: SNAPSHOT_URL,
				pageSnapshotCapturedAt: null,
				pageSnapshotWidth: null,
				pageSnapshotHeight: null,
				pageSnapshotSource: null,
			}),
		).toEqual({
			url: SNAPSHOT_URL,
			capturedAt: null,
			width: null,
			height: null,
			source: null,
		});
	});

	it("没有快照（url 为空）：null", () => {
		expect(
			serializeSubmissionPageSnapshot({
				pageSnapshotUrl: null,
				pageSnapshotCapturedAt: null,
				pageSnapshotWidth: null,
				pageSnapshotHeight: null,
				pageSnapshotSource: null,
			}),
		).toBeNull();
	});

	it("库内 source 是脏值时按无 source 处理（返回 null）", () => {
		expect(
			serializeSubmissionPageSnapshot({
				pageSnapshotUrl: SNAPSHOT_URL,
				pageSnapshotCapturedAt: new Date("2026-12-01T08:00:00.000Z"),
				pageSnapshotWidth: 1920,
				pageSnapshotHeight: 1080,
				pageSnapshotSource: "weibo",
			})?.source,
		).toBeNull();
	});
});

describe("PATCH /submissions/:id · 快照写入与清理", () => {
	beforeEach(() => {
		txMock.eventProjectSubmission.update.mockResolvedValue({});
	});

	it("新增快照：写入 5 列并过图片审核链", async () => {
		storedSnapshotUrl = null;

		const res = await patch({
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				capturedAt: CAPTURED_AT,
				width: 1920,
				height: 1080,
				source: "upload",
			},
		});

		expect(res.status).toBe(200);
		expect(ensureImageSafe).toHaveBeenCalledTimes(1);
		expect(ensureImageSafe.mock.calls[0][0]).toBe(NEW_SNAPSHOT_URL);
		expect(patchedSubmissionData()).toMatchObject({
			pageSnapshotUrl: NEW_SNAPSHOT_URL,
			pageSnapshotWidth: 1920,
			pageSnapshotHeight: 1080,
			pageSnapshotSource: "upload",
		});
		expect(patchedSubmissionData()?.pageSnapshotCapturedAt).toEqual(
			new Date(CAPTURED_AT),
		);
		// 没有旧快照，无需清理
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});

	it("替换快照：审核新图、落新值；不再物理删除旧对象（越权删除风险）", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				source: "capture",
			},
		});

		expect(res.status).toBe(200);
		expect(ensureImageSafe).toHaveBeenCalledTimes(1);
		expect(ensureImageSafe.mock.calls[0][0]).toBe(NEW_SNAPSHOT_URL);
		expect(patchedSubmissionData()).toMatchObject({
			pageSnapshotUrl: NEW_SNAPSHOT_URL,
			pageSnapshotSource: "capture",
		});
		// pageSnapshot.url 是客户端可传字段，按它删对象会变成越权删除原语，
		// 残留对象交给 storage-orphan-audit 盘点兜底
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});

	it("url 未变（只改元数据）：不重复送审、不清理", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({
			pageSnapshot: {
				url: SNAPSHOT_URL,
				capturedAt: CAPTURED_AT,
			},
		});

		expect(res.status).toBe(200);
		expect(ensureImageSafe).not.toHaveBeenCalled();
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
		// 元数据仍然落库
		expect(patchedSubmissionData()?.pageSnapshotCapturedAt).toEqual(
			new Date(CAPTURED_AT),
		);
	});

	it("pageSnapshot 为 null：清空 5 列、不送审、不物理删除旧对象", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({ pageSnapshot: null });

		expect(res.status).toBe(200);
		expect(ensureImageSafe).not.toHaveBeenCalled();
		expect(patchedSubmissionData()).toMatchObject({
			pageSnapshotUrl: null,
			pageSnapshotCapturedAt: null,
			pageSnapshotWidth: null,
			pageSnapshotHeight: null,
			pageSnapshotSource: null,
		});
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});

	it("不传 pageSnapshot：快照 5 列不动、不送审、不清理", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({ name: "改名不碰快照" });

		expect(res.status).toBe(200);
		const data = patchedSubmissionData();
		expect(ensureImageSafe).not.toHaveBeenCalled();
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
		for (const key of [
			"pageSnapshotUrl",
			"pageSnapshotCapturedAt",
			"pageSnapshotWidth",
			"pageSnapshotHeight",
			"pageSnapshotSource",
		]) {
			expect(Object.keys(data ?? {}), `不应包含 ${key}`).not.toContain(
				key,
			);
		}
	});

	it("快照未过审核：400，不落库", async () => {
		ensureImageSafe.mockResolvedValue({
			isApproved: false,
			reason: "图片违规",
			result: { provider: "test" },
		});

		const res = await patch({
			pageSnapshot: { url: NEW_SNAPSHOT_URL, source: "upload" },
		});

		expect(res.status).toBe(400);
		expect(await res.text()).toContain("图片违规");
		expect(txMock.eventProjectSubmission.update).not.toHaveBeenCalled();
		expect(deleteStoredObjectsBestEffort).not.toHaveBeenCalled();
	});

	it("公开响应携带 pageSnapshot 序列化结果", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({});

		const body = await res.json();
		expect(body.data.pageSnapshot).toEqual({
			url: SNAPSHOT_URL,
			capturedAt: "2026-12-01T08:00:00.000Z",
			width: 1920,
			height: 1080,
			source: "capture",
		});
	});
});

describe("PATCH /submissions/:id · 快照-only 不重置审核状态", () => {
	beforeEach(() => {
		txMock.eventProjectSubmission.update.mockResolvedValue({});
	});

	/** 快照-only PATCH 后写入 submission 的 data 是否保留状态与评审字段 */
	function expectReviewFieldsUntouched() {
		const data = patchedSubmissionData();
		for (const key of [
			"status",
			"reviewNote",
			"judgeScore",
			"reviewedAt",
			"reviewedBy",
		]) {
			expect(Object.keys(data ?? {}), `不应包含 ${key}`).not.toContain(
				key,
			);
		}
	}

	it("APPROVED 作品重截快照：状态与评审字段保持不变", async () => {
		storedStatus = "APPROVED";
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				source: "capture",
			},
		});

		expect(res.status).toBe(200);
		expectReviewFieldsUntouched();
		// 快照本身照常写入
		expect(patchedSubmissionData()).toMatchObject({
			pageSnapshotUrl: NEW_SNAPSHOT_URL,
		});
	});

	it("AWARDED 作品移除快照（pageSnapshot: null）：状态与评审字段保持不变", async () => {
		storedStatus = "AWARDED";
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({ pageSnapshot: null });

		expect(res.status).toBe(200);
		expectReviewFieldsUntouched();
		expect(patchedSubmissionData()).toMatchObject({
			pageSnapshotUrl: null,
		});
	});

	it("带其它字段的 PATCH 仍回退 SUBMITTED 并清空评审字段", async () => {
		storedStatus = "APPROVED";

		const res = await patch({
			pageSnapshot: { url: NEW_SNAPSHOT_URL, source: "capture" },
			name: "改名也要重新送审",
		});

		expect(res.status).toBe(200);
		expect(patchedSubmissionData()).toMatchObject({
			status: "SUBMITTED",
			reviewNote: null,
			judgeScore: null,
			reviewedAt: null,
			reviewedBy: null,
		});
	});
});

describe("PATCH /submissions/:id · demoUrl 关闭时快照口径与创建一致", () => {
	beforeEach(() => {
		txMock.eventProjectSubmission.update.mockResolvedValue({});
		submissionFormConfig = {
			baseFields: { demoUrl: { enabled: false } },
		};
	});

	it("非空 pageSnapshot 视为未传：不写快照列、不送审", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				source: "capture",
			},
		});

		expect(res.status).toBe(200);
		expect(ensureImageSafe).not.toHaveBeenCalled();
		const data = patchedSubmissionData();
		for (const key of [
			"pageSnapshotUrl",
			"pageSnapshotCapturedAt",
			"pageSnapshotWidth",
			"pageSnapshotHeight",
			"pageSnapshotSource",
		]) {
			expect(Object.keys(data ?? {}), `不应包含 ${key}`).not.toContain(
				key,
			);
		}
	});

	it("pageSnapshot 为 null 仍照常移除", async () => {
		storedSnapshotUrl = SNAPSHOT_URL;

		const res = await patch({ pageSnapshot: null });

		expect(res.status).toBe(200);
		expect(patchedSubmissionData()).toMatchObject({
			pageSnapshotUrl: null,
			pageSnapshotCapturedAt: null,
			pageSnapshotWidth: null,
			pageSnapshotHeight: null,
			pageSnapshotSource: null,
		});
	});
});

describe("POST /events/:eventId/submissions · 快照随创建写入", () => {
	beforeEach(() => {
		findEventByIdOrShortId.mockResolvedValue(createEvent());
	});

	it("快照写入新建的提交记录并过审核链", async () => {
		const res = await createSubmission({
			name: "火花队作品",
			communityUseAuthorization: true,
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				capturedAt: CAPTURED_AT,
				width: 1920,
				height: 1080,
				source: "capture",
			},
		});

		expect(res.status).toBe(201);
		expect(ensureImageSafe).toHaveBeenCalledTimes(1);
		expect(ensureImageSafe.mock.calls[0][0]).toBe(NEW_SNAPSHOT_URL);
		expect(
			txMock.eventProjectSubmission.create.mock.calls[0][0].data,
		).toMatchObject({
			pageSnapshotUrl: NEW_SNAPSHOT_URL,
			pageSnapshotWidth: 1920,
			pageSnapshotHeight: 1080,
			pageSnapshotSource: "capture",
		});
		expect(
			txMock.eventProjectSubmission.create.mock.calls[0][0].data
				.pageSnapshotCapturedAt,
		).toEqual(new Date(CAPTURED_AT));
	});

	it("活动禁用「项目链接」时忽略 pageSnapshot（与 demoUrl 同口径）", async () => {
		submissionFormConfig = {
			baseFields: { demoUrl: { enabled: false } },
		};
		findEventByIdOrShortId.mockResolvedValue(createEvent());

		const res = await createSubmission({
			name: "火花队作品",
			communityUseAuthorization: true,
			pageSnapshot: {
				url: NEW_SNAPSHOT_URL,
				source: "capture",
			},
		});

		expect(res.status).toBe(201);
		expect(ensureImageSafe).not.toHaveBeenCalled();
		expect(
			txMock.eventProjectSubmission.create.mock.calls[0][0].data,
		).toMatchObject({
			pageSnapshotUrl: null,
			pageSnapshotCapturedAt: null,
			pageSnapshotWidth: null,
			pageSnapshotHeight: null,
			pageSnapshotSource: null,
		});
	});

	it("pageSnapshot 为 null（显式移除）：创建为无快照", async () => {
		const res = await createSubmission({
			name: "火花队作品",
			communityUseAuthorization: true,
			pageSnapshot: null,
		});

		expect(res.status).toBe(201);
		expect(ensureImageSafe).not.toHaveBeenCalled();
		expect(
			txMock.eventProjectSubmission.create.mock.calls[0][0].data,
		).toMatchObject({ pageSnapshotUrl: null });
	});
});
