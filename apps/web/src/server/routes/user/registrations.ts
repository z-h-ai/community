import { REGISTRATION_STATUSES } from "@/features/event-submissions/constants";
import { auth } from "@community/lib-server/auth";
import { getUserEventRegistrations } from "@community/lib-server/database";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";

// DEF-EVENTS-022（B4）：查询枚举收敛到共享全集常量。原手写五值
// （缺 PENDING_PAYMENT）与主链 events/registrations.ts 六值漂移，
// `?status=PENDING_PAYMENT` 会被 400；对齐 Prisma RegistrationStatus
// 全集后与主链/前端筛选口径一致（只对齐不放宽，未新增任何状态值）。
const getRegistrationsSchema = z.object({
	status: z.enum(REGISTRATION_STATUSES).optional(),
	upcoming: z
		.string()
		.transform((val) => val === "true")
		.optional(),
	page: z
		.string()
		.transform((val) => Number.parseInt(val) || 1)
		.optional(),
	limit: z
		.string()
		.transform((val) => Number.parseInt(val) || 20)
		.optional(),
});

const app = new Hono();

// GET /api/user/registrations - Get current user's event registrations
app.get("/", zValidator("query", getRegistrationsSchema), async (c) => {
	try {
		const session = await auth.api.getSession({
			headers: c.req.raw.headers,
		});

		if (!session) {
			return c.json(
				{
					success: false,
					error: "Authentication required",
				},
				401,
			);
		}

		const params = c.req.valid("query");

		const result = await getUserEventRegistrations(session.user.id, params);

		return c.json({
			success: true,
			data: result,
		});
	} catch (error) {
		console.error("Error fetching user registrations:", error);
		return c.json(
			{
				success: false,
				error: "Failed to fetch registrations",
			},
			500,
		);
	}
});

// POST /api/user/registrations - 已下线（DEF-CROSS-04，B2）
// 全仓 grep 裁决（MAIN 流程）：该端点零调用方——仅存的 3 处引用全部为
// GET 查询（packages/lib-server/src/api/server-fetchers.ts:136、
// packages/lib-client/src/cache-config.ts:283、
// packages/lib-client/src/api/api-hooks.ts:224），报名一律走
// POST /api/events/:eventId/register（含状态/报名开放/截止/endTime/
// 外链五道闸门）。此旧端点绕过全部闸门直接写库，属双轨旁路，故下线
// 为 410 Gone：存量客户端可感知端点迁移，而非误以为报名成功。
app.post("/", (c) => {
	return c.json(
		{
			success: false,
			error: "此报名接口已下线，请使用 POST /api/events/:eventId/register",
			code: "ENDPOINT_RETIRED",
		},
		410,
	);
});

// PUT /api/user/registrations/:id - 已下线（DEF-EVENTS-011，B3）
// 全仓 grep 裁决（CROSS-04 同款流程）：该端点全仓唯一引用即本文件路由定义
// （apps/web/src/server/routes/user/registrations.ts），前端/服务端/测试
// 零调用方。其两类能力均有已接线的主链等价通道：
// - 报名人自助取消 → DELETE /api/events/:eventId/register
//   （前端 useEventQueries.ts cancelRegistrationMutation）
// - 组织者/管理员审批推进 → PUT /api/events/:eventId/registrations/:userId
//   （前端 useEventManagement.ts updateRegistrationStatus，含 reviewNote
//   审计 + 审批通知链）
// 且本端点仅收 status 枚举，不具备票体所述「修改报名信息（answers）」能力；
// 作为绕过主链 review-status 语义的并行写通道保留只增越权面，故按
// CROSS-04 同款下线为 410 Gone。
app.put("/:id", (c) => {
	return c.json(
		{
			success: false,
			error: "此报名状态接口已下线：自助取消请用 DELETE /api/events/:eventId/register，审批请用 PUT /api/events/:eventId/registrations/:userId",
			code: "ENDPOINT_RETIRED",
		},
		410,
	);
});

export default app;
