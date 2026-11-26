import { beforeEach, describe, expect, it, vi } from "vitest";
import {
	BATCH_REVIEW_CHUNK_SIZE,
	chunkForBatchReview,
} from "../../../modules/account/admin/components/ContributionReviewCenter";
import { contributionAdminRouter } from "../contribution-admin";

/**
 * 贡献批量审核（DEF-ADMIN-003，B3）：
 * - POST /api/admin/contributions/batch-review 端点既有但全站零调用方（票体锚点
 *   contribution-admin.ts:194），本票在管理台补批量审核面板接通。此处锁定端点
 *   行为契约：REVIEW_CONTRIBUTIONS 门 → 403 / zod（1..20 条）→ 400 /
 *   终态与缺失项逐条 ALREADY_REVIEWED、CONTRIBUTION_NOT_FOUND，不改判不整批失败。
 * - chunkForBatchReview：面板侧分片纯函数（服务端单次限 20 条）。
 * router.request 模式，db / auth / queries 全 mock，风格对齐 newsletter.test.ts。
 */
const dbMock = vi.hoisted(() => ({
	contribution: {
		findMany: vi.fn(),
	},
}));

const authMock = vi.hoisted(() => ({
	api: {
		getSession: vi.fn(),
	},
}));

const adminQueriesMock = vi.hoisted(() => ({
	getPendingContributions: vi.fn(),
	logAdminAction: vi.fn(),
}));

const contributionQueriesMock = vi.hoisted(() => ({
	reviewContribution: vi.fn(),
}));

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/auth", () => ({ auth: authMock }));
vi.mock("@community/lib-server/database/prisma/queries/admin", () => ({
	...adminQueriesMock,
}));
vi.mock("@community/lib-server/database/prisma/queries/contributions", () => ({
	...contributionQueriesMock,
}));

const reviewerSession = {
	user: { id: "reviewer-1", role: "super_admin" },
};

const postBatchReview = (contributionIds: string[], status = "APPROVED") =>
	contributionAdminRouter.request("/contributions/batch-review", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ contributionIds, status }),
	});

beforeEach(() => {
	authMock.api.getSession.mockReset();
	authMock.api.getSession.mockResolvedValue(reviewerSession);
	dbMock.contribution.findMany.mockReset();
	adminQueriesMock.logAdminAction.mockReset();
	adminQueriesMock.logAdminAction.mockResolvedValue(undefined);
	contributionQueriesMock.reviewContribution.mockReset();
});

describe("POST /contributions/batch-review（DEF-ADMIN-003）", () => {
	it("合法批量：逐条审核成功并逐条写审计日志", async () => {
		dbMock.contribution.findMany.mockResolvedValue([
			{ id: "c-1", status: "PENDING" },
			{ id: "c-2", status: "PENDING" },
		]);
		contributionQueriesMock.reviewContribution.mockResolvedValue({
			id: "c-1",
			status: "APPROVED",
		});

		const response = await postBatchReview(["c-1", "c-2"]);

		expect(response.status).toBe(200);
		const data = (await response.json()) as {
			results: { id: string; success: boolean }[];
		};
		expect(data.results).toHaveLength(2);
		expect(data.results.every((result) => result.success)).toBe(true);
		expect(
			contributionQueriesMock.reviewContribution,
		).toHaveBeenCalledTimes(2);
		expect(adminQueriesMock.logAdminAction).toHaveBeenCalledTimes(2);
		expect(adminQueriesMock.logAdminAction).toHaveBeenCalledWith(
			expect.objectContaining({
				action: "batch_review_contribution",
				targetId: "c-1",
			}),
		);
	});

	it("缺失 id 与终态项：逐条报错不整批失败，终态不改判", async () => {
		dbMock.contribution.findMany.mockResolvedValue([
			{ id: "c-1", status: "PENDING" },
			{ id: "c-3", status: "APPROVED" },
		]);
		contributionQueriesMock.reviewContribution.mockResolvedValue({
			id: "c-1",
			status: "APPROVED",
		});

		const response = await postBatchReview(
			["c-1", "c-2", "c-3"],
			"REJECTED",
		);

		expect(response.status).toBe(200);
		const data = (await response.json()) as {
			results: { id: string; success: boolean; error?: string }[];
		};
		const byId = new Map(data.results.map((result) => [result.id, result]));
		expect(byId.get("c-1")?.success).toBe(true);
		expect(byId.get("c-2")?.success).toBe(false);
		expect(byId.get("c-2")?.error).toBe("CONTRIBUTION_NOT_FOUND");
		expect(byId.get("c-3")?.success).toBe(false);
		expect(byId.get("c-3")?.error).toBe("ALREADY_REVIEWED");
		// 终态项不触发改判写库
		expect(
			contributionQueriesMock.reviewContribution,
		).toHaveBeenCalledTimes(1);
	});

	it("超过 20 条：400（batchReviewSchema max 边界）", async () => {
		const ids = Array.from({ length: 21 }, (_, i) => `c-${i}`);

		const response = await postBatchReview(ids);

		expect(response.status).toBe(400);
		expect(
			contributionQueriesMock.reviewContribution,
		).not.toHaveBeenCalled();
	});

	it("无会话：403 先于校验", async () => {
		authMock.api.getSession.mockResolvedValue(null);

		const response = await postBatchReview(["c-1"]);

		expect(response.status).toBe(403);
		expect(dbMock.contribution.findMany).not.toHaveBeenCalled();
	});

	it("写库失败：按错误码映射（P2002 → CONFLICT）不整批 500", async () => {
		dbMock.contribution.findMany.mockResolvedValue([
			{ id: "c-1", status: "PENDING" },
			{ id: "c-2", status: "PENDING" },
		]);
		contributionQueriesMock.reviewContribution
			.mockRejectedValueOnce({ code: "P2002" })
			.mockResolvedValueOnce({ id: "c-2", status: "APPROVED" });

		const response = await postBatchReview(["c-1", "c-2"]);

		expect(response.status).toBe(200);
		const data = (await response.json()) as {
			results: { id: string; success: boolean; error?: string }[];
		};
		const byId = new Map(data.results.map((result) => [result.id, result]));
		expect(byId.get("c-1")).toMatchObject({
			success: false,
			error: "CONFLICT",
		});
		expect(byId.get("c-2")?.success).toBe(true);
	});
});

describe("chunkForBatchReview（面板分片）", () => {
	it("空选择返回空片", () => {
		expect(chunkForBatchReview([])).toEqual([]);
	});

	it("不超过上限时单片", () => {
		const ids = Array.from({ length: BATCH_REVIEW_CHUNK_SIZE }, (_, i) =>
			String(i),
		);
		expect(chunkForBatchReview(ids)).toEqual([ids]);
	});

	it("超上限按 20 条一片顺序切分", () => {
		const ids = Array.from({ length: 45 }, (_, i) => `c-${i}`);
		const chunks = chunkForBatchReview(ids);

		expect(chunks.map((chunk) => chunk.length)).toEqual([20, 20, 5]);
		expect(chunks.flat()).toEqual(ids);
	});
});
