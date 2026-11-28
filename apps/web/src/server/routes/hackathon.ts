import { ACTIVE_REGISTRATION_STATUSES } from "@/features/event-submissions/constants";
import {
	HackathonConfigSchema,
	withHackathonConfigDefaults,
} from "@/features/hackathon/config";
import { auth } from "@community/lib-server/auth/auth";
import { findEventByIdOrShortId } from "@community/lib-server/database";
import { db } from "@community/lib-server/database/prisma";
import { zValidator } from "@hono/zod-validator";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

// 部分键 PUT 与未知键（被 zod 剥离）原先都会整包覆盖 hackathonConfig，
// 造成静默清空（VFY-EVENTS-10）。这里改为与库内配置 deep-merge：
// 对象键一级合并、数组与标量整体替换、库内多余键（含 schema 外键）保留。
const mergeHackathonConfig = (
	existing: Record<string, unknown> | null,
	incoming: Record<string, unknown>,
): Record<string, unknown> => {
	const merged: Record<string, unknown> = { ...(existing ?? {}) };
	for (const [key, value] of Object.entries(incoming)) {
		const current = merged[key];
		if (
			value !== null &&
			typeof value === "object" &&
			!Array.isArray(value) &&
			current !== null &&
			typeof current === "object" &&
			!Array.isArray(current)
		) {
			merged[key] = {
				...(current as Record<string, unknown>),
				...(value as Record<string, unknown>),
			};
		} else {
			merged[key] = value;
		}
	}
	return merged;
};

const app = new Hono()
	// 获取黑客松配置
	.get("/events/:eventId/hackathon-config", async (c) => {
		const eventIdentifier = c.req.param("eventId");

		try {
			const event = await findEventByIdOrShortId(eventIdentifier, {
				select: {
					id: true,
					title: true,
					type: true,
					hackathonConfig: true,
				},
			});

			if (!event) {
				throw new HTTPException(404, {
					message: "Event not found",
				});
			}

			if (event.type !== "HACKATHON") {
				throw new HTTPException(400, {
					message: "Event is not a hackathon",
				});
			}

			return c.json({
				success: true,
				data: withHackathonConfigDefaults(event.hackathonConfig as any),
			});
		} catch (error) {
			console.error("Error fetching hackathon config:", error);
			if (error instanceof HTTPException) {
				throw error;
			}
			throw new HTTPException(500, {
				message: "Failed to fetch hackathon configuration",
			});
		}
	})

	// 设置黑客松配置 (仅活动组织者)
	.put(
		"/events/:eventId/hackathon-config",
		zValidator("json", HackathonConfigSchema),
		async (c) => {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});
			if (!session) {
				throw new HTTPException(401, {
					message: "Authentication required",
				});
			}

			const eventIdentifier = c.req.param("eventId");
			const config = c.req.valid("json");

			try {
				// 检查活动是否存在及权限
				const event = await findEventByIdOrShortId(eventIdentifier, {
					select: {
						id: true,
						type: true,
						organizerId: true,
						organizationId: true,
						hackathonConfig: true,
					},
				});

				if (!event) {
					throw new HTTPException(404, {
						message: "Event not found",
					});
				}

				if (event.type !== "HACKATHON") {
					throw new HTTPException(400, {
						message: "Event is not a hackathon",
					});
				}

				// 检查用户权限：活动组织者或组织管理员
				let hasPermission = event.organizerId === session.user.id;

				if (!hasPermission && event.organizationId) {
					const membership = await db.member.findUnique({
						where: {
							organizationId_userId: {
								organizationId: event.organizationId,
								userId: session.user.id,
							},
						},
					});
					hasPermission = Boolean(
						membership &&
							(membership.role === "owner" ||
								membership.role === "admin"),
					);
				}

				if (!hasPermission) {
					throw new HTTPException(403, {
						message:
							"You don't have permission to configure this hackathon",
					});
				}

				// 更新黑客松配置（deep-merge：仅部分键或含未知键的 PUT
				// 不再整包清空库内配置，VFY-EVENTS-10）
				const existingConfig =
					typeof event.hackathonConfig === "object" &&
					event.hackathonConfig !== null &&
					!Array.isArray(event.hackathonConfig)
						? (event.hackathonConfig as Record<string, unknown>)
						: null;
				const mergedConfig = mergeHackathonConfig(
					existingConfig,
					config as Record<string, unknown>,
				);

				const updatedEvent = await db.event.update({
					where: { id: event.id },
					data: {
						hackathonConfig:
							mergedConfig as unknown as typeof config,
					},
					select: {
						id: true,
						title: true,
						hackathonConfig: true,
					},
				});

				return c.json({
					success: true,
					data: updatedEvent,
					message: "Hackathon configuration updated successfully",
				});
			} catch (error) {
				console.error("Error updating hackathon config:", error);
				if (error instanceof HTTPException) {
					throw error;
				}
				throw new HTTPException(500, {
					message: "Failed to update hackathon configuration",
				});
			}
		},
	)

	// 获取黑客松投票结果
	.get("/events/:eventId/voting-results", async (c) => {
		const eventIdentifier = c.req.param("eventId");

		try {
			const event = await findEventByIdOrShortId(eventIdentifier, {
				select: {
					id: true,
					type: true,
					hackathonConfig: true,
				},
			});

			if (!event) {
				throw new HTTPException(404, {
					message: "Event not found",
				});
			}

			if (event.type !== "HACKATHON") {
				throw new HTTPException(400, {
					message: "Event is not a hackathon",
				});
			}

			const eventId = event.id;

			// 获取所有提交的作品及其评分
			const submissions = await db.eventProjectSubmission.findMany({
				where: {
					eventId,
					status: { in: ["APPROVED", "AWARDED"] },
					// 作品隔离（F1）：赛果榜只列活动作品，报名链关联的个人作品
					// （isSubmission=false）即使被审核通过也不进入榜单
					project: {
						communityUseAuth: true,
						isSubmission: true,
					},
					user: {
						eventRegistrations: {
							some: {
								eventId,
								status: {
									in: ACTIVE_REGISTRATION_STATUSES,
								},
							},
						},
					},
				},
				include: {
					project: {
						select: {
							id: true,
							title: true,
							description: true,
							screenshots: true,
						},
					},
					user: {
						select: {
							id: true,
							name: true,
							username: true,
							image: true,
						},
					},
					awards: {
						include: {
							award: {
								select: {
									id: true,
									name: true,
									description: true,
									level: true,
									iconUrl: true,
									badgeUrl: true,
								},
							},
						},
					},
				},
				orderBy: [
					{ finalScore: "desc" },
					{ judgeScore: "desc" },
					{ audienceScore: "desc" },
				],
			});

			// Get voting config
			const normalizedConfig = withHackathonConfigDefaults(
				event.hackathonConfig as any,
			);
			// Note: Results can be viewed anytime, no need to check votingOpen
			const judgeWeight = normalizedConfig.voting.judgeWeight;
			const publicWeight = normalizedConfig.voting.publicWeight;

			const results = submissions.map((submission, index) => ({
				id: submission.id,
				projectId: submission.project.id,
				title: submission.title,
				description: submission.description,
				project: submission.project,
				user: submission.user,
				judgeScore: submission.judgeScore,
				audienceScore: submission.audienceScore,
				finalScore: submission.finalScore,
				// 计算综合评分（如果两个分数都存在）
				weightedScore:
					submission.judgeScore && submission.audienceScore
						? submission.judgeScore * judgeWeight +
							submission.audienceScore * publicWeight
						: submission.finalScore ||
							submission.judgeScore ||
							submission.audienceScore ||
							0,
				rank: index + 1,
				awards: submission.awards,
			}));

			return c.json({
				success: true,
				data: {
					submissions: results,
					config: normalizedConfig.voting,
					lastUpdated: new Date().toISOString(),
				},
			});
		} catch (error) {
			console.error("Error fetching voting results:", error);
			if (error instanceof HTTPException) {
				throw error;
			}
			throw new HTTPException(500, {
				message: "Failed to fetch voting results",
			});
		}
	})

	// 观众投票 API —— 已下线（DEF-EVENTS-023，B4）
	// 全仓 grep 裁决（CROSS-04/EV-011 同款流程）：本端点（voteType=AUDIENCE/JUDGE
	// 双轨实现，写 projectLike + judgeScore/audienceScore）零调用方——前端投票
	// 全量走 event-projects.ts 主链 `POST/DELETE /api/submissions/:submissionId/vote`
	// （useVoteSubmission/useUnvoteSubmission → SubmissionQrVotePage/
	// SubmissionDetail/EventSubmissionsGallery），全仓无任何 voteType 请求体
	// 生产方；其两类能力均有已接线等价通道：
	// - 观众投票 → 主链投票端点（配额/资格/窗口校验完整）
	// - 点赞语义 → `POST/DELETE /api/projects/:id/like`（projects.ts）
	// - 评委评分 → `PUT /api/submissions/:submissionId/review` 的 judgeScore
	//   （DEF-EVENTS-001 已接线审核链，0-100 口径）
	// 与主链并存属语义重叠双轨（行为差异：本端点绕过配额/endTime 闸，
	// projectLike 与 projectVote 两套票数互不相通），按 CROSS-04 手法
	// 下线为 410 Gone：存量误调用可感知端点迁移而非误以为投票成功。
	.post("/events/:eventId/submissions/:submissionId/vote", (c) => {
		return c.json(
			{
				success: false,
				error: "此投票接口已下线：观众投票请用 POST /api/submissions/:submissionId/vote，评委评分请用 PUT /api/submissions/:submissionId/review",
				code: "ENDPOINT_RETIRED",
			},
			410,
		);
	})

	// 快速控制活动流程状态 (管理员专用) - 切换报名/提交/投票开关
	// DEF-EVENTS-004（B2）：类型通用化——非 HACKATHON（MEETUP 等）同样具备
	// submissionsOpen/votingOpen 双向读写通道（E2E ND2-2 实证原类型闸门
	// 双向 400 锁死；schema 三闸为通用列，非黑客松专属）
	.put(
		"/events/:eventId/controls",
		zValidator(
			"json",
			z.object({
				registrationOpen: z.boolean().optional(),
				submissionsOpen: z.boolean().optional(),
				votingOpen: z.boolean().optional(),
				// New: toggle whether the public gallery displays vote counts and live standings
				showVotesOnGallery: z.boolean().optional(),
			}),
		),
		async (c) => {
			const session = await auth.api.getSession({
				headers: c.req.raw.headers,
			});
			if (!session) {
				throw new HTTPException(401, {
					message: "Authentication required",
				});
			}

			const eventIdentifier = c.req.param("eventId");
			const {
				registrationOpen,
				submissionsOpen,
				votingOpen,
				showVotesOnGallery,
			} = c.req.valid("json");

			try {
				// 检查活动是否存在及权限
				const event = await findEventByIdOrShortId(eventIdentifier, {
					select: {
						id: true,
						type: true,
						organizerId: true,
						organizationId: true,
					},
				});

				if (!event) {
					throw new HTTPException(404, {
						message: "Event not found",
					});
				}

				// 检查用户权限：活动组织者或组织管理员
				let hasPermission = event.organizerId === session.user.id;

				if (!hasPermission && event.organizationId) {
					const membership = await db.member.findUnique({
						where: {
							organizationId_userId: {
								organizationId: event.organizationId,
								userId: session.user.id,
							},
						},
					});
					hasPermission = Boolean(
						membership &&
							(membership.role === "owner" ||
								membership.role === "admin"),
					);
				}

				if (!hasPermission) {
					throw new HTTPException(403, {
						message:
							"You don't have permission to control this hackathon",
					});
				}

				// 只更新提供的字段
				const updateData: any = {};
				if (registrationOpen !== undefined) {
					updateData.registrationOpen = registrationOpen;
				}
				if (submissionsOpen !== undefined) {
					updateData.submissionsOpen = submissionsOpen;
				}
				if (votingOpen !== undefined) {
					updateData.votingOpen = votingOpen;
				}

				if (showVotesOnGallery !== undefined) {
					updateData.showVotesOnGallery = showVotesOnGallery;
				}

				const updatedEvent = await db.event.update({
					where: { id: event.id },
					data: updateData,
					select: {
						id: true,
						title: true,
						registrationOpen: true,
						submissionsOpen: true,
						votingOpen: true,
						showVotesOnGallery: true,
					},
				});

				return c.json({
					success: true,
					data: updatedEvent,
					message: "Event controls updated successfully",
				});
			} catch (error) {
				console.error("Error updating hackathon controls:", error);
				if (error instanceof HTTPException) {
					throw error;
				}
				throw new HTTPException(500, {
					message: "Failed to update hackathon controls",
				});
			}
		},
	);

export default app;
