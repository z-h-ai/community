/**
 * TC-PUBLIC-004（DEF-PUBLIC-004 · B3）
 *
 * 管理端评论状态写入口收敛断言：
 * 1. 写契约 = MANAGED_COMMENT_STATUSES（ACTIVE/HIDDEN/REJECTED），
 *    无写入者的死值 REVIEWING 被 400 拒绝；
 * 2. 既有合法请求兼容：三值写入路径行为零变化；
 * 3. 审核语义锁定为「管理删评论 = isDeleted 软删」：删除动作只写
 *    isDeleted/deletedAt/deletedBy，不触碰 status（状态轨迹断言）。
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const {
	getSession,
	dbMock,
	batchUpdateStatus,
	softDelete,
	update,
	getCommentsForAdmin,
} = vi.hoisted(() => ({
	getSession: vi.fn(),
	dbMock: {
		user: { findUnique: vi.fn() },
		comment: {
			count: vi.fn(),
			updateMany: vi.fn(),
			findUnique: vi.fn(),
		},
		adminLog: { create: vi.fn() },
	},
	batchUpdateStatus: vi.fn(),
	softDelete: vi.fn(),
	update: vi.fn(),
	getCommentsForAdmin: vi.fn(),
}));

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession: getSession } },
}));

vi.mock("@community/lib-server/database/prisma/client", () => ({
	db: dbMock,
}));

vi.mock("@community/lib-server/database/prisma/queries/comments", () => ({
	CommentQueries: {
		batchUpdateStatus,
		softDelete,
		update,
		getCommentsForAdmin,
	},
}));

vi.mock("@community/lib-server/system-config/service", () => ({
	SystemConfigService: {
		getCommentConfig: vi.fn(),
		setCommentConfig: vi.fn(),
	},
}));

import app, { MANAGED_COMMENT_STATUSES } from "../../admin/comments";

const SUPER_ADMIN_SESSION = { user: { id: "admin-1" } };

function postJson(path: string, body: unknown) {
	return app.request(path, {
		method: "POST",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

function putJson(path: string, body: unknown) {
	return app.request(path, {
		method: "PUT",
		headers: { "content-type": "application/json" },
		body: JSON.stringify(body),
	});
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(SUPER_ADMIN_SESSION);
	dbMock.user.findUnique.mockResolvedValue({ role: "super_admin" });
});

describe("MANAGED_COMMENT_STATUSES 收敛契约", () => {
	it("仅含有三值语义的 ACTIVE/HIDDEN/REJECTED", () => {
		expect([...MANAGED_COMMENT_STATUSES]).toEqual([
			"ACTIVE",
			"HIDDEN",
			"REJECTED",
		]);
	});

	it("排除全仓无写入者的死值 REVIEWING", () => {
		expect(MANAGED_COMMENT_STATUSES).not.toContain("REVIEWING");
	});
});

describe("POST /batch-update", () => {
	it("REVIEWING（死值）→ 400 拒绝，不触达查询层", async () => {
		const res = await postJson("/batch-update", {
			commentIds: ["c1"],
			status: "REVIEWING",
		});

		expect(res.status).toBe(400);
		expect(batchUpdateStatus).not.toHaveBeenCalled();
		expect(dbMock.adminLog.create).not.toHaveBeenCalled();
	});

	it("HIDDEN（既有合法请求）→ 200，状态写入与审计日志零变化", async () => {
		dbMock.comment.count.mockResolvedValue(2);
		batchUpdateStatus.mockResolvedValue({ count: 2 });
		dbMock.adminLog.create.mockResolvedValue({});

		const res = await postJson("/batch-update", {
			commentIds: ["c1", "c2"],
			status: "HIDDEN",
		});

		expect(res.status).toBe(200);
		expect(await res.json()).toEqual({
			success: true,
			matched: 2,
			updated: 2,
		});
		expect(batchUpdateStatus).toHaveBeenCalledWith(["c1", "c2"], "HIDDEN");
		expect(dbMock.adminLog.create).toHaveBeenCalledWith({
			data: expect.objectContaining({
				action: "BATCH_UPDATE_COMMENTS",
			}),
		});
	});

	it("REJECTED / ACTIVE（既有合法请求）→ 200", async () => {
		dbMock.comment.count.mockResolvedValue(1);
		batchUpdateStatus.mockResolvedValue({ count: 1 });
		dbMock.adminLog.create.mockResolvedValue({});

		for (const status of ["REJECTED", "ACTIVE"] as const) {
			const res = await postJson("/batch-update", {
				commentIds: ["c1"],
				status,
			});
			expect(res.status).toBe(200);
		}
	});
});

describe("POST /batch-delete（审核 = 软删轨迹断言）", () => {
	it("只写 isDeleted/deletedAt/deletedBy，不触碰 status", async () => {
		dbMock.comment.count.mockResolvedValue(1);
		dbMock.comment.updateMany.mockResolvedValue({ count: 1 });
		dbMock.adminLog.create.mockResolvedValue({});

		const res = await postJson("/batch-delete", {
			commentIds: ["c1"],
		});

		expect(res.status).toBe(200);
		expect(dbMock.comment.updateMany).toHaveBeenCalledTimes(1);

		const call = dbMock.comment.updateMany.mock.calls[0][0] as {
			where: unknown;
			data: Record<string, unknown>;
		};
		expect(call.where).toEqual({ id: { in: ["c1"] } });
		// 严格全等：多写一个 status 字段即失败（状态轨迹锁定）
		expect(call.data).toEqual({
			isDeleted: true,
			deletedAt: expect.any(Date),
			deletedBy: "admin-1",
		});
		expect(softDelete).not.toHaveBeenCalled();
	});
});

describe("PUT /:commentId/status", () => {
	it("REVIEWING（死值）→ 400 拒绝", async () => {
		const res = await putJson("/c1/status", { status: "REVIEWING" });

		expect(res.status).toBe(400);
		expect(update).not.toHaveBeenCalled();
	});

	it("HIDDEN（既有合法请求）→ 200，按收敛后口径写入", async () => {
		dbMock.comment.findUnique.mockResolvedValue({ id: "c1" });
		update.mockResolvedValue({ id: "c1", status: "HIDDEN" });
		dbMock.adminLog.create.mockResolvedValue({});

		const res = await putJson("/c1/status", { status: "HIDDEN" });

		expect(res.status).toBe(200);
		expect(update).toHaveBeenCalledWith("c1", { status: "HIDDEN" });
	});
});
