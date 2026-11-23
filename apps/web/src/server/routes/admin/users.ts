import { countAllUsers, getUsers } from "@community/lib-server/database";
import { db } from "@community/lib-server/database";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { describeRoute } from "hono-openapi";
import { validator } from "hono-openapi/zod";
import { z } from "zod";
import { adminMiddleware } from "../../middleware/admin";

export const userRouter = new Hono()
	.basePath("/users")
	.use(adminMiddleware)
	.get(
		"/",
		validator(
			"query",
			z.object({
				query: z.string().optional(),
				// ADMIN-04（工单 T-ADMIN-FIX-02）：非法分页参数 400，不再 transform(Number) 产 NaN 落 500
				limit: z.coerce.number().int().min(0).default(10),
				offset: z.coerce.number().int().min(0).default(0),
			}),
		),
		describeRoute({
			summary: "Get all users",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			// AD-07（工单 T-ADMIN-IMPL-03，断点 D-2 语义对齐）：此前仅 middleware
			// isAdmin（任意 admin 角色）放行，handler 无权限校验。补 hasPermission
			//（VIEW_USERS）：operation_admin/super_admin 均持有 → 行为面不变；
			// legacy 'admin' 经 hasPermission 映射 super_admin 全集照常可用。
			if (!hasPermission(user, AdminPermission.VIEW_USERS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { query, limit, offset } = c.req.valid("query");

			const users = await getUsers({
				limit,
				offset,
				query,
			});

			const total = await countAllUsers();

			return c.json({ users, total });
		},
	)
	.get(
		"/search",
		validator(
			"query",
			z.object({
				q: z.string().min(1, "搜索关键词不能为空"),
			}),
		),
		describeRoute({
			summary: "Search users for admin level management",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			// AD-07：与 GET / 同口径补 VIEW_USERS 语义校验（该端点供管理侧选人，
			// 无独立 UI 调用方在 /admin/users 页面外）
			if (!hasPermission(user, AdminPermission.VIEW_USERS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { q } = c.req.valid("query");

			try {
				// 搜索用户：支持用户名、邮箱、用户ID
				const users = await db.user.findMany({
					where: {
						OR: [
							{
								name: {
									contains: q,
									mode: "insensitive",
								},
							},
							{
								username: {
									contains: q,
									mode: "insensitive",
								},
							},
							{
								email: {
									contains: q,
									mode: "insensitive",
								},
							},
							{
								id: {
									equals: q,
								},
							},
						],
					},
					select: {
						id: true,
						name: true,
						username: true,
						email: true,
						membershipLevel: true,
					},
					take: 20, // 限制搜索结果数量
					orderBy: {
						createdAt: "desc",
					},
				});

				return c.json({
					success: true,
					users,
				});
			} catch (error) {
				console.error("搜索用户失败:", error);
				return c.json(
					{
						success: false,
						error: "搜索失败",
					},
					500,
				);
			}
		},
	);
