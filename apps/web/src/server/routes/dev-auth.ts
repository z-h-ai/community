/**
 * Dev-only auth helpers (`/api/dev-auth/*`).
 *
 * Mounted in `server/app.ts`. Every route is gated on NODE_ENV !== "production";
 * in production the router degrades to 404 so nothing is reachable.
 *
 * Purpose: local dev has no real SMS / mail / WeChat OAuth credentials, so:
 * - GET  /otp              → recent phone OTPs captured by the phoneNumber
 *                            sendOTP hook (packages/lib-server/src/auth/dev-otp-store.ts)
 * - GET  /wechat-mock      → redirect to the local mock WeChat authorization page
 * - POST /wechat-mock/login → upsert the mock WeChat user, then sign in via
 *                            better-auth's email-password API and pass the
 *                            Set-Cookie through, so the client gets a real session.
 */

import { auth } from "@community/lib-server/auth";
import { listDevOtps } from "@community/lib-server/auth/dev-otp-store";
import { db } from "@community/lib-server/database";
import { logger } from "@community/lib-server/logs";
import { MembershipLevel } from "@prisma/client";
import { Hono } from "hono";

const MOCK_WECHAT_EMAIL = "wechat-dev@wechat.mock";
const MOCK_WECHAT_PASSWORD = "wechat-dev-password";
const MOCK_WECHAT_NAME = "微信用户";

function devOnly() {
	return process.env.NODE_ENV !== "production";
}

export const devAuthRouter = new Hono()
	.get("/otp", async (c) => {
		if (!devOnly()) {
			return c.notFound();
		}
		const otps = listDevOtps();
		return c.json(
			{
				note: "dev-only：本地无真实短信，手机验证码在此查询（最新在前）",
				otps,
			},
			200,
			{ "Cache-Control": "no-store" },
		);
	})
	.get("/wechat-mock", (c) => {
		if (!devOnly()) {
			return c.notFound();
		}
		return c.redirect("/auth/wechat-dev-mock", 302);
	})
	.post("/wechat-mock/login", async (c) => {
		if (!devOnly()) {
			return c.notFound();
		}
		const body = await c.req.json().catch(() => ({}));
		const nickname =
			typeof body?.nickname === "string" && body.nickname.trim()
				? body.nickname.trim().slice(0, 30)
				: MOCK_WECHAT_NAME;

		// membershipLevel 可选入参：白名单 = Prisma 枚举 MembershipLevel 全部档位。
		// 不传或非法值（乱字符串/非字符串）一律按「不传」处理（requestedLevel 为
		// undefined），upsert 不携带该字段 → 完全不动 membershipLevel，保持 DB 现值/
		// 默认（VISITOR 语义），生成的 Prisma 参数与旧实现逐字节一致。
		const requestedLevel =
			typeof body?.membershipLevel === "string" &&
			(Object.values(MembershipLevel) as string[]).includes(
				body.membershipLevel,
			)
				? (body.membershipLevel as MembershipLevel)
				: undefined;

		// Upsert mock WeChat user（模拟微信侧账号体系，union 固定 dev 标识）
		const user = await db.user.upsert({
			where: { email: MOCK_WECHAT_EMAIL },
			// 默认不动 membershipLevel（保持现值），仅显式传合法档位才落库
			update: {
				name: nickname,
				emailVerified: true,
				...(requestedLevel ? { membershipLevel: requestedLevel } : {}),
			},
			create: {
				id: "demo-user-wechat-dev",
				email: MOCK_WECHAT_EMAIL,
				name: nickname,
				emailVerified: true,
				...(requestedLevel ? { membershipLevel: requestedLevel } : {}),
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});

		// 模拟 credential account（供 better-auth 邮箱密码登录）
		const { hashPassword } = await import("better-auth/crypto");
		const passwordHash = await hashPassword(MOCK_WECHAT_PASSWORD);
		await db.account.upsert({
			where: {
				accountId_providerId: {
					accountId: user.id,
					providerId: "credential",
				},
			},
			update: { password: passwordHash },
			create: {
				id: "demo-account-wechat-dev",
				providerId: "credential",
				accountId: user.id,
				userId: user.id,
				password: passwordHash,
				createdAt: new Date(),
				updatedAt: new Date(),
			},
		});

		// 走 better-auth 正式登录拿到真实 session cookie
		const response = await auth.api.signInEmail({
			body: { email: MOCK_WECHAT_EMAIL, password: MOCK_WECHAT_PASSWORD },
			asResponse: true,
		});
		logger.info(`[DEV_WECHAT] mock login ok for user ${user.id}`);
		return new Response(response.body, {
			status: response.status,
			headers: response.headers,
		});
	});
