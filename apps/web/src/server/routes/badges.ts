import { auth } from "@community/lib-server/auth";
import { db } from "@community/lib-server/database";
import {
	awardBadge,
	createBadge,
	getActiveBadges,
	getBadgeHolders,
	getUserBadges,
	initializeDefaultBadges,
	revokeBadge,
} from "@community/lib-server/database/prisma/queries/badges";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { zValidator } from "@hono/zod-validator";
import { BadgeRarity } from "@prisma/client";
import { Hono } from "hono";
import { z } from "zod";

const createBadgeSchema = z.object({
	name: z.string().min(1, "勋章名称不能为空"),
	description: z.string().min(1, "勋章描述不能为空"),
	iconUrl: z.string().url("无效的图标URL").optional(),
	rarity: z.nativeEnum(BadgeRarity).default(BadgeRarity.COMMON),
});

const awardBadgeSchema = z.object({
	userId: z.string().min(1, "用户ID不能为空"),
	badgeId: z.string().min(1, "勋章ID不能为空"),
	reason: z.string().optional(),
	expiresAt: z
		.string()
		.optional()
		.transform((val) => (val ? new Date(val) : undefined)),
});

export const badgesRouter = new Hono()
	// GET /badges - 获取所有活跃勋章
	.get("/", async (c) => {
		try {
			const badges = await getActiveBadges();
			return c.json({ badges });
		} catch (error) {
			console.error("Error fetching badges:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /badges - 创建新勋章（管理员功能）
	.post("/", zValidator("json", createBadgeSchema), async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			if (!hasPermission(session.user, AdminPermission.MANAGE_BADGES)) {
				return c.json({ error: "Forbidden" }, 403);
			}

			const data = c.req.valid("json");

			const badge = await createBadge({
				name: data.name,
				description: data.description,
				iconUrl: data.iconUrl,
				rarity: data.rarity,
			});

			return c.json({ badge });
		} catch (error) {
			console.error("Error creating badge:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /badges/award - 颁发勋章给用户
	.post("/award", zValidator("json", awardBadgeSchema), async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			if (!hasPermission(session.user, AdminPermission.AWARD_BADGES)) {
				return c.json({ error: "Forbidden" }, 403);
			}

			const data = c.req.valid("json");

			// 存在性预检：不存在的 badgeId/userId 直接 404，避免 FK 违例被误判成 409（VFY-ACCOUNT-09）
			const [badgeRecord, targetUser] = await Promise.all([
				db.badge.findUnique({
					where: { id: data.badgeId },
					select: { id: true },
				}),
				db.user.findUnique({
					where: { id: data.userId },
					select: { id: true },
				}),
			]);

			if (!badgeRecord) {
				return c.json({ error: "Badge not found" }, 404);
			}
			if (!targetUser) {
				return c.json({ error: "User not found" }, 404);
			}

			const userBadge = await awardBadge({
				userId: data.userId,
				badgeId: data.badgeId,
				awardedBy: session.user.id,
				reason: data.reason,
				expiresAt: data.expiresAt,
			});

			return c.json({ userBadge });
		} catch (error) {
			console.error("Error awarding badge:", error);

			// 真实重复颁发（badge/user 均存在时的显式冲突）→ 409
			if (
				error instanceof Error &&
				error.message === "用户已拥有该勋章"
			) {
				return c.json({ error: "用户已拥有该勋章" }, 409);
			}

			// Prisma 外键违例兜底（并发窗口下记录被删）→ 404
			if (
				typeof error === "object" &&
				error !== null &&
				(error as { code?: string }).code === "P2003"
			) {
				return c.json({ error: "Badge or user not found" }, 404);
			}

			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /badges/user/:userId - 获取用户勋章
	.get("/user/:userId", async (c) => {
		try {
			const userId = c.req.param("userId");
			const userBadges = await getUserBadges(userId);
			return c.json({ userBadges });
		} catch (error) {
			console.error("Error fetching user badges:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /badges/my - 获取当前用户勋章
	.get("/my", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const userBadges = await getUserBadges(session.user.id);
			return c.json({ userBadges });
		} catch (error) {
			console.error("Error fetching my badges:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// GET /badges/:badgeId/holders - 获取勋章获得者列表
	.get("/:badgeId/holders", async (c) => {
		try {
			const badgeId = c.req.param("badgeId");
			const holders = await getBadgeHolders(badgeId);
			return c.json({ holders });
		} catch (error) {
			console.error("Error fetching badge holders:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// DELETE /badges/user/:userId/:badgeId - 撤销用户勋章
	.delete("/user/:userId/:badgeId", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			if (!hasPermission(session.user, AdminPermission.MANAGE_BADGES)) {
				return c.json({ error: "Forbidden" }, 403);
			}

			const userId = c.req.param("userId");
			const badgeId = c.req.param("badgeId");

			// 先确认持有关系存在，未持有撤销返回 404 而非 500（VFY-ACCOUNT-10）
			const userBadge = await db.userBadge.findUnique({
				where: {
					userId_badgeId: {
						userId,
						badgeId,
					},
				},
			});

			if (!userBadge) {
				return c.json({ error: "User badge not found" }, 404);
			}

			await revokeBadge(userId, badgeId);

			return c.json({ success: true });
		} catch (error) {
			console.error("Error revoking badge:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	})

	// POST /badges/initialize - 初始化默认勋章（系统管理功能）
	.post("/initialize", async (c) => {
		try {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});

			if (!session?.user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			if (!hasPermission(session.user, AdminPermission.MANAGE_SYSTEM)) {
				return c.json({ error: "Forbidden" }, 403);
			}

			const badges = await initializeDefaultBadges();

			return c.json({
				message: `成功创建 ${badges.length} 个默认勋章`,
				badges,
			});
		} catch (error) {
			console.error("Error initializing default badges:", error);
			return c.json({ error: "Internal server error" }, 500);
		}
	});

export default badgesRouter;
