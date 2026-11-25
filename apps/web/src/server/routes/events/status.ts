import { canManageEvent } from "@/features/permissions/events";
import { auth } from "@community/lib-server/auth";
import { getEventById, updateEvent } from "@community/lib-server/database";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { z } from "zod";

const app = new Hono();

const toggleRegistrationSchema = z.object({
	action: z.enum(["close", "open"]),
});

// POST /api/events/:id/status/registration - Toggle registration status
app.post(
	"/:id/registration",
	zValidator("json", toggleRegistrationSchema),
	async (c) => {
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

			const eventId = c.req.param("id");
			const { action } = c.req.valid("json");

			// Check if user owns the event
			const existingEvent = await getEventById(eventId);
			if (!existingEvent) {
				return c.json(
					{
						success: false,
						error: "Event not found",
					},
					404,
				);
			}

			// DEF-EVENTS-014（B3）：报名开关权限接入 canManageEvent 共管体系
			// （活动管理员 ACCEPTED + canEditEvent、所属组织 owner/admin）——
			// 此前仅比对 organizerId 本人，管理员共管断链（管理员调开关 403）。
			// 组织者本人行为不变（canManageEvent 首分支即 organizerId）。
			const hasManagePermission = await canManageEvent(
				eventId,
				session.user.id,
			);
			if (!hasManagePermission) {
				return c.json(
					{
						success: false,
						error: "Unauthorized: You can only manage your own events",
					},
					403,
				);
			}

			// DEF-EVENTS-006（B2）：停止/开启报名只服务 PUBLISHED ↔
			// REGISTRATION_CLOSED 双向通道；其余来源态属非法迁移（400），
			// 进行中/终态的推进走 PUT /api/events/:id 的生命周期迁移守卫。
			if (
				(action === "close" && existingEvent.status !== "PUBLISHED") ||
				(action === "open" &&
					existingEvent.status !== "REGISTRATION_CLOSED")
			) {
				return c.json(
					{
						success: false,
						error: `当前状态 ${existingEvent.status} 不允许${action === "close" ? "停止" : "开启"}报名`,
						code: "INVALID_STATUS_TRANSITION",
					},
					400,
				);
			}

			// Determine new status based on action and current status
			let newStatus: string;
			if (action === "close") {
				newStatus = "REGISTRATION_CLOSED";
			} else {
				// action === "open"
				// When opening registration, return to PUBLISHED if it was closed
				newStatus =
					existingEvent.status === "REGISTRATION_CLOSED"
						? "PUBLISHED"
						: existingEvent.status;
			}

			// Only update if status is actually changing
			if (existingEvent.status === newStatus) {
				return c.json({
					success: true,
					message: `Registration is already ${action === "close" ? "closed" : "open"}`,
					event: { ...existingEvent, status: newStatus },
				});
			}

			// Update the event status
			const updatedEvent = await updateEvent(eventId, {
				status: newStatus as
					| "DRAFT"
					| "PUBLISHED"
					| "REGISTRATION_CLOSED"
					| "ONGOING"
					| "COMPLETED"
					| "CANCELLED",
			});

			return c.json({
				success: true,
				message: `Registration ${action === "close" ? "closed" : "opened"} successfully`,
				event: updatedEvent,
			});
		} catch (error) {
			console.error("Error updating registration status:", error);
			return c.json(
				{
					success: false,
					error: "Failed to update registration status",
				},
				500,
			);
		}
	},
);

export default app;
