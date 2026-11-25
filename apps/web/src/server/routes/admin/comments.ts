import { auth } from "@community/lib-server/auth/auth";
import { CommentQueries } from "@community/lib-server/database/prisma/queries/comments";
import { SystemConfigService } from "@community/lib-server/system-config/service";
import { zValidator } from "@hono/zod-validator";
import { CommentEntityType, CommentStatus } from "@prisma/client";
import { Hono } from "hono";
import { z } from "zod";

const app = new Hono();

// 验证超级管理员权限
async function requireSuperAdmin(c: any) {
	const session = await auth.api.getSession({ headers: c.req.raw.headers });
	if (!session?.user?.id) {
		return c.json({ error: "请先登录" }, 401);
	}

	// 检查是否是超级管理员（这里需要根据你的作品实际权限系统调整）
	const { db } = await import("@community/lib-server/database/prisma/client");
	const user = await db.user.findUnique({
		where: { id: session.user.id },
		select: { role: true },
	});

	if (user?.role !== "super_admin") {
		return c.json({ error: "权限不足" }, 403);
	}

	return session;
}

// ADMIN-05（工单 T-ADMIN-FIX-02）：鉴权中间件——挂在 zValidator 之前，
// 未授权用户带非法 body 时返回 401/403，而不是 400 + zod schema 泄露
const requireSuperAdminMiddleware = async (
	c: any,
	next: () => Promise<void>,
) => {
	const result = await requireSuperAdmin(c);
	if ((result as any).status) {
		return result; // 401 未登录 / 403 权限不足
	}
	await next();
};

/**
 * DEF-PUBLIC-004（B3）· 收敛死值路线（票体二选一裁决）：
 * CommentStatus 四值中仅 REVIEWING 全仓无任何写入者（票体「三值无生产者」经
 * HEAD 复核收敛为单值——HIDDEN/REJECTED 由管理台批准/隐藏/拒绝批量动作生产、
 * ACTIVE 为创建默认值）。管理端状态写入口因此收敛到下述三值，杜绝把评论写成
 * 无下游语义的 REVIEWING（公开读取按 status=ACTIVE 过滤，非 ACTIVE 行为等价）。
 * DB 枚举保留 REVIEWING 仅为存量兼容，不做破坏性迁移（见 schema.prisma 注）；
 * 审核语义维持「管理删评论 = isDeleted 软删」，不启用状态机（权限只收紧，
 * 既有合法请求——三值写入——零变化）。
 */
export const MANAGED_COMMENT_STATUSES = [
	"ACTIVE",
	"HIDDEN",
	"REJECTED",
] as const;

// 验证 schemas
const batchUpdateSchema = z.object({
	commentIds: z.array(z.string()),
	status: z.enum(MANAGED_COMMENT_STATUSES),
});

const batchDeleteSchema = z.object({
	commentIds: z.array(z.string()),
});

const configUpdateSchema = z.object({
	enabled: z.boolean().optional(),
	requireApproval: z.boolean().optional(),
	maxLength: z.number().min(1).max(10000).optional(),
	allowAnonymous: z.boolean().optional(),
	rateLimit: z.number().min(1).max(1000).optional(),
});

const commentFilterSchema = z.object({
	page: z.string().default("1").transform(Number),
	limit: z.string().default("20").transform(Number),
	status: z.nativeEnum(CommentStatus).optional(),
	entityType: z.nativeEnum(CommentEntityType).optional(),
	isDeleted: z
		.enum(["true", "false"])
		.transform((val) => val === "true")
		.optional(),
	userId: z.string().optional(),
	search: z.string().optional(),
});

// 获取评论列表（管理员视图）
app.get("/", zValidator("query", commentFilterSchema), async (c) => {
	const session = await requireSuperAdmin(c);
	if (session.status) {
		return session; // 权限检查失败
	}

	try {
		const query = c.req.valid("query");
		const { page, limit, search, ...filters } = query;

		// AD07-01（票G）：search 在此路由内直接消费。查询层 CommentFilters 是窄类型
		// （packages 跨域禁改），原实现把 search 解构后丢弃 → 搜索参数失效。
		// search 非空时路由内自查询（include/orderBy/分页与 getCommentsForAdmin 完全一致），
		// where 在 filters 基础上叠加 content/user.name/user.username 三路 insensitive OR；
		// search 为空时保持既有 CommentQueries 调用路径零变化。
		if (search?.trim()) {
			const keyword = search.trim();
			const offset = (page - 1) * limit;

			const where = {
				...filters,
				OR: [
					{
						content: {
							contains: keyword,
							mode: "insensitive" as const,
						},
					},
					{
						user: {
							name: {
								contains: keyword,
								mode: "insensitive" as const,
							},
						},
					},
					{
						user: {
							username: {
								contains: keyword,
								mode: "insensitive" as const,
							},
						},
					},
				],
			};

			const { db } = await import(
				"@community/lib-server/database/prisma/client"
			);

			const [comments, total] = await Promise.all([
				db.comment.findMany({
					where,
					include: {
						user: {
							select: {
								id: true,
								name: true,
								username: true,
								email: true,
								image: true,
							},
						},
						deleter: {
							select: {
								id: true,
								name: true,
								username: true,
							},
						},
						_count: {
							select: {
								likes: true,
								replies: true,
							},
						},
					},
					orderBy: { createdAt: "desc" },
					skip: offset,
					take: limit,
				}),
				db.comment.count({ where }),
			]);

			return c.json({
				comments,
				pagination: {
					page,
					limit,
					total,
					totalPages: Math.ceil(total / limit),
				},
			});
		}

		const result = await CommentQueries.getCommentsForAdmin({
			filters,
			page,
			limit,
			orderBy: "createdAt",
			orderDirection: "desc",
		});

		return c.json(result);
	} catch (error) {
		console.error("获取评论列表失败:", error);
		return c.json({ error: "获取评论列表失败" }, 500);
	}
});

// 获取评论统计
app.get("/stats", async (c) => {
	const session = await requireSuperAdmin(c);
	if (session.status) {
		return session;
	}

	try {
		const { db } = await import(
			"@community/lib-server/database/prisma/client"
		);

		const [total, active, hidden, reviewing, rejected, deleted] =
			await Promise.all([
				db.comment.count(),
				db.comment.count({
					where: { status: "ACTIVE", isDeleted: false },
				}),
				db.comment.count({
					where: { status: "HIDDEN", isDeleted: false },
				}),
				db.comment.count({
					where: { status: "REVIEWING", isDeleted: false },
				}),
				db.comment.count({
					where: { status: "REJECTED", isDeleted: false },
				}),
				db.comment.count({ where: { isDeleted: true } }),
			]);

		return c.json({
			total,
			active,
			hidden,
			reviewing,
			rejected,
			deleted,
		});
	} catch (error) {
		console.error("获取统计数据失败:", error);
		return c.json({ error: "获取统计数据失败" }, 500);
	}
});

// 批量更新评论状态
app.post(
	"/batch-update",
	requireSuperAdminMiddleware,
	zValidator("json", batchUpdateSchema),
	async (c) => {
		const session = await requireSuperAdmin(c);
		if (session.status) {
			return session;
		}

		try {
			const { commentIds, status } = c.req.valid("json");

			// ADMIN-10：先统计实际命中的评论数，再执行更新，返回 {matched, updated} 计数
			const { db } = await import(
				"@community/lib-server/database/prisma/client"
			);
			const matched = await db.comment.count({
				where: { id: { in: commentIds } },
			});

			const updateResult = await CommentQueries.batchUpdateStatus(
				commentIds,
				status,
			);

			// 只对真实命中的评论写审计日志（原来对不存在的 id 也会写审计行）
			if (updateResult.count > 0) {
				await db.adminLog.create({
					data: {
						adminId: session.user.id,
						action: "BATCH_UPDATE_COMMENTS",
						targetType: "comment",
						targetId: commentIds.join(","),
						details: {
							commentIds,
							newStatus: status,
							matched,
							updated: updateResult.count,
							timestamp: new Date().toISOString(),
						},
					},
				});
			}

			return c.json({
				success: true,
				matched,
				updated: updateResult.count,
			});
		} catch (error) {
			console.error("批量更新失败:", error);
			return c.json({ error: "批量更新失败" }, 500);
		}
	},
);

// 批量删除评论
app.post(
	"/batch-delete",
	requireSuperAdminMiddleware,
	zValidator("json", batchDeleteSchema),
	async (c) => {
		const session = await requireSuperAdmin(c);
		if (session.status) {
			return session;
		}

		try {
			const { commentIds } = c.req.valid("json");

			// ADMIN-10：软删除并返回真实计数 {matched, updated}
			const { db } = await import(
				"@community/lib-server/database/prisma/client"
			);
			const matched = await db.comment.count({
				where: { id: { in: commentIds } },
			});

			const deleteResult = await db.comment.updateMany({
				where: { id: { in: commentIds } },
				data: {
					isDeleted: true,
					deletedAt: new Date(),
					deletedBy: session.user.id,
				},
			});

			// 只对真实命中的评论写审计日志
			if (deleteResult.count > 0) {
				await db.adminLog.create({
					data: {
						adminId: session.user.id,
						action: "BATCH_DELETE_COMMENTS",
						targetType: "comment",
						targetId: commentIds.join(","),
						details: {
							commentIds,
							matched,
							updated: deleteResult.count,
							timestamp: new Date().toISOString(),
						},
					},
				});
			}

			return c.json({
				success: true,
				matched,
				updated: deleteResult.count,
			});
		} catch (error) {
			console.error("批量删除失败:", error);
			return c.json({ error: "批量删除失败" }, 500);
		}
	},
);

// 获取评论系统配置
app.get("/config", async (c) => {
	const session = await requireSuperAdmin(c);
	if (session.status) {
		return session;
	}

	try {
		const config = await SystemConfigService.getCommentConfig();
		return c.json(config);
	} catch (error) {
		console.error("获取配置失败:", error);
		return c.json({ error: "获取配置失败" }, 500);
	}
});

// 更新评论系统配置
app.post(
	"/config",
	requireSuperAdminMiddleware,
	zValidator("json", configUpdateSchema),
	async (c) => {
		const session = await requireSuperAdmin(c);
		if (session.status) {
			return session;
		}

		try {
			const config = c.req.valid("json");

			await SystemConfigService.setCommentConfig(config, session.user.id);

			// 记录管理员操作日志
			const { db } = await import(
				"@community/lib-server/database/prisma/client"
			);
			await db.adminLog.create({
				data: {
					adminId: session.user.id,
					action: "UPDATE_COMMENT_CONFIG",
					targetType: "system_config",
					targetId: "comment_config",
					details: {
						config,
						timestamp: new Date().toISOString(),
					},
				},
			});

			return c.json({ success: true });
		} catch (error) {
			console.error("更新配置失败:", error);
			return c.json({ error: "更新配置失败" }, 500);
		}
	},
);

// 获取单个评论详情（管理员视图）
app.get("/:commentId", async (c) => {
	const session = await requireSuperAdmin(c);
	if (session.status) {
		return session;
	}

	try {
		const { commentId } = c.req.param();

		const { db } = await import(
			"@community/lib-server/database/prisma/client"
		);
		const comment = await db.comment.findUnique({
			where: { id: commentId },
			include: {
				user: {
					select: {
						id: true,
						name: true,
						username: true,
						email: true,
						image: true,
					},
				},
				deleter: {
					select: {
						id: true,
						name: true,
						username: true,
					},
				},
				_count: {
					select: {
						likes: true,
						replies: true,
					},
				},
			},
		});

		if (!comment) {
			return c.json({ error: "评论不存在" }, 404);
		}

		return c.json(comment);
	} catch (error) {
		console.error("获取评论详情失败:", error);
		return c.json({ error: "获取评论详情失败" }, 500);
	}
});

// 更新单个评论状态
app.put(
	"/:commentId/status",
	requireSuperAdminMiddleware,
	zValidator(
		"json",
		z.object({
			// DEF-PUBLIC-004（B3）：写入口与 batch-update 同口径，拒绝死值 REVIEWING。
			status: z.enum(MANAGED_COMMENT_STATUSES),
		}),
	),
	async (c) => {
		const session = await requireSuperAdmin(c);
		if (session.status) {
			return session;
		}

		try {
			const { commentId } = c.req.param();
			const { status } = c.req.valid("json");

			// ADMIN-04：先确认评论存在，不存在返回 404 而非 500
			const { db } = await import(
				"@community/lib-server/database/prisma/client"
			);
			const existing = await db.comment.findUnique({
				where: { id: commentId },
				select: { id: true },
			});

			if (!existing) {
				return c.json({ error: "评论不存在" }, 404);
			}

			const updatedComment = await CommentQueries.update(commentId, {
				status,
			});

			// 记录管理员操作日志
			await db.adminLog.create({
				data: {
					adminId: session.user.id,
					action: "UPDATE_COMMENT_STATUS",
					targetType: "comment",
					targetId: commentId,
					details: {
						commentId,
						newStatus: status,
						timestamp: new Date().toISOString(),
					},
				},
			});

			return c.json(updatedComment);
		} catch (error) {
			console.error("更新评论状态失败:", error);
			return c.json({ error: "更新评论状态失败" }, 500);
		}
	},
);

// 删除单个评论
app.delete("/:commentId", async (c) => {
	const session = await requireSuperAdmin(c);
	if (session.status) {
		return session;
	}

	try {
		const { commentId } = c.req.param();

		// ADMIN-04：先确认评论存在，不存在返回 404 而非 500
		const { db } = await import(
			"@community/lib-server/database/prisma/client"
		);
		const existing = await db.comment.findUnique({
			where: { id: commentId },
			select: { id: true },
		});

		if (!existing) {
			return c.json({ error: "评论不存在" }, 404);
		}

		await CommentQueries.softDelete(commentId, session.user.id);

		// 记录管理员操作日志
		await db.adminLog.create({
			data: {
				adminId: session.user.id,
				action: "DELETE_COMMENT",
				targetType: "comment",
				targetId: commentId,
				details: {
					commentId,
					timestamp: new Date().toISOString(),
				},
			},
		});

		return c.json({ success: true });
	} catch (error) {
		console.error("删除评论失败:", error);
		return c.json({ error: "删除评论失败" }, 500);
	}
});

export default app;
