import { auth } from "@community/lib-server/auth/auth";
import { db } from "@community/lib-server/database/prisma/client";
import {
	checkUserRegistration,
	getEventRecommendations,
	refreshEventRecommendations,
	submitRecommendationFeedback,
} from "@community/lib-server/database/prisma/queries/event-recommendations";
import { Hono } from "hono";
import { headers } from "next/headers";
import { z } from "zod";

// 入口先解析并判定活动存在：不存在的 eventId 返回 404 而不是落到 500
// （VFY-EVENTS-06）。下游 query 只按 cuid 查询，这里同时兼容 shortId，
// 统一折算成规范 id 供后续使用。
const resolveEventId = async (identifier: string) => {
	const isCuid = identifier.length === 25 && identifier.startsWith("c");
	const event = await db.event.findFirst({
		where: isCuid ? { id: identifier } : { shortId: identifier },
		select: { id: true },
	});
	return event?.id ?? null;
};

export const eventRecommendationsApp = new Hono()
	// 获取活动推荐
	.get("/events/:eventId/recommendations", async (c) => {
		try {
			const eventIdParam = c.req.param("eventId");

			const eventId = await resolveEventId(eventIdParam);
			if (!eventId) {
				return c.json({ error: "Event not found" }, 404);
			}

			// 尝试获取当前用户（可选）
			let userId: string | undefined;
			try {
				const h = await headers();
				const authHeader = h.get("authorization");

				if (authHeader) {
					const session = await auth.api.getSession({ headers: h });
					userId = session?.user?.id;
				}
			} catch (error) {
				// 用户未登录，继续返回统一推荐
			}

			// 如果用户已登录且已报名，返回个性化推荐
			if (userId) {
				try {
					const isRegistered = await checkUserRegistration(
						eventId,
						userId,
					);
					if (!isRegistered) {
						// 未报名用户看统一推荐
						userId = undefined;
					}
				} catch (error) {
					userId = undefined;
				}
			}

			const recommendations = await getEventRecommendations(
				eventId,
				userId,
			);

			if (!recommendations) {
				return c.json({ error: "Failed to get recommendations" }, 500);
			}

			return c.json({
				success: true,
				type: userId ? "PERSONAL" : "UNIFIED",
				recommendations,
			});
		} catch (error) {
			console.error("Error in recommendations API:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// 刷新推荐
	.post("/events/:eventId/recommendations/refresh", async (c) => {
		try {
			const eventIdParam = c.req.param("eventId");

			const eventId = await resolveEventId(eventIdParam);
			if (!eventId) {
				return c.json({ error: "Event not found" }, 404);
			}

			// 获取当前用户（可选）
			let userId: string | undefined;
			try {
				const h = await headers();
				const session = await auth.api.getSession({ headers: h });
				userId = session?.user?.id;

				if (userId) {
					const isRegistered = await checkUserRegistration(
						eventId,
						userId,
					);
					if (!isRegistered) {
						userId = undefined;
					}
				}
			} catch (error) {
				// 用户未登录或检查失败
				userId = undefined;
			}

			const recommendations = await refreshEventRecommendations(
				eventId,
				userId,
			);

			if (!recommendations) {
				return c.json(
					{ error: "Failed to refresh recommendations" },
					500,
				);
			}

			return c.json({
				success: true,
				type: userId ? "PERSONAL" : "UNIFIED",
				recommendations,
			});
		} catch (error) {
			console.error("Error refreshing recommendations:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// 提交推荐反馈
	.post("/recommendations/:recommendationId/feedback", async (c) => {
		try {
			const recommendationId = c.req.param("recommendationId");

			// 需要用户登录
			const h = await headers();
			const session = await auth.api.getSession({ headers: h });

			if (!session?.user?.id) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			// 验证请求体
			const feedbackSchema = z.object({
				helpful: z.boolean(),
				comment: z.string().optional(),
			});

			const body = await c.req.json();
			const { helpful, comment } = feedbackSchema.parse(body);

			const success = await submitRecommendationFeedback(
				recommendationId,
				session.user.id,
				helpful,
				comment,
			);

			if (!success) {
				return c.json({ error: "Failed to submit feedback" }, 500);
			}

			return c.json({ success: true });
		} catch (error) {
			console.error("Error submitting feedback:", error);
			if (error instanceof z.ZodError) {
				return c.json(
					{ error: "Invalid request data", details: error.issues },
					400,
				);
			}
			return c.json({ error: "Internal server error" }, 500);
		}
	});
