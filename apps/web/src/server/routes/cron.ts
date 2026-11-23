import { cancelExpiredOrders } from "@community/lib-server/events/event-orders";
import { Hono } from "hono";

// ADMIN-01（工单 T-ADMIN-FIX-02）：CRON_SECRET 未设置时一律拒绝（dev/production 一致），
// 不再存在「未设即放行」分支；已设置时按原逻辑校验 x-cron-secret / Bearer 凭据。
export const verifyCronSecret = (c: any): boolean => {
	const secret = process.env.CRON_SECRET;

	// 未设置 secret：无条件拒绝，不再区分环境
	if (!secret) {
		return false;
	}

	const provided =
		c.req.header("x-cron-secret") ||
		c.req.header("authorization")?.replace("Bearer ", "");
	return provided === secret;
};

export const cronRouter = new Hono().post(
	"/cron/cancel-expired-orders",
	async (c) => {
		// 先区分「服务端未配置」与「凭据错误」，均返回 401 且不执行任何业务逻辑
		if (!process.env.CRON_SECRET) {
			return c.json({ error: "CRON_SECRET not configured" }, 401);
		}

		if (!verifyCronSecret(c)) {
			return c.json({ error: "Unauthorized: invalid CRON_SECRET" }, 401);
		}

		const result = await cancelExpiredOrders();
		return c.json({ success: true, data: result });
	},
);
