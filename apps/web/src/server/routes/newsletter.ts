import { db } from "@community/lib-server/database/prisma";
import { logger } from "@community/lib-server/logs";
import { sendEmail } from "@community/lib-server/mail";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import { resolver, validator } from "hono-openapi/zod";
import { z } from "zod";
import { localeMiddleware } from "../middleware/locale";

/**
 * Newsletter subscription endpoint for Zhihui
 *
 * Features:
 * - Email validation
 * - Internationalized confirmation emails
 * - Error handling and logging
 */

const newsletterEmailSchema = z.object({
	email: z.string().email("Please provide a valid email address"),
});

export const newsletterRouter = new Hono().basePath("/newsletter").post(
	"/signup",
	localeMiddleware,
	validator("form", newsletterEmailSchema),
	describeRoute({
		tags: ["Newsletter"],
		summary: "Subscribe to Zhihui newsletter",
		description:
			"Subscribes an email address to receive hackathon updates and event announcements",
		responses: {
			204: {
				description:
					"Subscription successful - confirmation email sent",
			},
			400: {
				description: "Invalid email format",
				content: {
					"application/json": {
						schema: resolver(
							z.object({
								error: z.string(),
							}),
						),
					},
				},
			},
			500: {
				description: "Email delivery failed",
				content: {
					"application/json": {
						schema: resolver(
							z.object({
								error: z.string(),
							}),
						),
					},
				},
			},
		},
	}),
	async (ctx) => {
		const { email } = ctx.req.valid("form");
		const locale = ctx.get("locale");

		try {
			// DEF-SHELL-003（B3）：订阅落库。UserEmailPreference 以 userId 为唯一
			// 键，仅能承载已注册用户——邮箱已注册时 upsert 偏好（subscribeNewsletter
			// 置 true），未注册邮箱无 DB 宿主，维持邮件服务商侧存储（幂等，不阻塞
			// 发信；写库失败仅记日志，不改变既有发信语义）
			const user = await db.user.findFirst({
				where: { email: { equals: email.trim(), mode: "insensitive" } },
				select: { id: true },
			});
			if (user) {
				try {
					await db.userEmailPreference.upsert({
						where: { userId: user.id },
						create: { userId: user.id, subscribeNewsletter: true },
						update: { subscribeNewsletter: true },
					});
					logger.info(
						`Newsletter preference recorded for user ${user.id}`,
					);
				} catch (preferenceError) {
					logger.error("Failed to record newsletter preference:", {
						email,
						error: preferenceError,
					});
				}
			} else {
				logger.info(
					`Newsletter signup for unregistered email (email-provider-side storage only): ${email}`,
				);
			}

			// Send localized confirmation email
			await sendEmail({
				to: email,
				locale,
				templateId: "newsletterSignup",
				context: {},
			});

			logger.info(`Newsletter signup: ${email} (locale: ${locale})`);

			return ctx.body(null, 204);
		} catch (error) {
			logger.error("Newsletter signup failed:", { email, error });

			return ctx.json(
				{ error: "Failed to send confirmation email" },
				500,
			);
		}
	},
);
