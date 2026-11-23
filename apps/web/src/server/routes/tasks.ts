import { auth } from "@community/lib-server/auth";
import {
	ContentType,
	createContentValidator,
	validateSingleContent,
} from "@community/lib-server/content-moderation";
import { db } from "@community/lib-server/database/prisma/client";
import {
	claimTask,
	getFeaturedTasks,
	getTaskById,
	getTaskStats,
	getTasks,
	getUserTaskStats,
	submitTask,
	updateTask,
} from "@community/lib-server/database/prisma/queries/tasks";
import { getUserById } from "@community/lib-server/database/prisma/queries/users";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { zValidator } from "@hono/zod-validator";
import { TaskCategory, TaskPriority, TaskStatus } from "@prisma/client";
import { Hono } from "hono";
import { z } from "zod";

// 创建任务的验证Schema
const createTaskSchema = z.object({
	title: z
		.string()
		.min(1, "任务标题不能为空")
		.max(100, "标题长度不能超过100字符"),
	description: z
		.string()
		.min(10, "任务描述至少10个字符")
		.max(2000, "描述长度不能超过2000字符"),
	category: z.nativeEnum(TaskCategory),
	cpReward: z
		.number()
		.min(1, "CP奖励必须大于0")
		.max(1000, "单个任务CP奖励不能超过1000"),
	organizationId: z.string().optional(),
	deadline: z
		.string()
		.transform((val) => new Date(val))
		.optional(),
	tags: z.array(z.string()).max(10, "标签数量不能超过10个").default([]),
	priority: z.nativeEnum(TaskPriority).default(TaskPriority.NORMAL),
});

// 更新任务的验证Schema
const updateTaskSchema = createTaskSchema.partial();

// 提交任务的验证Schema
const submitTaskSchema = z.object({
	submissionNote: z
		.string()
		.min(10, "提交说明至少10个字符")
		.max(1000, "提交说明不能超过1000字符"),
	evidenceUrls: z
		.array(z.string().url("请提供有效的URL链接"))
		.max(10, "证据链接不能超过10个")
		.default([]),
});

// 审核任务的验证Schema
const reviewTaskSchema = z.object({
	status: z.enum(["COMPLETED", "REJECTED"]),
	reviewNote: z.string().max(500, "审核备注不能超过500字符").optional(),
});

const validateTaskContent = createContentValidator({
	title: { type: ContentType.TASK_TITLE },
	description: { type: ContentType.TASK_DESCRIPTION },
});

const validateTaskSubmissionNote = (submissionNote?: string) =>
	validateSingleContent(submissionNote, ContentType.TASK_SUBMISSION_NOTE, {
		skipIfEmpty: false,
	});

const validateTaskReviewNote = (reviewNote?: string | null) =>
	validateSingleContent(reviewNote, ContentType.TASK_REVIEW_NOTE, {
		skipIfEmpty: true,
	});

// VFY-ORG-06：列表分页入口校验（NaN/非整数/越界 → 400，不再把 parseInt 的 NaN 直传 Prisma）
const parseTaskListPagination = (
	rawLimit: string | undefined,
	rawOffset: string | undefined,
): { limit: number; offset: number } | null => {
	const limit =
		rawLimit === undefined || rawLimit === ""
			? 20
			: Number.parseInt(rawLimit, 10);
	const offset =
		rawOffset === undefined || rawOffset === ""
			? 0
			: Number.parseInt(rawOffset, 10);

	if (!Number.isInteger(limit) || limit < 1) {
		return null;
	}
	if (!Number.isInteger(offset) || offset < 0) {
		return null;
	}

	return { limit, offset };
};

// VFY-ORG-07：枚举白名单（对齐 prisma enum），支持逗号分隔多值；含非法值返回 null
const parseTaskEnumList = <T extends string>(
	raw: string | undefined,
	allowed: readonly T[],
): T[] | null => {
	if (raw === undefined || raw.trim() === "") {
		return [];
	}

	const values = raw
		.split(",")
		.map((value) => value.trim())
		.filter((value) => value.length > 0);

	if (values.length === 0) {
		return [];
	}

	const result: T[] = [];
	for (const value of values) {
		if (!(allowed as readonly string[]).includes(value)) {
			return null;
		}
		result.push(value as T);
	}
	return result;
};

// W3：探活端点仅限非生产环境（生产 404），口径对齐 dev-auth.ts 的 devOnly gate
const devOnly = () => process.env.NODE_ENV !== "production";

export const tasksRouter = new Hono()
	// Test endpoint - 测试端点 (dev-only)
	.get("/test", async (c) => {
		if (!devOnly()) {
			return c.notFound();
		}
		return c.json({
			message: "Tasks API is working!",
			timestamp: new Date().toISOString(),
			route: "test endpoint",
		});
	})

	// GET /tasks - 获取任务列表 (公开)
	.get("/", async (c) => {
		try {
			const {
				category,
				status,
				priority,
				organizationId,
				publisherId,
				assigneeId,
				featured,
				limit,
				offset,
				search,
			} = c.req.query();

			// VFY-ORG-06：分页参数非法 → 400
			const pagination = parseTaskListPagination(limit, offset);
			if (!pagination) {
				return c.json(
					{
						error: "Invalid pagination: limit 必须为正整数，offset 必须为非负整数",
					},
					400,
				);
			}

			// VFY-ORG-07：枚举白名单，非法值 → 400（原先 as 直传 Prisma 触发 500 + 内部帧泄漏）
			const categoryList = parseTaskEnumList(
				category,
				Object.values(TaskCategory),
			);
			const statusList = parseTaskEnumList(
				status,
				Object.values(TaskStatus),
			);
			const priorityList = parseTaskEnumList(
				priority,
				Object.values(TaskPriority),
			);

			if (
				categoryList === null ||
				statusList === null ||
				priorityList === null
			) {
				return c.json(
					{
						error: "Invalid filter: category/status/priority 含非法枚举值",
					},
					400,
				);
			}

			const tasks = await getTasks({
				category: categoryList.length > 0 ? categoryList : undefined,
				status: statusList.length > 0 ? statusList : undefined,
				priority: priorityList.length > 0 ? priorityList : undefined,
				organizationId,
				publisherId,
				assigneeId,
				featured:
					featured === undefined ? undefined : featured === "true",
				limit: pagination.limit,
				offset: pagination.offset,
				search,
			});

			return c.json({ tasks });
		} catch (error) {
			console.error("Error in /tasks endpoint:", error);
			// VFY-ORG-06/07 附带修复：不再回传内部错误细节（原 details 会泄漏 Prisma/内部帧）
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /tasks/admin - 管理员获取任务列表 (需要管理员权限)
	.get("/admin", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			// 检查是否为管理员
			const hasAdminPermission = hasPermission(
				session.user,
				AdminPermission.MANAGE_SYSTEM,
			);

			if (!hasAdminPermission) {
				return c.json({ error: "Insufficient permissions" }, 403);
			}

			const {
				category,
				status,
				priority,
				organizationId,
				publisherId,
				assigneeId,
				featured,
				limit,
				offset,
				search,
			} = c.req.query();

			// VFY-ORG-06/07：管理员列表同口径入口校验（默认 limit 50）
			const adminPagination = parseTaskListPagination(limit, offset);
			if (!adminPagination) {
				return c.json(
					{
						error: "Invalid pagination: limit 必须为正整数，offset 必须为非负整数",
					},
					400,
				);
			}

			const adminCategoryList = parseTaskEnumList(
				category,
				Object.values(TaskCategory),
			);
			const adminStatusList = parseTaskEnumList(
				status,
				Object.values(TaskStatus),
			);
			const adminPriorityList = parseTaskEnumList(
				priority,
				Object.values(TaskPriority),
			);

			if (
				adminCategoryList === null ||
				adminStatusList === null ||
				adminPriorityList === null
			) {
				return c.json(
					{
						error: "Invalid filter: category/status/priority 含非法枚举值",
					},
					400,
				);
			}

			const tasks = await getTasks({
				category:
					adminCategoryList.length > 0
						? adminCategoryList
						: undefined,
				status:
					adminStatusList.length > 0 ? adminStatusList : undefined,
				priority:
					adminPriorityList.length > 0
						? adminPriorityList
						: undefined,
				organizationId,
				publisherId,
				assigneeId,
				featured:
					featured === undefined ? undefined : featured === "true",
				limit: adminPagination.limit,
				offset: adminPagination.offset,
				search,
			});

			return c.json({ tasks });
		} catch (error) {
			console.error("Error fetching admin tasks:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /tasks/featured - 获取精选任务 (公开)
	.get("/featured", async (c) => {
		try {
			const { limit = "6", organizationId } = c.req.query();
			const tasks = await getFeaturedTasks(
				Number.parseInt(limit),
				organizationId,
			);
			return c.json({ tasks });
		} catch (error) {
			console.error("Error fetching featured tasks:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /tasks/stats - 获取任务统计 (公开)
	.get("/stats", async (c) => {
		try {
			const { organizationId } = c.req.query();
			const stats = await getTaskStats(organizationId);
			return c.json({ stats });
		} catch (error) {
			console.error("Error fetching task stats:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /tasks/mine - 获取我的任务 (需要认证)
	// VFY-ORG-01：静态路由必须注册在 /:id 之前，否则 "mine" 被 :id 截胡恒 404
	.get("/mine", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const { type = "all" } = c.req.query();
			let tasks:
				| Awaited<ReturnType<typeof getTasks>>
				| {
						published: Awaited<ReturnType<typeof getTasks>>;
						assigned: Awaited<ReturnType<typeof getTasks>>;
				  };

			if (type === "published") {
				tasks = await getTasks({ publisherId: session.user.id });
			} else if (type === "assigned") {
				tasks = await getTasks({ assigneeId: session.user.id });
			} else {
				// 获取用户发布和认领的所有任务
				const [publishedTasks, assignedTasks] = await Promise.all([
					getTasks({ publisherId: session.user.id }),
					getTasks({ assigneeId: session.user.id }),
				]);
				tasks = { published: publishedTasks, assigned: assignedTasks };
			}

			const userStats = await getUserTaskStats(session.user.id);

			return c.json({ tasks, stats: userStats });
		} catch (error) {
			console.error("Error fetching user tasks:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /tasks/:id - 获取任务详情 (公开)
	.get("/:id", async (c) => {
		try {
			const taskId = c.req.param("id");
			const task = await getTaskById(taskId);

			if (!task) {
				return c.json({ error: "Task not found" }, 404);
			}

			return c.json({ task });
		} catch (error) {
			console.error("Error fetching task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /tasks - 创建任务 (需要认证)
	.post("/", zValidator("json", createTaskSchema), async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const data = c.req.valid("json");

			const moderation = await validateTaskContent({
				title: data.title,
				description: data.description,
			});

			if (!moderation.isValid) {
				console.warn("Task creation moderation failed", {
					userId: session.user.id,
					errors: moderation.errors,
					results: moderation.results,
				});

				return c.json(
					{
						error: "任务信息未通过内容审核",
						details: moderation.errors,
					},
					400,
				);
			}

			// 检查是否是管理员发布的官方任务
			const isAdminTask = hasPermission(
				session.user,
				AdminPermission.MANAGE_SYSTEM,
			);

			// 如果是普通用户发布任务，需要检查CP余额
			if (!isAdminTask) {
				const user = await getUserById(session.user.id);
				if (!user || user.cpValue < data.cpReward) {
					return c.json(
						{
							error: "CP余额不足",
							required: data.cpReward,
							available: user?.cpValue || 0,
						},
						400,
					);
				}
			}

			// W3：CP 预扣 + 任务创建包进同一交互式事务——旧实现先扣 CP 再 createTask，
			// 两步之间失败（建任务异常）会出现「CP 已扣、任务未建且无补偿」。
			// 取舍：queries/tasks.ts 的 createTask 属 packages/lib-server 红线（不能改造成
			// 接收事务载体），故按其实现原样内联 tx.communityTask.create，字段 spread 与
			// publisher include 均与旧返回结构一致，任务创建语义不变；事务内任一步失败
			// 整体回滚，CP 与任务要么同时落库要么都不落库。
			const task = await db.$transaction(async (tx) => {
				// 扣除用户CP余额（发布任务时预扣）
				if (!isAdminTask) {
					await tx.user.update({
						where: { id: session.user.id },
						data: { cpValue: { decrement: data.cpReward } },
					});
				}

				return tx.communityTask.create({
					data: {
						...data,
						publisherId: session.user.id,
						isUserTask: !isAdminTask,
					},
					include: {
						publisher: {
							select: {
								id: true,
								name: true,
								image: true,
								username: true,
							},
						},
					},
				});
			});

			return c.json({ task }, 201);
		} catch (error) {
			console.error("Error creating task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// PUT /tasks/:id - 更新任务
	.put("/:id", zValidator("json", updateTaskSchema), async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const taskId = c.req.param("id");
			const data = c.req.valid("json");

			// 检查任务是否存在以及用户权限
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			// 只有任务发布者或管理员可以更新任务
			const isPublisher = existingTask.publisherId === session.user.id;
			const isAdmin = hasPermission(
				session.user,
				AdminPermission.MANAGE_SYSTEM,
			);

			if (!isPublisher && !isAdmin) {
				return c.json({ error: "Permission denied" }, 403);
			}

			// 只能更新未认领的任务
			if (existingTask.status !== TaskStatus.PUBLISHED) {
				return c.json({ error: "只能更新未认领的任务" }, 400);
			}

			const moderation = await validateTaskContent({
				title: data.title,
				description: data.description,
			});

			if (!moderation.isValid) {
				console.warn("Task update moderation failed", {
					userId: session.user.id,
					taskId,
					errors: moderation.errors,
					results: moderation.results,
				});

				return c.json(
					{
						error: "任务信息未通过内容审核",
						details: moderation.errors,
					},
					400,
				);
			}

			const task = await updateTask(taskId, data);
			return c.json({ task });
		} catch (error) {
			console.error("Error updating task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// PATCH /tasks/:id/admin - 管理员更新任务状态 (需要管理员权限)
	.patch("/:id/admin", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			// 检查是否为管理员
			const hasAdminPermission = hasPermission(
				session.user,
				AdminPermission.MANAGE_SYSTEM,
			);

			if (!hasAdminPermission) {
				return c.json({ error: "Insufficient permissions" }, 403);
			}

			const taskId = c.req.param("id");
			const { status } = await c.req.json();

			// 验证状态值
			if (!Object.values(TaskStatus).includes(status)) {
				return c.json({ error: "Invalid status" }, 400);
			}

			// 检查任务是否存在
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			// 使用管理员权限直接更新任务状态
			const task = await db.communityTask.update({
				where: { id: taskId },
				data: { status: status as TaskStatus },
				include: {
					publisher: {
						select: {
							id: true,
							name: true,
							image: true,
							username: true,
						},
					},
					assignee: {
						select: {
							id: true,
							name: true,
							image: true,
							username: true,
						},
					},
					organization: {
						select: {
							id: true,
							name: true,
							slug: true,
						},
					},
				},
			});
			return c.json({ task });
		} catch (error) {
			console.error("Error updating task status:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /tasks/:id/claim - 认领任务
	.post("/:id/claim", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const taskId = c.req.param("id");

			// 检查任务是否存在
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			// 不能认领自己发布的任务
			if (existingTask.publisherId === session.user.id) {
				return c.json({ error: "不能认领自己发布的任务" }, 400);
			}

			const task = await claimTask(taskId, session.user.id);
			return c.json({ task });
		} catch (error) {
			console.error("Error claiming task:", error);
			if (
				error &&
				typeof error === "object" &&
				"code" in error &&
				error.code === "P2025"
			) {
				return c.json({ error: "任务不存在或已被认领" }, 400);
			}
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /tasks/:id/submit - 提交任务
	.post("/:id/submit", zValidator("json", submitTaskSchema), async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const taskId = c.req.param("id");

			// 验证请求数据
			let data: z.infer<typeof submitTaskSchema>;
			try {
				data = c.req.valid("json");
			} catch (validationError) {
				return c.json(
					{
						error: "请求数据格式错误，请检查提交说明是否至少10个字符，证据链接是否为有效URL",
					},
					400,
				);
			}

			// 检查任务是否存在以及用户是否是认领者
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			if (existingTask.assigneeId !== session.user.id) {
				return c.json({ error: "只有任务认领者可以提交任务" }, 403);
			}

			const moderation = await validateTaskSubmissionNote(
				data.submissionNote,
			);

			if (!moderation.isValid) {
				console.warn("Task submission moderation failed", {
					userId: session.user.id,
					taskId,
					error: moderation.error,
					result: moderation.result,
				});

				return c.json(
					{
						error: "提交说明未通过内容审核",
						details: {
							submissionNote:
								moderation.error ?? "内容审核未通过",
						},
					},
					400,
				);
			}

			const task = await submitTask(taskId, data);
			return c.json({ task });
		} catch (error) {
			console.error("Error submitting task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /tasks/:id/review - 审核任务
	.post("/:id/review", zValidator("json", reviewTaskSchema), async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const taskId = c.req.param("id");
			const data = c.req.valid("json");

			// 检查任务是否存在以及用户是否是发布者
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			if (existingTask.publisherId !== session.user.id) {
				return c.json({ error: "只有任务发布者可以审核任务" }, 403);
			}

			// VFY-ORG-03：入口预判状态机——reviewTask 锁死 SUBMITTED，
			// 终态（COMPLETED/REJECTED/CANCELLED）或未提交任务复审会让查询层抛 P2025 → 500
			if (existingTask.status !== TaskStatus.SUBMITTED) {
				return c.json(
					{
						error: "当前任务状态不可审核，仅已提交（SUBMITTED）的任务可审核",
						currentStatus: existingTask.status,
					},
					400,
				);
			}

			const moderation = await validateTaskReviewNote(data.reviewNote);

			if (!moderation.isValid) {
				console.warn("Task review moderation failed", {
					userId: session.user.id,
					taskId,
					reviewStatus: data.status,
					error: moderation.error,
					result: moderation.result,
				});

				return c.json(
					{
						error: "审核备注未通过内容审核",
						details: {
							reviewNote: moderation.error ?? "内容审核未通过",
						},
					},
					400,
				);
			}

			// W3：任务状态推进 + CP 发放/退还 + contribution 写入包进同一交互式事务——
			// 旧实现 reviewTask 先把任务落成终态，再单独发 CP / 写 contribution，
			// 任一后续步骤失败会出现「任务已 COMPLETED 但认领者拿不到 CP」
			// 或「任务已 REJECTED 但发布者拿不到退款」的半提交状态。
			// 取舍：queries/tasks.ts 的 reviewTask 属 packages/lib-server 红线（不能改造成
			// 接收事务载体），故按其实现原样内联 tx.communityTask.update：where 锁
			// SUBMITTED、reviewedAt/reviewNote 写法与 publisher/assignee include 均与
			// 旧实现一致；事务内任一步失败整体回滚，任务保持 SUBMITTED，无 CP 净变动。
			const task = await db.$transaction(async (tx) => {
				const updatedTask = await tx.communityTask.update({
					where: {
						id: taskId,
						status: "SUBMITTED", // 只能审核已提交的任务（与查询层 reviewTask 一致）
					},
					data: {
						status: data.status,
						reviewedAt: new Date(),
						reviewNote: data.reviewNote,
					},
					include: {
						publisher: true,
						assignee: true,
					},
				});

				// 如果审核通过，给认领者发放CP奖励
				if (
					data.status === TaskStatus.COMPLETED &&
					updatedTask.assignee
				) {
					await tx.user.update({
						where: { id: updatedTask.assignee.id },
						data: { cpValue: { increment: updatedTask.cpReward } },
					});

					// 记录贡献
					await tx.contribution.create({
						data: {
							userId: updatedTask.assignee.id,
							type: "OTHER" as any,
							category: "任务完成",
							description: `完成任务：${updatedTask.title}`,
							cpValue: updatedTask.cpReward,
							sourceId: updatedTask.id,
							sourceType: "community_task",
							isAutomatic: true,
							status: "APPROVED" as any,
						},
					});
				}

				// 如果审核被拒，返还发布者的CP（如果是用户任务）
				if (
					data.status === TaskStatus.REJECTED &&
					updatedTask.isUserTask
				) {
					await tx.user.update({
						where: { id: updatedTask.publisherId },
						data: { cpValue: { increment: updatedTask.cpReward } },
					});
				}

				return updatedTask;
			});

			return c.json({ task });
		} catch (error) {
			console.error("Error reviewing task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /tasks/:id/cancel - 取消任务
	.post("/:id/cancel", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const taskId = c.req.param("id");

			// VFY-ORG-04：入口预判——cancelTask where 锁死 publisherId + status in [PUBLISHED,CLAIMED]，
			// 不存在/越权/终态失配会抛 P2025 → 500，先在此转成 4xx
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			if (existingTask.publisherId !== session.user.id) {
				return c.json({ error: "只有任务发布者可以取消任务" }, 403);
			}

			if (
				existingTask.status !== TaskStatus.PUBLISHED &&
				existingTask.status !== TaskStatus.CLAIMED
			) {
				return c.json(
					{
						error: "当前任务状态不可取消，仅已发布/已认领的任务可取消",
						currentStatus: existingTask.status,
					},
					400,
				);
			}

			// W5：任务取消 + CP 退还包进同一交互式事务——旧实现先 cancelTask 把任务落成
			// CANCELLED，再单独加回 CP，第二步失败会出现「任务已取消但发布者 CP 净损失」
			// 的半提交状态。取舍：queries/tasks.ts 的 cancelTask 属 packages/lib-server
			// 红线（不能改造成接收事务载体），故按其实现原样内联 tx.communityTask.update，
			// where 锁（id + publisherId + status in [PUBLISHED, CLAIMED]）与写法均与查询层
			// 一致，无 include（返回结构与旧实现一致）；事务内任一步失败整体回滚，任务保持
			// 原状态，CP 无净变动。isUserTask（用户任务才预扣过 CP）判断照旧保留。
			const task = await db.$transaction(async (tx) => {
				const cancelledTask = await tx.communityTask.update({
					where: {
						id: taskId,
						publisherId: session.user.id, // 只有发布者可以取消任务
						status: {
							in: ["PUBLISHED", "CLAIMED"], // 只能取消未完成的任务
						},
					},
					data: {
						status: "CANCELLED",
					},
				});

				// 如果是用户任务，返还CP（已校验调用者即发布者）
				if (cancelledTask.isUserTask) {
					await tx.user.update({
						where: { id: session.user.id },
						data: {
							cpValue: { increment: cancelledTask.cpReward },
						},
					});
				}

				return cancelledTask;
			});

			return c.json({ task });
		} catch (error) {
			if (
				error &&
				typeof error === "object" &&
				"code" in error &&
				error.code === "P2025"
			) {
				// 并发窗口内状态已变化的兜底（预判通过但 update where 失配）
				return c.json({ error: "任务不存在或当前状态不可取消" }, 400);
			}
			console.error("Error canceling task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// DELETE /tasks/:id - 删除任务
	// VFY-ORG-02（P0）/VFY-ORG-05：重排为「归属校验 → 删除 → 成功后才退 CP 给发布者」。
	// 旧实现先无条件给调用者加 CP 再删除，删除失败（P2025）也照加，构成任意登录用户
	// 反复 DELETE 无限刷 CP 的经济漏洞；且越权/不存在落到泛型 catch 返回 500。
	// W5：删除与退 CP 进一步包进同一事务，消除「行已删、CP 未退」的半提交状态。
	.delete("/:id", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const taskId = c.req.param("id");

			// ① 任务必须存在
			const existingTask = await getTaskById(taskId);
			if (!existingTask) {
				return c.json({ error: "Task not found" }, 404);
			}

			// ② 归属校验：发布者本人或 super_admin，否则 403（CP 一律不动）
			const isPublisher = existingTask.publisherId === session.user.id;
			const isAdmin = hasPermission(
				session.user,
				AdminPermission.MANAGE_SYSTEM,
			);

			if (!isPublisher && !isAdmin) {
				return c.json({ error: "Permission denied" }, 403);
			}

			// ③ W5：删除 + CP 退还包进同一交互式事务——旧实现先 deleteTask 删行，再单独
			// 退 CP，第二步失败时任务行已不存在且无对账记录，CP 永久丢失。
			// 取舍：queries/tasks.ts 的 deleteTask 属 packages/lib-server 红线（不能改造成
			// 接收事务载体），故按其实现原样内联 tx.communityTask.delete，where 锁
			// （id + publisherId + status PUBLISHED + assigneeId null，管理员代删时仍以
			// 发布者身份匹配）与查询层一致；事务内任一步失败整体回滚，任务行保留、CP 无
			// 净变动，退 CP 仍只退给发布者且官方任务（!isUserTask，未预扣）不退还。
			try {
				await db.$transaction(async (tx) => {
					await tx.communityTask.delete({
						where: {
							id: taskId,
							publisherId: existingTask.publisherId,
							status: "PUBLISHED", // 只能删除未认领的任务
							assigneeId: null,
						},
					});

					// ④ 删除成功后才退还 CP，且只退给发布者（官方任务未预扣 CP，不退还）
					if (existingTask.isUserTask) {
						await tx.user.update({
							where: { id: existingTask.publisherId },
							data: {
								cpValue: { increment: existingTask.cpReward },
							},
						});
					}
				});
			} catch (error) {
				if (
					error &&
					typeof error === "object" &&
					"code" in error &&
					error.code === "P2025"
				) {
					return c.json(
						{
							error: "任务当前状态不可删除，仅未认领的已发布任务可删除",
							currentStatus: existingTask.status,
						},
						400,
					);
				}
				throw error;
			}

			return c.json({ message: "Task deleted successfully" });
		} catch (error) {
			console.error("Error deleting task:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	});

export default tasksRouter;
