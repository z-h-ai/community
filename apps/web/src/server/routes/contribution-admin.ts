import { auth } from "@community/lib-server/auth";
import { db } from "@community/lib-server/database";
import {
	getPendingContributions,
	logAdminAction,
} from "@community/lib-server/database/prisma/queries/admin";
import { reviewContribution } from "@community/lib-server/database/prisma/queries/contributions";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { zValidator } from "@hono/zod-validator";
import { ContributionStatus } from "@prisma/client";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { z } from "zod";

const reviewContributionSchema = z.object({
	status: z.nativeEnum(ContributionStatus),
	reviewNote: z.string().optional(),
	awardedCp: z.number().min(0).optional(),
});

const batchReviewSchema = z.object({
	contributionIds: z.array(z.string()).min(1).max(20),
	status: z.nativeEnum(ContributionStatus),
	reviewNote: z.string().optional(),
});

// ADMIN-05（工单 T-ADMIN-FIX-02）：鉴权中间件——挂在 zValidator 之前，
// 未授权用户带非法 body 时返回 403，而不是 400 + zod schema 泄露
const requireReviewPermission = createMiddleware(async (c, next) => {
	const session = await auth.api.getSession({
		headers: c.req.raw.headers,
	});

	if (
		!session?.user ||
		!hasPermission(session.user, AdminPermission.REVIEW_CONTRIBUTIONS)
	) {
		return c.json({ error: "Access denied" }, 403);
	}

	await next();
});

// ADMIN-11（工单 T-ADMIN-FIX-02）：终态判定——APPROVED/REJECTED 为终态，禁止重复审核改判
function isTerminalContributionStatus(status: string): boolean {
	return status === "APPROVED" || status === "REJECTED";
}

// ADMIN-09（工单 T-ADMIN-FIX-02）：batch-review 失败项固定错误码映射，
// 不把原始 Prisma/turbopack 错误帧写进响应体（细节仅入服务端日志）
function mapReviewErrorCode(error: unknown): string {
	if (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		(error as { code?: unknown }).code === "P2025"
	) {
		return "CONTRIBUTION_NOT_FOUND";
	}
	if (
		typeof error === "object" &&
		error !== null &&
		"code" in error &&
		(error as { code?: unknown }).code === "P2002"
	) {
		return "CONFLICT";
	}
	return "REVIEW_FAILED";
}

export const contributionAdminRouter = new Hono()
	// GET /contributions/pending - 获取待审核贡献列表
	.get("/contributions/pending", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (
				!session?.user ||
				!hasPermission(session.user, AdminPermission.VIEW_CONTRIBUTIONS)
			) {
				return c.json({ error: "Access denied" }, 403);
			}

			const {
				type,
				organizationId,
				limit = "50",
				offset = "0",
			} = c.req.query();

			const limitNum = Number.parseInt(limit, 10);
			const offsetNum = Number.parseInt(offset, 10);

			// 附带修复（ADMIN-04 同族）：非法分页参数返回 400 而非 NaN 落 prisma 500
			if (
				!Number.isFinite(limitNum) ||
				limitNum < 0 ||
				!Number.isFinite(offsetNum) ||
				offsetNum < 0
			) {
				return c.json(
					{
						error: "Invalid limit/offset, must be non-negative integers",
					},
					400,
				);
			}

			const contributions = await getPendingContributions({
				type,
				organizationId,
				limit: limitNum,
				offset: offsetNum,
			});

			return c.json({ contributions });
		} catch (error) {
			console.error("Error fetching pending contributions:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// PUT /contributions/:id/review - 审核单个贡献
	.put(
		"/contributions/:id/review",
		requireReviewPermission,
		zValidator("json", reviewContributionSchema),
		async (c) => {
			try {
				const session = await auth.api.getSession({
					headers: c.req.raw.headers,
				});

				if (
					!session?.user ||
					!hasPermission(
						session.user,
						AdminPermission.REVIEW_CONTRIBUTIONS,
					)
				) {
					return c.json({ error: "Access denied" }, 403);
				}

				const contributionId = c.req.param("id");
				const { status, reviewNote, awardedCp } = c.req.valid("json");

				// ADMIN-04：先确认贡献存在，不存在返回 404 而非 500
				const existing = await db.contribution.findUnique({
					where: { id: contributionId },
					select: { id: true, status: true },
				});

				if (!existing) {
					return c.json({ error: "Contribution not found" }, 404);
				}

				// ADMIN-11：终态禁止重复审核改判，CP 不再随改判增减
				if (isTerminalContributionStatus(existing.status)) {
					return c.json(
						{ error: "Contribution already reviewed" },
						400,
					);
				}

				const contribution = await reviewContribution(
					contributionId,
					status,
					session.user.id,
					reviewNote,
				);

				await logAdminAction({
					adminId: session.user.id,
					action: "review_contribution",
					targetType: "contribution",
					targetId: contributionId,
					details: { status, reviewNote, awardedCp },
				});

				return c.json({ contribution });
			} catch (error) {
				console.error("Error reviewing contribution:", error);
				return c.json({ error: "Internal server error" }, 500);
			}
		},
	)

	// POST /contributions/batch-review - 批量审核贡献
	.post(
		"/contributions/batch-review",
		requireReviewPermission,
		zValidator("json", batchReviewSchema),
		async (c) => {
			try {
				const session = await auth.api.getSession({
					headers: c.req.raw.headers,
				});

				if (
					!session?.user ||
					!hasPermission(
						session.user,
						AdminPermission.REVIEW_CONTRIBUTIONS,
					)
				) {
					return c.json({ error: "Access denied" }, 403);
				}

				const { contributionIds, status, reviewNote } =
					c.req.valid("json");

				// ADMIN-11：批量入口同样跳过终态贡献，避免改判导致 CP 反复增减
				const existingRows = await db.contribution.findMany({
					where: { id: { in: contributionIds } },
					select: { id: true, status: true },
				});
				const statusById = new Map(
					existingRows.map((row) => [row.id, row.status]),
				);

				const results: (
					| { id: string; success: true; contribution: any }
					| { id: string; success: false; error: string }
				)[] = [];

				for (const contributionId of contributionIds) {
					const currentStatus = statusById.get(contributionId);

					if (!currentStatus) {
						results.push({
							id: contributionId,
							success: false,
							error: "CONTRIBUTION_NOT_FOUND",
						});
						continue;
					}

					if (isTerminalContributionStatus(currentStatus)) {
						results.push({
							id: contributionId,
							success: false,
							error: "ALREADY_REVIEWED",
						});
						continue;
					}

					try {
						const contribution = await reviewContribution(
							contributionId,
							status,
							session.user.id,
							reviewNote,
						);
						results.push({
							id: contributionId,
							success: true,
							contribution,
						});

						await logAdminAction({
							adminId: session.user.id,
							action: "batch_review_contribution",
							targetType: "contribution",
							targetId: contributionId,
							details: { status, reviewNote },
						});
					} catch (error) {
						console.error(
							`Error reviewing contribution ${contributionId}:`,
							error,
						);
						results.push({
							id: contributionId,
							success: false,
							error: mapReviewErrorCode(error),
						});
					}
				}

				return c.json({ results });
			} catch (error) {
				console.error("Error batch reviewing contributions:", error);
				return c.json({ error: "Internal server error" }, 500);
			}
		},
	);

export default contributionAdminRouter;
