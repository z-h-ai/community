import { randomBytes } from "node:crypto";
import {
	ACTIVE_REGISTRATION_STATUSES,
	PUBLIC_SUBMISSION_STATUSES,
	isActiveRegistrationStatus,
} from "@/features/event-submissions/constants";
import {
	canCastVote,
	getPublicVotingConfigForEvent,
	getPublicVotingPolicyForEvent,
	getRemainingVotes,
} from "@/features/event-submissions/server/public-voting-policy";
import type { SubmissionPageSnapshot } from "@/features/event-submissions/types";
import { normalizeSubmissionFormConfig } from "@/features/event-submissions/utils";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import {
	TEAM_JOIN_BLOCK_ERRORS,
	type TeamJoinBlockReason,
	buildTeamJoinPath,
	evaluateTeamJoinEligibility,
	getTeamMemberCap,
	isEventEnded,
	resolveTeamMaxSize,
} from "@/features/event-submissions/utils/team-join-policy";
import { MAX_TEAM_SIZE_LIMIT } from "@/features/hackathon/config";
import { NotificationService } from "@/features/notifications/service";
import { canManageEventRegistrations } from "@/features/permissions/events";
import { config } from "@community/config";
import { auth } from "@community/lib-server/auth/auth";
import { ensureImageSafe } from "@community/lib-server/content-moderation";
import { findEventByIdOrShortId } from "@community/lib-server/database";
import { db } from "@community/lib-server/database/prisma";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { zValidator } from "@hono/zod-validator";
import type { Prisma, Project, SubmissionStatus } from "@prisma/client";
import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import { resolveUploadDriver } from "../storage/local-storage";
import {
	deleteStoredObjectsBestEffort,
	findDeletableSubmissionObjectRefs,
} from "../storage/object-cleanup";

const MAX_VOTES_PER_USER = 3;
const MAX_FILE_SIZE = Number(
	process.env.MAX_FILE_SIZE || config.storage.maxFileSizeBytes,
);

const attachmentSchema = z.object({
	id: z.string().optional(),
	fileName: z.string().min(1).max(255),
	// mock（local driver）下前端上传拿到的是同源相对路径，
	// z.url() 会拒掉整条提交；放宽为相对路径或合法 URL（S3EV-4）
	fileUrl: z
		.string()
		.max(2048)
		.refine((v) => v.startsWith("/") || URL.canParse(v), {
			message: "附件地址格式不正确",
		}),
	fileType: z.string().min(1),
	mimeType: z.string().min(1).max(255).optional(),
	fileSize: z.number().int().min(0).max(MAX_FILE_SIZE),
	order: z.number().int().min(0).optional(),
});

type AttachmentInput = z.infer<typeof attachmentSchema>;

// add-event-submission-showcase §8/§11：作品页面快照（公开图片）。url 与
// 封面/附件同口径：local 上传驱动（UPLOAD_DRIVER=local，或未配置对象存储时
// 的自动回退）返回同源相对路径 /api/uploads/file/...，只收绝对地址会让这类
// 部署的表单保存快照必败（附件字段 S3EV-4 同坑）。绝对地址协议限定 http/https
//（javascript:/data:/ftp: 拒绝）；相对路径只收以单个 / 开头的站内绝对路径
//（//host 这种协议相对地址会跨站，拒绝）。capturedAt/width/height/source 可空
// 可省略。整个字段 null 表示移除快照，不传表示不改。
const SNAPSHOT_URL_MESSAGE = "快照地址必须是站内路径或 http/https 链接";

function isPageSnapshotUrl(value: string): boolean {
	if (value.startsWith("/")) {
		return !value.startsWith("//");
	}
	try {
		const { protocol } = new URL(value);
		return protocol === "http:" || protocol === "https:";
	} catch {
		return false;
	}
}

export const pageSnapshotSchema = z.object({
	url: z
		.string()
		.max(2048)
		.refine(isPageSnapshotUrl, { message: SNAPSHOT_URL_MESSAGE }),
	capturedAt: z.string().datetime().nullable().optional(),
	width: z.number().int().positive().nullable().optional(),
	height: z.number().int().positive().nullable().optional(),
	source: z.enum(["capture", "upload"]).nullable().optional(),
});

type PageSnapshotInput = z.infer<typeof pageSnapshotSchema>;

/**
 * HH-ITER-R1-A6：投稿网页快照在创建时必填（投屏展示依赖快照兜底）。
 * schema 层保持 optional（create/update 共用 baseSubmissionSchema，
 * 在那里强制会把编辑也拦下），闸抽成纯函数仅由 create 处理器接线；
 * 独立于 demoUrlEnabled——活动关闭「项目链接」时快照同样必填。
 */
export function assertPageSnapshotRequired(
	pageSnapshot: PageSnapshotInput | null | undefined,
): void {
	if (!pageSnapshot?.url) {
		throw new HTTPException(400, {
			message: "网页快照（pageSnapshot）为必填",
		});
	}
}

const baseSubmissionSchema = z.object({
	name: z.string().min(1).max(50),
	tagline: z.string().max(100).optional(),
	description: z
		.string()
		.max(5000)
		.optional()
		.or(z.literal(""))
		.transform((value) => sanitizeOptionalString(value)),
	demoUrl: z
		.string()
		.url()
		.optional()
		.or(z.literal(""))
		.transform((value) => sanitizeOptionalString(value)),
	// 网页快照（提交时在浏览器里截取或上传的作品页面截图）；null = 移除
	pageSnapshot: pageSnapshotSchema.nullable().optional(),
	teamLeaderId: z.string().optional(),
	// zod 只做宽松外层兜底（队伍总人数上限 − 队长）；真实容量按活动配置在
	// 处理器里校验（assertTeamMemberCapacity，与扫码入队同口径）
	teamMemberIds: z
		.array(z.string())
		.max(MAX_TEAM_SIZE_LIMIT - 1)
		.optional()
		.refine((ids) => !ids || new Set(ids).size === ids.length, {
			message: "Duplicate team member ids are not allowed",
		}),
	// TEAM-QR-01：编辑表单加载时已知的成员快照（当时的队长 + 队员）。提供时服务端
	// 保留「加载之后才出现」的成员（如二维码入队），避免旧表单状态把它们清掉；
	// 不提供（旧客户端 / 其它 API 消费方）维持整体覆盖语义。上限 = 队长 + 队员
	//（队伍总人数上限）。
	knownTeamMemberIds: z.array(z.string()).max(MAX_TEAM_SIZE_LIMIT).optional(),
	attachments: z.array(attachmentSchema).optional(),
	communityUseAuthorization: z.boolean(),
	customFields: z.record(z.string(), z.any()).optional(),
	// HH-ITER-R1-A5：管理员代提交——目标用户 ID；缺省 = 当前登录用户本人
	// 提交。userId≠self 仅活动管理面（canManageEventRegistrations）或平台
	// 超管（isAdmin）可走，无旁路 403（与签到代签 checkin.ts 同构）。
	userId: z.string().optional(),
});

// 导出仅供测试（schema 用例直接断言）；运行时行为不变
export const createSubmissionSchema = baseSubmissionSchema;
export const updateSubmissionSchema = baseSubmissionSchema.partial();

// TEAM-QR-01：扫码入队请求体。空串不做 min(1) 拦截，交给令牌反查按「无效令牌」404，
// 与 GET 预览的口径一致；缺字段 / 非对象才是 400。
// 评审修正补 max(128)：令牌是 43 字符的 base64url，超长串在入口即 400，不进库查询。
const TEAM_JOIN_TOKEN_MAX_LENGTH = 128;
const teamJoinSchema = z.object({
	token: z.string().max(TEAM_JOIN_TOKEN_MAX_LENGTH),
});

// DEF-EVENTS-015（B3）：公开作品列表查询补 zod 枚举校验（W-2 弱校验收敛）。
// 既有合法请求 100% 兼容（红线4）：前端现存调用面 sort 仅发
// createdAt/name/voteCount（ALL_SORT_OPTIONS 与 awards-ceremony/
// slide/QR/detail 各页），order 仅发 asc/desc；非法脏值由静默回退
// 改为 400（TC-EVENTS-017）。
const submissionListQuerySchema = z.object({
	sort: z.enum(["createdAt", "name", "voteCount"]).default("voteCount"),
	order: z.enum(["asc", "desc"]).default("desc"),
	includePrivateFields: z
		.string()
		.optional()
		.transform((value) => value === "true"),
});

const userSummarySelect = {
	id: true,
	name: true,
	image: true,
	username: true,
	email: true,
	bio: true,
	userRoleString: true,
	phoneNumber: true,
	wechatId: true,
	region: true,
	currentWorkOn: true,
};
// HH-ITER-R1-A6：export 供作品广场复用同一关联装载
export const submissionInclude = {
	project: {
		include: {
			attachments: {
				orderBy: { order: "asc" as const },
			},
			members: {
				include: {
					user: {
						select: userSummarySelect,
					},
				},
			},
			user: {
				select: userSummarySelect,
			},
			_count: {
				select: {
					votes: true,
					members: true,
				},
			},
		},
	},
	user: {
		select: userSummarySelect,
	},
	event: {
		select: {
			id: true,
			shortId: true,
			title: true,
			startTime: true,
			endTime: true,
			organizerId: true,
			organizationId: true,
			type: true,
			requireProjectSubmission: true,
			submissionsEnabled: true,
			hackathonConfig: true,
			votingOpen: true,
			projectSubmissionDeadline: true,
			submissionFormConfig: true,
		},
	},
	reviewer: {
		select: {
			id: true,
			name: true,
			image: true,
		},
	},
	awards: {
		include: {
			award: true,
		},
	},
} satisfies Prisma.EventProjectSubmissionInclude;

export type SubmissionWithRelations = Prisma.EventProjectSubmissionGetPayload<{
	include: typeof submissionInclude;
}>;

// TEAM-QR-01：队伍邀请 / 入队专用轻量 select——不带任何成员 PII（邮箱 / 手机等），
// 公开预览与入队端点只从这里取数，避免误用 submissionInclude 把隐私带出去。
const teamSelect = {
	id: true,
	projectId: true,
	userId: true,
	teamJoinToken: true,
	project: {
		select: {
			id: true,
			title: true,
			userId: true,
			user: { select: { name: true } },
			members: { select: { userId: true } },
		},
	},
} satisfies Prisma.EventProjectSubmissionSelect;

type TeamSubmission = Prisma.EventProjectSubmissionGetPayload<{
	select: typeof teamSelect;
}>;

// shortId 拼 joinPath；endTime 判活动结束；hackathonConfig 算容量；归属两列做管理鉴权
const teamEventSelect = {
	id: true,
	shortId: true,
	title: true,
	endTime: true,
	hackathonConfig: true,
	organizerId: true,
	organizationId: true,
} satisfies Prisma.EventSelect;

type TeamEvent = Prisma.EventGetPayload<{ select: typeof teamEventSelect }>;

const TEAM_JOIN_TOKEN_BYTES = 32;
const TEAM_JOIN_TOKEN_ATTEMPTS = 5;

const app = new Hono()
	// Public submissions listing
	.get(
		"/events/:eventId/submissions",
		zValidator("query", submissionListQuerySchema),
		async (c) => {
			const eventIdParam = c.req.param("eventId");
			const {
				sort: sortRaw,
				order,
				includePrivateFields: includePrivateFieldsRequested,
			} = c.req.valid("query");
			// 既有排序口径：sortSubmissions 以小写匹配（votecount/createdat/name）
			const sort = sortRaw.toLowerCase();
			const session = await getSession(c);

			const event = await findEventByIdOrShortId(eventIdParam, {
				select: {
					id: true,
					type: true,
					organizerId: true,
					organizationId: true,
					requireProjectSubmission: true,
					submissionsEnabled: true,
					hackathonConfig: true,
				},
			});

			if (!event || !isEventSubmissionsEnabled(event)) {
				throw new HTTPException(404, { message: "Event not found" });
			}

			const eventId = event.id;

			// HH-ITER-R1-A5：管理面（显式 includePrivateFields ∧ 活动管理权限）
			// 放宽公开四重门中的两道——「提交人需有效报名」（代提交目标常未
			// 报名）与「社区展示授权」（管理面要能审核未授权作品）；
			// status ∧ isSubmission 门保留。公开/匿名路径四重门零变化。
			const isManageView =
				includePrivateFieldsRequested &&
				session !== null &&
				(await canAdministerEvent(event, session.user.id));

			const publicVoting = getPublicVotingConfigForEvent({
				eventType: event.type,
				hackathonConfig: event.hackathonConfig as any,
				defaultQuota: MAX_VOTES_PER_USER,
			});

			const submissions = await db.eventProjectSubmission.findMany({
				where: {
					eventId,
					status: {
						in: PUBLIC_SUBMISSION_STATUSES,
					},
					// 作品隔离（F1）：公开画廊只列活动作品。报名开启「需要作品关联」时，
					// 报名链会给报名人的个人作品（isSubmission=false）挂一条提交记录，
					// 个人作品绝不出现在活动的公开作品里（组织者管理面经上方
					// isManageView 放宽 communityUseAuth 与报名闸，A5）
					project: isManageView
						? { isSubmission: true }
						: { communityUseAuth: true, isSubmission: true },
					...(isManageView
						? {}
						: {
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
							}),
				},
				include: submissionInclude,
			});

			const sorted = sortSubmissions(submissions, sort, order);
			const map = new Map(
				sorted.map((submission) => [
					submission.projectId,
					submission.id,
				]),
			);

			let userVotes: string[] = [];
			let remainingVotes: number | null = null;
			let canAccessPrivateFields = false;

			if (session) {
				const votes = await db.projectVote.findMany({
					where: {
						eventId,
						userId: session.user.id,
					},
					select: {
						projectId: true,
					},
				});
				userVotes = votes
					.map((vote) => map.get(vote.projectId))
					.filter((value): value is string => Boolean(value));
				const policy = getPublicVotingPolicyForEvent({
					eventType: event.type,
					hackathonConfig: event.hackathonConfig as any,
					defaultQuota: MAX_VOTES_PER_USER,
				});
				remainingVotes = getRemainingVotes(policy, votes.length);

				if (includePrivateFieldsRequested && submissions.length > 0) {
					canAccessPrivateFields = await canAdministerEvent(
						submissions[0].event,
						session.user.id,
					);
				}
			}

			const payload = sorted.map((submission, index) =>
				serializeSubmission(submission, {
					rank:
						sort === "votecount"
							? order === "asc"
								? index + 1
								: index + 1
							: undefined,
					includePrivateFields: canAccessPrivateFields,
				}),
			);

			return c.json({
				success: true,
				data: {
					submissions: payload,
					total: payload.length,
					userVotes,
					remainingVotes,
					publicVoting,
				},
			});
		},
	)

	// Public submission detail
	.get("/submissions/:submissionId", async (c) => {
		const submissionId = c.req.param("submissionId");
		const submission = await fetchSubmissionByIdOrThrow(submissionId);
		const session = await getSession(c);
		const canManage = Boolean(
			session && (await canManageSubmission(submission, session.user.id)),
		);
		// 作品隔离（F1）：对外可见 = 活动作品 ∧ 已授权社区展示。报名链挂上的
		// 个人作品（isSubmission=false）不作为活动投稿提供给访客，404 口径与
		// 「未授权社区展示」一致（不泄露存在性）；作者/组织者等可管理者仍可打开
		const isPubliclyVisible =
			submission.project.isSubmission &&
			submission.project.communityUseAuth;
		if (!isPubliclyVisible && !canManage) {
			throw new HTTPException(404, { message: "Submission not found" });
		}
		return c.json({
			success: true,
			data: serializeSubmission(submission, {
				includePrivateFields: canManage,
			}),
		});
	})

	// Create submission (new workflow)
	.post(
		"/events/:eventId/submissions",
		zValidator("json", createSubmissionSchema),
		async (c) => {
			try {
				const session = await requireSession(c);
				const eventIdParam = c.req.param("eventId");
				const payload = c.req.valid("json");

				const event = await findEventByIdOrShortId(eventIdParam, {
					select: {
						id: true,
						type: true,
						organizerId: true,
						organizationId: true,
						requireProjectSubmission: true,
						submissionsEnabled: true,
						submissionFormConfig: true,
						projectSubmissionDeadline: true,
						endTime: true,
						hackathonConfig: true,
						submissionsOpen: true,
					},
				});

				if (!event) {
					throw new HTTPException(404, {
						message: "Event not found",
					});
				}

				const eventId = event.id;

				// HH-ITER-R1-A2：报名/提交时间解耦——create 分支删除
				// ensureParticipant（APPROVED-only）硬闸：任何登录用户只要过
				// 下方三闸（投稿开关/提交截止/endTime）即可提交；
				// 报名截止（registrationDeadline）在投稿链路 0 参与。
				// 更新分支（PATCH/换队长）的 ensureParticipant 口径不动。
				// HH-ITER-R1-A5：管理员代提交——payload.userId 指定他人时校验
				// 活动管理面旁路（与签到代签 checkin.ts 同构：userId≠self 必须
				// 有管理权限，否则 403）；旁路兜底平台超管（isAdmin）。不加
				// submittedBy 列，落库 userId 即代提交目标用户。
				const targetUserId = payload.userId || session.user.id;
				const isOnBehalf =
					Boolean(payload.userId) &&
					payload.userId !== session.user.id;
				if (isOnBehalf) {
					const canProxy =
						isAdmin(session.user) ||
						(await canManageEventRegistrations(
							eventId,
							session.user.id,
						));
					if (!canProxy) {
						throw new HTTPException(403, {
							message: "没有为该用户提交作品的权限",
						});
					}
					const targetUser = await db.user.findUnique({
						where: { id: payload.userId },
						select: { id: true },
					});
					if (!targetUser) {
						throw new HTTPException(404, {
							message: "代提交目标用户不存在",
						});
					}
					console.info(
						`[audit] on-behalf submission: actorId=${session.user.id} targetUserId=${payload.userId} eventId=${eventId}`,
					);
				}
				const leaderId = payload.teamLeaderId || targetUserId;

				if (!isEventSubmissionsEnabled(event)) {
					throw new HTTPException(400, {
						message:
							"Project submissions are disabled for this event",
					});
				}

				// Check if submissions are open
				if (!event.submissionsOpen) {
					throw new HTTPException(400, {
						message: "Project submissions are closed",
					});
				}

				// Optional: Also check deadline if set
				if (
					event.projectSubmissionDeadline &&
					new Date() > event.projectSubmissionDeadline
				) {
					throw new HTTPException(400, {
						message: "Project submission deadline has passed",
					});
				}

				// DEF-EVENTS-027（B2）：endTime 硬闸——活动已结束后不再接受投稿
				// （E2E 实证 endTime 已过投稿仍 201，同刻投票侧已被 VOTING_ENDED
				// 拦截；与 DEF-EVENTS-008 报名闸同口径 new Date(endTime) < now。
				// 投票侧 VOTING_ENDED 既有拦截不动）
				if (event.endTime && new Date(event.endTime) < new Date()) {
					throw new HTTPException(400, {
						message: "活动已结束，无法提交作品",
					});
				}

				const submissionFormConfig = normalizeSubmissionFormConfig(
					event.submissionFormConfig ?? null,
				);
				const baseFields = submissionFormConfig?.baseFields;
				const taglineConfig = baseFields?.tagline;
				const demoUrlConfig = baseFields?.demoUrl;
				const attachmentsConfig = baseFields?.attachments;

				const taglineEnabled = taglineConfig?.enabled ?? true;
				const taglineRequired =
					(taglineConfig?.required ?? false) && taglineEnabled;
				const taglineLabel = taglineConfig?.label ?? "一句话介绍";

				const demoUrlEnabled = demoUrlConfig?.enabled ?? true;
				const demoUrlRequired =
					(demoUrlConfig?.required ?? false) && demoUrlEnabled;
				const demoUrlLabel = demoUrlConfig?.label ?? "项目链接";

				const attachmentsEnabled =
					attachmentsConfig?.enabled ??
					submissionFormConfig?.settings?.attachmentsEnabled ??
					true;
				const attachmentsRequired =
					(attachmentsConfig?.required ?? false) &&
					attachmentsEnabled;

				const sanitizedMembers = sanitizeMemberIds(
					payload.teamMemberIds || [],
					leaderId,
				);
				await ensureUsersExist(sanitizedMembers);
				// TEAM-QR-01 评审修正：容量按总人数（1 队长 + 队员），与扫码入队同口径
				assertTeamMemberCapacity(
					sanitizedMembers.length,
					resolveTeamMaxSize(event.hackathonConfig),
				);

				const sanitizedTagline = taglineEnabled
					? sanitizeOptionalString(payload.tagline)
					: undefined;
				const sanitizedDemoUrl = demoUrlEnabled
					? payload.demoUrl
					: undefined;

				if (taglineRequired && !sanitizedTagline) {
					throw new HTTPException(400, {
						message: `${taglineLabel}（tagline）为必填`,
					});
				}

				if (demoUrlRequired && !sanitizedDemoUrl) {
					throw new HTTPException(400, {
						message: `${demoUrlLabel}（demoUrl）为必填`,
					});
				}

				// HH-ITER-R1-A6：创建时网页快照必填，独立于 demoUrlEnabled
				//（编辑/部分更新不加此闸）
				assertPageSnapshotRequired(payload.pageSnapshot);

				if (attachmentsRequired) {
					const attachmentCount = payload.attachments?.length ?? 0;
					if (attachmentCount === 0) {
						throw new HTTPException(400, {
							message: "请至少上传 1 个附件",
						});
					}
				}

				// DEF-CROSS-03（B2）：投稿附件图片过统一 moderate-image 审核链
				// （此前投稿域 0 审核调用，直传附件绕过全站图片审核直接公开）
				if (
					attachmentsEnabled &&
					payload.attachments &&
					payload.attachments.length > 0
				) {
					await ensureSubmissionAttachmentsSafe(payload.attachments, {
						userId: session.user.id,
						eventId,
					});
				}

				// add-event-submission-showcase §8/§11：网页快照随创建写入。
				// HH-ITER-R1-A6 起快照必填且独立于 demoUrlEnabled——活动禁用
				// 「项目链接」时快照照常接收保存（必填闸见上方
				// assertPageSnapshotRequired）。快照是公开图片，走同一图片审核链。
				const pageSnapshot = payload.pageSnapshot ?? null;
				if (pageSnapshot) {
					await ensureSubmissionPageSnapshotSafe(pageSnapshot, {
						userId: session.user.id,
						eventId,
					});
				}

				const submissionId = await db.$transaction(async (tx) => {
					const project = await tx.project.create({
						data: {
							userId: leaderId,
							title: payload.name,
							subtitle: sanitizedTagline ?? null,
							tagline: sanitizedTagline ?? null,
							description: payload.description,
							url: sanitizedDemoUrl ?? null,
							communityUseAuth: payload.communityUseAuthorization,
							customFields: payload.customFields,
							isSubmission: true,
							submittedAt: new Date(),
						},
					});

					if (
						attachmentsEnabled &&
						payload.attachments &&
						payload.attachments.length > 0
					) {
						await replaceAttachments(
							tx,
							project.id,
							payload.attachments,
						);
					}

					await syncProjectMembers(tx, {
						projectId: project.id,
						leaderId,
						memberIds: sanitizedMembers,
					});

					const submission = await tx.eventProjectSubmission.create({
						data: {
							eventId,
							projectId: project.id,
							// HH-ITER-R1-A5：代提交落目标用户（缺省 = 本人）
							userId: targetUserId,
							submissionType:
								event.type === "HACKATHON"
									? "HACKATHON_PROJECT"
									: "DEMO_PROJECT",
							title: payload.name,
							description: payload.description || "",
							demoUrl: sanitizedDemoUrl ?? null,
							projectSnapshot: buildProjectSnapshot(project),
							pageSnapshotUrl: pageSnapshot?.url ?? null,
							pageSnapshotCapturedAt: toPageSnapshotCapturedAt(
								pageSnapshot?.capturedAt,
							),
							pageSnapshotWidth: pageSnapshot?.width ?? null,
							pageSnapshotHeight: pageSnapshot?.height ?? null,
							pageSnapshotSource: pageSnapshot?.source ?? null,
							status: "SUBMITTED",
						},
					});

					return submission.id;
				});

				const submission =
					await fetchSubmissionByIdOrThrow(submissionId);

				return c.json(
					{
						success: true,
						data: serializeSubmission(submission),
					},
					201,
				);
			} catch (error) {
				console.error(
					"Error creating event submission:",
					error instanceof Error ? error.message : error,
				);
				if (error instanceof HTTPException) {
					throw error;
				}
				throw new HTTPException(400, {
					message:
						error instanceof Error
							? error.message
							: "Failed to create submission",
				});
			}
		},
	)

	// Update submission (new workflow)
	.patch(
		"/submissions/:submissionId",
		zValidator("json", updateSubmissionSchema),
		async (c) => {
			const session = await requireSession(c);
			const submissionId = c.req.param("submissionId");
			const payload = c.req.valid("json");

			const submission = await fetchSubmissionByIdOrThrow(submissionId);
			const canManage = await canManageSubmission(
				submission,
				session.user.id,
			);

			if (!canManage) {
				throw new HTTPException(403, {
					message:
						"You don't have permission to update this submission",
				});
			}

			const nextLeaderId =
				payload.teamLeaderId || submission.project.userId;
			if (
				payload.teamLeaderId &&
				payload.teamLeaderId !== submission.project.userId
			) {
				await ensureParticipant(submission.eventId, nextLeaderId);
			}

			const memberIds =
				payload.teamMemberIds !== undefined
					? sanitizeMemberIds(payload.teamMemberIds, nextLeaderId)
					: getExistingMemberIds(submission);
			await ensureUsersExist(memberIds);

			// TEAM-QR-01 评审修正：容量按总人数（1 队长 + 队员），与扫码入队同一个
			// resolveTeamMaxSize。只在本次请求显式设置名单时校验——没带 teamMemberIds
			// 的保存（只改标题等）沿用现有名单，不逼存量超员队伍先裁人才能改作品。
			const maxTeamSize = resolveTeamMaxSize(
				submission.event.hackathonConfig,
			);
			const memberCap = getTeamMemberCap(maxTeamSize);
			if (payload.teamMemberIds !== undefined) {
				assertTeamMemberCapacity(memberIds.length, maxTeamSize);
			}

			const submissionFormConfig = normalizeSubmissionFormConfig(
				submission.event.submissionFormConfig ?? null,
			);
			const baseFields = submissionFormConfig?.baseFields;
			const taglineConfig = baseFields?.tagline;
			const demoUrlConfig = baseFields?.demoUrl;
			const attachmentsConfig = baseFields?.attachments;

			const taglineEnabled = taglineConfig?.enabled ?? true;
			const taglineRequired =
				(taglineConfig?.required ?? false) && taglineEnabled;
			const taglineLabel = taglineConfig?.label ?? "一句话介绍";

			const demoUrlEnabled = demoUrlConfig?.enabled ?? true;
			const demoUrlRequired =
				(demoUrlConfig?.required ?? false) && demoUrlEnabled;
			const demoUrlLabel = demoUrlConfig?.label ?? "项目链接";

			const attachmentsEnabled =
				attachmentsConfig?.enabled ??
				submissionFormConfig?.settings?.attachmentsEnabled ??
				true;
			const attachmentsRequired =
				(attachmentsConfig?.required ?? false) && attachmentsEnabled;

			const nextTagline = Object.prototype.hasOwnProperty.call(
				payload,
				"tagline",
			)
				? taglineEnabled
					? sanitizeOptionalString(payload.tagline)
					: sanitizeOptionalString(submission.project.tagline)
				: sanitizeOptionalString(submission.project.tagline);

			const nextDemoUrl =
				payload.demoUrl !== undefined
					? demoUrlEnabled
						? payload.demoUrl
						: sanitizeOptionalString(submission.project.url)
					: sanitizeOptionalString(submission.project.url);

			const nextAttachmentCount =
				payload.attachments !== undefined
					? attachmentsEnabled
						? payload.attachments.length
						: submission.project.attachments.length
					: submission.project.attachments.length;

			if (taglineRequired && !nextTagline) {
				throw new HTTPException(400, {
					message: `${taglineLabel}（tagline）为必填`,
				});
			}

			if (demoUrlRequired && !nextDemoUrl) {
				throw new HTTPException(400, {
					message: `${demoUrlLabel}（demoUrl）为必填`,
				});
			}

			if (attachmentsRequired && nextAttachmentCount === 0) {
				throw new HTTPException(400, {
					message: "请至少上传 1 个附件",
				});
			}

			// DEF-CROSS-03（B2）：编辑投稿同样过统一 moderate-image 审核链
			// （与落库 replaceAttachments 的生效条件一致）
			if (
				attachmentsEnabled &&
				payload.attachments !== undefined &&
				payload.attachments.length > 0
			) {
				await ensureSubmissionAttachmentsSafe(payload.attachments, {
					userId: session.user.id,
					eventId: submission.eventId,
				});
			}

			// add-event-submission-showcase §8/§11：仅当显式携带 pageSnapshot 时
			// 处理（对象 → 写入 5 列；null → 清空），不传表示不改。活动关闭
			// 「项目链接」时与创建同口径：非空快照视为未传（不改），null 仍照常
			// 移除（显式移除是清数据，不是写入被禁字段）。快照 url 新增或替换时
			// 过同一图片审核链；url 没变（只改 capturedAt 等元数据）不重复送审。
			const payloadHasPageSnapshot = payload.pageSnapshot !== undefined;
			const pageSnapshot =
				payload.pageSnapshot !== undefined &&
				payload.pageSnapshot !== null &&
				!demoUrlEnabled
					? undefined
					: (payload.pageSnapshot ?? null);
			const previousPageSnapshotUrl = submission.pageSnapshotUrl;
			if (
				pageSnapshot !== undefined &&
				pageSnapshot &&
				pageSnapshot.url !== previousPageSnapshotUrl
			) {
				await ensureSubmissionPageSnapshotSafe(pageSnapshot, {
					userId: session.user.id,
					eventId: submission.eventId,
				});
			}

			// 载荷只有 pageSnapshot 一个键 = 组织者在管理页重截/移除快照。
			// 这是展示层操作，不改状态、不清评审字段——否则已通过/已获奖作品
			// 被打回 SUBMITTED，从榜单与「仅展示已通过」里消失；带其它字段的
			// 编辑保存仍按状态机回退待审（DEF-EVENTS-002 不变）。
			const isSnapshotOnlyPatch =
				Object.keys(payload).length === 1 &&
				Object.prototype.hasOwnProperty.call(payload, "pageSnapshot");

			await db.$transaction(async (tx) => {
				const projectData: Record<string, unknown> = {};
				if (payload.name) {
					projectData.title = payload.name;
				}
				if (Object.prototype.hasOwnProperty.call(payload, "tagline")) {
					if (taglineEnabled) {
						const sanitizedTagline = sanitizeOptionalString(
							payload.tagline,
						);
						projectData.tagline = sanitizedTagline ?? null;
						projectData.subtitle = sanitizedTagline ?? null;
					}
				}
				if (payload.description !== undefined) {
					projectData.description = payload.description;
				}
				if (payload.demoUrl !== undefined) {
					if (demoUrlEnabled) {
						projectData.url = payload.demoUrl;
					}
				}
				if (payload.communityUseAuthorization !== undefined) {
					projectData.communityUseAuth =
						payload.communityUseAuthorization;
				}
				if (payload.customFields !== undefined) {
					projectData.customFields = payload.customFields;
				}
				if (payload.teamLeaderId) {
					projectData.user = { connect: { id: nextLeaderId } };
				}

				if (Object.keys(projectData).length > 0) {
					await tx.project.update({
						where: { id: submission.projectId },
						data: projectData as any,
					});
				}

				if (payload.attachments !== undefined) {
					if (attachmentsEnabled) {
						await replaceAttachments(
							tx,
							submission.projectId,
							payload.attachments,
						);
					}
				}

				await syncProjectMembers(tx, {
					projectId: submission.projectId,
					leaderId: nextLeaderId,
					memberIds,
					// TEAM-QR-01：编辑表单带上加载时的成员快照 → 其后经二维码入队的
					// 队员不被这次（可能过期的）保存清掉；未带则维持整体覆盖
					knownMemberIds:
						payload.teamMemberIds !== undefined
							? payload.knownTeamMemberIds
							: undefined,
					previousLeaderId: submission.project.userId,
					memberCap,
				});

				// DEF-EVENTS-002（B1）：编辑后按状态机回退「待审核 SUBMITTED」
				// （03 图 §1.3：SUBMITTED/APPROVED/REJECTED --编辑--> SUBMITTED，
				// re-review 语义）。回退同时清空上一轮审核痕迹（reviewNote/
				// judgeScore/reviewedAt/reviewedBy）——内容已变，旧结论不再适用，
				// 重审从干净态开始。审核链入口（PUT review）已由 DEF-EVENTS-001
				// 接通管理台操作，回退后不再是死锁。
				await tx.eventProjectSubmission.update({
					where: { id: submissionId },
					data: {
						title: payload.name || submission.project.title,
						description:
							payload.description ??
							submission.project.description ??
							"",
						demoUrl: demoUrlEnabled
							? (payload.demoUrl ?? submission.project.url)
							: submission.project.url,
						// 快照：对象 → 写入 5 列；null → 清空；不传 → 不动
						// （demoUrl 关闭时非空快照已在上面归一为不动）
						...(payloadHasPageSnapshot && pageSnapshot !== undefined
							? {
									pageSnapshotUrl: pageSnapshot?.url ?? null,
									pageSnapshotCapturedAt:
										toPageSnapshotCapturedAt(
											pageSnapshot?.capturedAt,
										),
									pageSnapshotWidth:
										pageSnapshot?.width ?? null,
									pageSnapshotHeight:
										pageSnapshot?.height ?? null,
									pageSnapshotSource:
										pageSnapshot?.source ?? null,
								}
							: {}),
						...(isSnapshotOnlyPatch
							? {}
							: {
									status: "SUBMITTED" as const,
									reviewNote: null,
									judgeScore: null,
									reviewedAt: null,
									reviewedBy: null,
								}),
					},
				});
			});

			// 快照替换/移除不再物理删除旧对象：pageSnapshot.url 是客户端可传
			// 字段，可能指向本站任意对象（他人封面/附件地址），按它删除会成为
			// 越权删除原语。残留对象交给 scripts/storage-orphan-audit.ts 盘点兜底。

			const updated = await fetchSubmissionByIdOrThrow(submissionId);
			return c.json({
				success: true,
				data: serializeSubmission(updated),
			});
		},
	)

	// Legacy review endpoint (organizers/admins)
	.put(
		"/submissions/:submissionId/review",
		zValidator(
			"json",
			z.object({
				// DEF-EVENTS-005（B2）：放开 AWARDED——评奖语义（组织者/活动管理员
				// 在审核或复审时可将作品评奖为 AWARDED，RankSection/颁奖墙/
				// awards-ceremony 消费它）。此前 UI 可选 AWARDED 而端点 zod 仅收
				// 两态，选「已获奖」保存必 400。
				status: z.enum(["APPROVED", "REJECTED", "AWARDED"]),
				reviewNote: z.string().optional(),
				judgeScore: z.number().min(0).max(100).optional(),
			}),
		),
		async (c) => {
			const session = await requireSession(c);
			const submissionId = c.req.param("submissionId");
			const payload = c.req.valid("json");
			const submission = await fetchSubmissionByIdOrThrow(submissionId);

			const hasPermission = await canAdministerEvent(
				submission.event,
				session.user.id,
			);

			if (!hasPermission) {
				throw new HTTPException(403, {
					message:
						"You don't have permission to review this submission",
				});
			}

			const reviewed = await db.eventProjectSubmission.update({
				where: { id: submissionId },
				data: {
					status: payload.status,
					reviewNote: payload.reviewNote,
					judgeScore: payload.judgeScore,
					reviewedAt: new Date(),
					reviewedBy: session.user.id,
				},
				include: submissionInclude,
			});

			return c.json({
				success: true,
				data: serializeSubmission(reviewed),
				message: `Submission ${payload.status.toLowerCase()} successfully`,
			});
		},
	)

	// Admin vote adjustment (organizers/admins)
	.patch(
		"/submissions/:submissionId/vote-adjustment",
		zValidator(
			"json",
			z.object({
				voteCount: z.number().int().min(0).max(1_000_000),
			}),
		),
		async (c) => {
			const session = await requireSession(c);
			const submissionId = c.req.param("submissionId");
			const { voteCount } = c.req.valid("json");
			const submission = await fetchSubmissionByIdOrThrow(submissionId);

			const canAdjust = await canAdministerEvent(
				submission.event,
				session.user.id,
			);

			if (!canAdjust) {
				throw new HTTPException(403, {
					message:
						"You don't have permission to adjust votes for this submission",
				});
			}

			const baseVotes = await db.projectVote.count({
				where: {
					projectId: submission.projectId,
					eventId: submission.eventId,
				},
			});

			const manualVoteAdjustment = Math.max(0, voteCount) - baseVotes;

			const existingCustomFields =
				submission.project.customFields &&
				typeof submission.project.customFields === "object" &&
				!Array.isArray(submission.project.customFields)
					? (submission.project.customFields as Record<
							string,
							unknown
						>)
					: {};

			const nextCustomFields: Record<string, unknown> = {
				...(manualVoteAdjustment === 0
					? Object.fromEntries(
							Object.entries(existingCustomFields).filter(
								([key]) => key !== "manualVoteAdjustment",
							),
						)
					: {
							...existingCustomFields,
							manualVoteAdjustment,
						}),
			};

			await db.project.update({
				where: { id: submission.projectId },
				data: {
					customFields: nextCustomFields as Prisma.InputJsonValue,
				},
			});

			const updated = await fetchSubmissionByIdOrThrow(submissionId);
			return c.json({
				success: true,
				data: serializeSubmission(updated),
				message: "Vote count adjusted successfully",
			});
		},
	)

	// Delete submission
	.delete("/submissions/:submissionId", async (c) => {
		const session = await requireSession(c);
		const submissionId = c.req.param("submissionId");
		const submission = await fetchSubmissionByIdOrThrow(submissionId);
		const canManage = await canManageSubmission(
			submission,
			session.user.id,
		);

		if (!canManage) {
			throw new HTTPException(403, {
				message: "You don't have permission to delete this submission",
			});
		}

		// DEF-SHELL-002（B3）：事务提交前先取走对象存储引用清单（事务会级联
		// 删掉 attachments），提交成功后置清对象，堵住「删行不删对象」的 S3 孤儿。
		// 引用清单只取「请求前已挂在该提交记录上」的值，且只物理删除不再被其它
		// 项目 / 提交引用的对象：附件地址是客户端可写字段，同活动的队长可以把
		// 自己作品的附件改成别人的附件地址再删作品，不查引用就成了越权删除。
		// 查询失败时返回 null → 不做物理清理
		const storageRefs =
			(await findDeletableSubmissionObjectRefs(
				{
					id: submissionId,
					projectId: submission.projectId,
					refs: [
						...submission.project.attachments.map(
							(attachment) => attachment.fileUrl,
						),
						...submission.project.screenshots,
					],
					// 经短链进入提交页时，上传落在 events/<短链 id>/ 下
					eventIds: [submission.eventId, submission.event.shortId],
				},
				config.storage.bucketNames.public,
			)) ?? [];

		await db.$transaction(async (tx) => {
			await tx.eventProjectSubmission.delete({
				where: { id: submissionId },
			});
			await tx.project.delete({ where: { id: submission.projectId } });
		});

		// 后置清理 best-effort：业务删除已提交，存储抖动只记日志不回滚，
		// 残留对象由 scripts/storage-orphan-audit.ts 盘点兜底
		if (storageRefs.length > 0) {
			const cleanup = await deleteStoredObjectsBestEffort(
				storageRefs,
				{ bucket: config.storage.bucketNames.public },
				{ warn: (message, details) => console.warn(message, details) },
			);
			if (cleanup.failed > 0) {
				console.warn("Submission storage cleanup left orphans", {
					submissionId,
					...cleanup,
				});
			}
		}

		return c.json({
			success: true,
			message: "Submission deleted successfully",
		});
	})

	// Voting endpoints
	.post("/submissions/:submissionId/vote", async (c) => {
		const session = await requireSession(c);
		const submissionId = c.req.param("submissionId");
		const submission = await fetchSubmissionByIdOrThrow(submissionId);
		// DEF-EVENTS-013（B3）：未授权作品不再伪装 404「Submission not found」，
		// 改 403 + 明确文案（作品存在但未授权参与展示/投票；详情侧对无权者
		// 保持 404 不变，不泄露非公开作品存在性）
		if (!submission.project.communityUseAuth) {
			throw new HTTPException(403, {
				message: "该作品未授权参与展示与投票",
			});
		}

		const voteResult = await castVote(submission, session.user.id);
		if (voteResult.error) {
			return c.json(voteResult, {
				status: voteResult.status as ContentfulStatusCode,
			});
		}

		return c.json({
			success: true,
			voteCount: voteResult.voteCount,
			remainingVotes: voteResult.remainingVotes,
		});
	})

	.delete("/submissions/:submissionId/vote", async (c) => {
		const session = await requireSession(c);
		const submissionId = c.req.param("submissionId");
		const submission = await fetchSubmissionByIdOrThrow(submissionId);
		// DEF-EVENTS-013（B3）：同投票侧口径，404 → 403 + 明确文案
		if (!submission.project.communityUseAuth) {
			throw new HTTPException(403, {
				message: "该作品未授权参与展示与投票",
			});
		}

		const revokeResult = await revokeVote(submission, session.user.id);
		if (revokeResult.error) {
			return c.json(revokeResult, {
				status: revokeResult.status as ContentfulStatusCode,
			});
		}

		return c.json({
			success: true,
			voteCount: revokeResult.voteCount,
			remainingVotes: revokeResult.remainingVotes,
		});
	})

	// Voting stats
	.get("/events/:eventId/votes/stats", async (c) => {
		const eventIdParam = c.req.param("eventId");
		const resolvedEvent = await findEventByIdOrShortId(eventIdParam, {
			select: { id: true },
		});
		if (!resolvedEvent) {
			throw new HTTPException(404, { message: "Event not found" });
		}
		const eventId = resolvedEvent.id;

		const [totalVotes, totalParticipants, voterIds, submissions] =
			await Promise.all([
				db.projectVote.count({ where: { eventId } }),
				db.eventRegistration.count({
					where: {
						eventId,
						status: { in: ACTIVE_REGISTRATION_STATUSES },
					},
				}),
				db.projectVote.findMany({
					where: { eventId },
					select: { userId: true },
					distinct: ["userId"],
				}),
				db.eventProjectSubmission.findMany({
					where: {
						eventId,
						status: { in: PUBLIC_SUBMISSION_STATUSES },
						// 作品隔离（F1）：与公开画廊同口径，报名链关联的个人作品不进榜单
						project: {
							communityUseAuth: true,
							isSubmission: true,
						},
					},
					include: submissionInclude,
				}),
			]);

		const sorted = sortSubmissions(submissions, "voteCount", "desc");
		const topSubmissions = sorted.slice(0, 10).map((submission, index) => ({
			id: submission.id,
			projectId: submission.projectId,
			name: submission.project.title,
			voteCount: getVoteStats(submission).voteCount,
			rank: index + 1,
		}));

		return c.json({
			success: true,
			data: {
				totalVotes,
				totalParticipants,
				votedParticipants: voterIds.length,
				topSubmissions,
			},
		});
	})

	// ===== TEAM-QR-01：队伍二维码邀请 + 扫码入队 =====
	// 队伍 = 活动作品投稿（队长 = project.userId，队员 = project_member 行）。此前
	// 队员只能由提交者在长表单里搜索添加（无邀请 / 通知 / 自助入队），近期一场
	// 活动 7 支队伍有 5 支队员数为 0。令牌存 event_project_submission.teamJoinToken
	//（NULL = 未创建 / 已关闭），随机串、不由任何 id 推导（提交 id 公开出现在 URL）。

	// 管理端点：查看当前邀请（仅提交者 / 队长 / 活动管理员）
	.get(
		"/events/:eventId/submissions/:submissionId/team-invite",
		async (c) => {
			const session = await requireSession(c);
			const { event, submission } = await loadManagedTeam(
				c.req.param("eventId"),
				c.req.param("submissionId"),
			);
			await assertCanManageTeam(submission, event, session.user.id);

			return c.json({
				success: true,
				data: serializeTeamInvite(event, submission),
			});
		},
	)

	// 管理端点：创建或轮换令牌（旧二维码立即失效）
	.post(
		"/events/:eventId/submissions/:submissionId/team-invite",
		async (c) => {
			const session = await requireSession(c);
			const { event, submission } = await loadManagedTeam(
				c.req.param("eventId"),
				c.req.param("submissionId"),
			);
			await assertCanManageTeam(submission, event, session.user.id);

			const token = await issueTeamJoinToken(submission.id);
			return c.json({
				success: true,
				data: serializeTeamInvite(event, {
					...submission,
					teamJoinToken: token,
				}),
			});
		},
	)

	// 管理端点：关闭邀请（令牌置空，已发出的二维码全部失效）
	.delete(
		"/events/:eventId/submissions/:submissionId/team-invite",
		async (c) => {
			const session = await requireSession(c);
			const { event, submission } = await loadManagedTeam(
				c.req.param("eventId"),
				c.req.param("submissionId"),
			);
			await assertCanManageTeam(submission, event, session.user.id);

			await db.eventProjectSubmission.update({
				where: { id: submission.id },
				data: { teamJoinToken: null },
			});
			return c.json({
				success: true,
				data: serializeTeamInvite(event, {
					...submission,
					teamJoinToken: null,
				}),
			});
		},
	)

	// 公开预览：入队页数据（不含任何成员 PII）；joined / canJoin / reason 取决于会话
	.get("/events/:eventId/submissions/:submissionId/join", async (c) => {
		const token = c.req.query("token");
		// 缺令牌与无效令牌同响应，不泄露作品是否存在 / 邀请是否曾开启
		if (!token) {
			throw new HTTPException(404, { message: "Submission not found" });
		}
		const { event, submission } = await loadInvitedTeam(
			c.req.param("eventId"),
			c.req.param("submissionId"),
			token,
		);
		const session = await getSession(c);
		const memberCount = countTeamMembers(submission.project);
		const maxTeamSize = resolveTeamMaxSize(event.hackathonConfig);
		const eventEnded = isEventEnded(event.endTime);

		let isMemberOfThisTeam = false;
		let isMemberOfOtherTeam = false;
		let hasActiveRegistration = false;
		if (session) {
			const otherTeam = await db.eventProjectSubmission.findFirst({
				where: otherTeamWhere(event.id, submission.id, session.user.id),
				select: { id: true },
			});
			const registration = await db.eventRegistration.findUnique({
				where: {
					eventId_userId: {
						eventId: event.id,
						userId: session.user.id,
					},
				},
				select: { status: true },
			});
			isMemberOfOtherTeam = Boolean(otherTeam);
			isMemberOfThisTeam =
				submission.project.userId === session.user.id ||
				submission.project.members.some(
					(member) => member.userId === session.user.id,
				);
			hasActiveRegistration = isActiveRegistrationStatus(
				registration?.status,
			);
		}

		const eligibility = evaluateTeamJoinEligibility({
			loggedIn: Boolean(session),
			eventEnded,
			hasActiveRegistration,
			isMemberOfThisTeam,
			isMemberOfOtherTeam,
			headcount: 1 + memberCount,
			maxTeamSize,
		});

		return c.json({
			success: true,
			data: {
				teamName: submission.project.title,
				leaderName: submission.project.user?.name ?? null,
				memberCount,
				maxTeamSize,
				eventTitle: event.title,
				eventEnded,
				joined: eligibility.joined,
				canJoin: eligibility.canJoin,
				reason: eligibility.reason,
			},
		});
	})

	// 入队：需登录；判定与预览同源，事务内加锁重检后落库
	.post(
		"/events/:eventId/submissions/:submissionId/join",
		zValidator("json", teamJoinSchema),
		async (c) => {
			const session = await requireSession(c);
			const userId = session.user.id;
			const { token } = c.req.valid("json");
			const { event, submission } = await loadInvitedTeam(
				c.req.param("eventId"),
				c.req.param("submissionId"),
				token,
			);
			const leaderId = submission.project.userId;
			const maxTeamSize = resolveTeamMaxSize(event.hackathonConfig);
			const eventEnded = isEventEnded(event.endTime);

			const outcome = await db.$transaction(async (tx) => {
				await lockProjectForTeamChange(tx, submission.projectId);
				// 锁内重读：容量 / 他队 / 报名态都以提交时刻的库内状态为准
				const memberRows = await tx.projectMember.findMany({
					where: { projectId: submission.projectId },
					select: { userId: true },
				});
				const otherTeam = await tx.eventProjectSubmission.findFirst({
					where: otherTeamWhere(event.id, submission.id, userId),
					select: { id: true },
				});
				const registration = await tx.eventRegistration.findUnique({
					where: {
						eventId_userId: { eventId: event.id, userId },
					},
					select: { status: true },
				});
				const memberIds = memberRows
					.map((row) => row.userId)
					.filter((memberId) => memberId !== leaderId);

				const eligibility = evaluateTeamJoinEligibility({
					loggedIn: true,
					eventEnded,
					hasActiveRegistration: isActiveRegistrationStatus(
						registration?.status,
					),
					isMemberOfThisTeam:
						leaderId === userId ||
						memberRows.some((row) => row.userId === userId),
					isMemberOfOtherTeam: Boolean(otherTeam),
					headcount: 1 + memberIds.length,
					maxTeamSize,
				});
				if (!eligibility.canJoin) {
					throw teamJoinBlockedError(eligibility.reason);
				}
				if (eligibility.joined) {
					return {
						joined: true,
						already: true,
						memberCount: memberIds.length,
					};
				}

				await tx.projectMember.createMany({
					data: [
						{
							projectId: submission.projectId,
							userId,
							role: "MEMBER",
						},
					],
					skipDuplicates: true,
				});
				return {
					joined: true,
					already: false,
					memberCount: memberIds.length + 1,
				};
			});

			if (!outcome.already) {
				await notifyCaptainOfTeamJoin({
					captainId: leaderId,
					joinerId: userId,
					joinerName: session.user.name,
					teamName: submission.project.title,
					actionUrl: `/events/${event.shortId ?? event.id}/submissions/${submission.id}`,
				});
			}

			return c.json({ success: true, data: outcome });
		},
	);

// DEF-EVENTS-015（B3）：此处原有的 GET /events/:eventId/participants/search
// 第二实现已删除——它与 routes/events/participants.ts 的同名端点构成双实现
// 同 URL 挂载竞态（U-3）。运行时验证结论：app.ts 先挂 eventsRouter（:91，
// 其 participants.ts 实现带 zod 枚举校验 + 会话校验 + APPROVED-only 名录），
// 后挂 eventProjectsRouter（:99），Hono 按注册序命中首个 → 实际服务方一直是
// participants.ts 实现，本文件副本为被遮蔽死代码（且 scope 手工解析、
// event 名录宽至 APPROVED∨PENDING、不排除本人），按票体「保留带能力校验者」
// 删除。前端消费面（features/event-submissions searchParticipants）不变。

export default app;

function sanitizeOptionalString(value?: string | null) {
	if (!value) return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

async function getSession(c: any) {
	try {
		return await auth.api.getSession({
			headers: c.req.raw.headers,
		});
	} catch (error) {
		return null;
	}
}

async function requireSession(c: any) {
	const session = await getSession(c);
	if (!session) {
		throw new HTTPException(401, { message: "Authentication required" });
	}
	return session;
}

async function hasActiveRegistration(eventId: string, userId: string) {
	const registration = await db.eventRegistration.findUnique({
		where: {
			eventId_userId: {
				eventId,
				userId,
			},
		},
	});

	return Boolean(
		registration &&
			ACTIVE_REGISTRATION_STATUSES.includes(registration.status as any),
	);
}

// DEF-EVENTS-007（B2）：投稿门报名态收紧为 APPROVED-only（与前端 B1 CROSS-02
// 判定口径对齐：PENDING 不放开）。此前复用 ACTIVE_REGISTRATION_STATUSES
// （APPROVED∨PENDING），PENDING 报名者直打投稿端点即可 201 提交作品。
// 仅约束投稿链；投票链资格（hasActiveRegistration）口径不动。
async function ensureParticipant(eventId: string, userId: string) {
	const registration = await db.eventRegistration.findUnique({
		where: {
			eventId_userId: {
				eventId,
				userId,
			},
		},
	});
	if (!registration || registration.status !== "APPROVED") {
		throw new HTTPException(403, {
			message: "报名审核通过后才能提交作品",
		});
	}
	return registration;
}

function sanitizeMemberIds(ids: string[], leaderId: string) {
	return Array.from(new Set(ids.filter((id) => id !== leaderId)));
}

async function ensureUsersExist(userIds: string[]) {
	if (userIds.length === 0) return;
	const count = await db.user.count({
		where: {
			id: { in: userIds },
		},
	});
	if (count !== userIds.length) {
		throw new HTTPException(400, {
			message: "One or more team members do not exist",
		});
	}
}

async function syncProjectMembers(
	tx: TransactionClient,
	params: {
		projectId: string;
		leaderId: string;
		memberIds: string[];
		/**
		 * 表单加载时已知的成员 id。提供时保留其后新增的「未知成员」（TEAM-QR-01
		 * 二维码入队），不被过期表单状态清掉；不提供 = 整体覆盖（既有语义）。
		 */
		knownMemberIds?: string[];
		/** 保存前的队长：更换队长时旧队长属于已知成员，不会被当成未知成员保留 */
		previousLeaderId?: string;
		/** 队员名额（活动容量 − 队长）；提供时合并结果不得超出 */
		memberCap?: number;
	},
) {
	let memberIds = params.memberIds;
	if (params.knownMemberIds) {
		const knownMemberIds = params.knownMemberIds;
		memberIds = await mergeUnknownProjectMembers(tx, {
			...params,
			knownMemberIds,
		});
	}
	await tx.projectMember.deleteMany({
		where: { projectId: params.projectId },
	});
	const data = [
		{
			projectId: params.projectId,
			userId: params.leaderId,
			role: "LEADER",
		},
		...memberIds.map((userId) => ({
			projectId: params.projectId,
			userId,
			role: "MEMBER",
		})),
	];
	if (data.length > 0) {
		await tx.projectMember.createMany({ data, skipDuplicates: true });
	}
}

/**
 * TEAM-QR-01：把「当前在库、但表单加载时还不在」的队员并回保存名单。
 *
 * 根因：syncProjectMembers 是 deleteMany + createMany 的整体覆盖。表单 T0 加载
 * 成员列表，T1 队友扫码入队，T2 队长带着 T0 的旧列表保存 → 刚入队的队员被静默
 * 删除。这里在事务内锁行后重读当前成员，凡不在快照（knownMemberIds ∪ 旧队长）
 * 里的即视为表单未知 → 保留。队长显式移除的成员仍在快照里，照常删除。
 */
async function mergeUnknownProjectMembers(
	tx: TransactionClient,
	params: {
		projectId: string;
		leaderId: string;
		memberIds: string[];
		knownMemberIds: string[];
		previousLeaderId?: string;
		memberCap?: number;
	},
): Promise<string[]> {
	await lockProjectForTeamChange(tx, params.projectId);
	const currentRows = await tx.projectMember.findMany({
		where: { projectId: params.projectId },
		select: { userId: true },
	});

	const known = new Set(params.knownMemberIds);
	if (params.previousLeaderId) {
		known.add(params.previousLeaderId);
	}
	const merged = new Set(params.memberIds);
	for (const row of currentRows) {
		// 新队长不算队员（他有自己的 LEADER 行）
		if (!known.has(row.userId) && row.userId !== params.leaderId) {
			merged.add(row.userId);
		}
	}

	// 合并后可能超过活动容量（表单加满的同时有人扫码入队）→ 拒绝，与扫码入队同口径
	if (params.memberCap !== undefined && merged.size > params.memberCap) {
		throw teamCapacityExceededError(params.memberCap + 1);
	}
	return Array.from(merged);
}

/**
 * 队伍容量按总人数计（TEAM-QR-01 评审修正）：队员数不得超过「容量 − 队长」。
 * 创建、编辑保存、带快照的合并三处共用；扫码入队的满员判定在
 * utils/team-join-policy.ts，同一个 resolveTeamMaxSize。
 */
function teamCapacityExceededError(maxTeamSize: number) {
	return new HTTPException(400, {
		message: `队伍人数已达上限（含队长共 ${maxTeamSize} 人），请移除多余队员后再保存`,
	});
}

function assertTeamMemberCapacity(memberCount: number, maxTeamSize: number) {
	if (memberCount > getTeamMemberCap(maxTeamSize)) {
		throw teamCapacityExceededError(maxTeamSize);
	}
}

/**
 * TEAM-QR-01：锁 project 行，使「扫码入队」与「编辑保存同步成员」两个事务串行。
 * 不锁的话事务内的容量 / 成员重检会与对方的写入交错——最后一个名额被两人同时
 * 占用，或刚入队的成员被 deleteMany 清掉。Postgres 行级 FOR UPDATE 在
 * READ COMMITTED 下等对方事务提交后才返回；只锁单行，不与其它事务形成锁序。
 */
async function lockProjectForTeamChange(
	tx: TransactionClient,
	projectId: string,
) {
	await tx.$queryRaw`SELECT "id" FROM "project" WHERE "id" = ${projectId} FOR UPDATE`;
}

// DEF-CROSS-03（B2）：投稿附件图片审核——接统一 moderate-image 审核链
// （ensureImageSafe 同口径：违规 → 400 拦截；审核服务/网络异常 → 放行并
// 记录，与 events.ts 活动图片面等已挂审核面一致）。仅图片附件送审；
// 上传入口本身在 uploads 路由（对象 key 由服务端分配，COM-3）。
async function ensureSubmissionAttachmentsSafe(
	attachments: AttachmentInput[],
	context: { userId: string; eventId: string },
) {
	for (const attachment of attachments) {
		if (attachment.fileType !== "image") continue;
		const moderation = await ensureImageSafe(
			attachment.fileUrl,
			"content",
			{ skipIfEmpty: true },
		);
		if (!moderation.isApproved) {
			console.warn("Submission attachment image moderation failed", {
				userId: context.userId,
				eventId: context.eventId,
				fileName: attachment.fileName,
				fileUrl: attachment.fileUrl,
				result: moderation.result,
			});
			throw new HTTPException(400, {
				message:
					moderation.reason ?? "附件图片未通过审核，请更换后重试",
			});
		}
	}
}

// add-event-submission-showcase §11：作品页面快照是公开图片，新增/替换时过
// 统一 moderate-image 审核链（与投稿附件 ensureSubmissionAttachmentsSafe 同
// 口径：违规 → 400 拦截；审核服务/网络异常 → 放行并记录）。
async function ensureSubmissionPageSnapshotSafe(
	snapshot: PageSnapshotInput,
	context: { userId: string; eventId: string },
) {
	const moderation = await ensureImageSafe(snapshot.url, "content", {
		skipIfEmpty: true,
	});
	if (!moderation.isApproved) {
		console.warn("Submission page snapshot moderation failed", {
			userId: context.userId,
			eventId: context.eventId,
			pageSnapshotUrl: snapshot.url,
			result: moderation.result,
		});
		throw new HTTPException(400, {
			message: moderation.reason ?? "页面快照未通过审核，请更换后重试",
		});
	}
}

/** ISO 字符串 → DateTime；空值/非法值 → null（schema 已限定 ISO，兜底防御） */
function toPageSnapshotCapturedAt(value: string | null | undefined) {
	if (!value) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

async function replaceAttachments(
	tx: TransactionClient,
	projectId: string,
	attachments: AttachmentInput[] = [],
) {
	await tx.projectAttachment.deleteMany({ where: { projectId } });
	if (!attachments.length) return;
	await tx.projectAttachment.createMany({
		data: attachments.map((attachment, index) => ({
			projectId,
			fileName: attachment.fileName,
			fileUrl: attachment.fileUrl,
			fileType: attachment.fileType,
			mimeType: attachment.mimeType,
			fileSize: attachment.fileSize,
			order: attachment.order ?? index,
		})),
	});
}

function buildProjectSnapshot(project: Project) {
	return {
		id: project.id,
		title: project.title,
		description: project.description,
		tagline: project.tagline,
		url: project.url,
		stage: project.stage,
		screenshots: project.screenshots,
		submittedAt: project.submittedAt ?? new Date(),
	};
}

async function fetchSubmissionByIdOrThrow(id: string) {
	const submission = await db.eventProjectSubmission.findUnique({
		where: { id },
		include: submissionInclude,
	});
	if (!submission) {
		throw new HTTPException(404, { message: "Submission not found" });
	}
	if (!isEventSubmissionsEnabled(submission.event)) {
		throw new HTTPException(404, { message: "Submission not found" });
	}
	return submission;
}

function getManualVoteAdjustment(submission: SubmissionWithRelations) {
	const customFields = submission.project.customFields;
	if (
		customFields &&
		typeof customFields === "object" &&
		!Array.isArray(customFields)
	) {
		const rawAdjustment = (customFields as Record<string, unknown>)
			.manualVoteAdjustment;
		if (
			typeof rawAdjustment === "number" &&
			Number.isFinite(rawAdjustment)
		) {
			return rawAdjustment;
		}
		if (typeof rawAdjustment === "string" && rawAdjustment.trim()) {
			const parsed = Number(rawAdjustment);
			if (Number.isFinite(parsed)) return parsed;
		}
	}
	return 0;
}

function getVoteStats(submission: SubmissionWithRelations) {
	const manualVoteAdjustment = getManualVoteAdjustment(submission);
	const baseVoteCount = submission.project._count.votes;
	const voteCount = Math.max(
		0,
		Math.round(baseVoteCount + manualVoteAdjustment),
	);
	return { manualVoteAdjustment, baseVoteCount, voteCount };
}

function sortSubmissions(
	submissions: SubmissionWithRelations[],
	sort: string,
	order: "asc" | "desc",
) {
	return [...submissions].sort((a, b) => {
		switch (sort) {
			case "createdat": {
				const diff =
					new Date(a.submittedAt).getTime() -
					new Date(b.submittedAt).getTime();
				return order === "asc" ? diff : -diff;
			}
			case "name": {
				return order === "asc"
					? a.project.title.localeCompare(b.project.title)
					: b.project.title.localeCompare(a.project.title);
			}
			default: {
				const aVotes = getVoteStats(a).voteCount;
				const bVotes = getVoteStats(b).voteCount;
				const diff = aVotes - bVotes;
				return order === "asc" ? diff : -diff;
			}
		}
	});
}

type SubmissionFieldConfig = {
	key: string;
	label: string;
	type: string;
	required: boolean;
	enabled: boolean;
	publicVisible: boolean;
	order: number;
	description?: string;
	options?: string[];
	placeholder?: string;
};

function normalizeSubmissionFields(config: unknown): SubmissionFieldConfig[] {
	if (!config || typeof config !== "object" || Array.isArray(config)) {
		return [];
	}
	const fields = (config as any).fields;
	if (!Array.isArray(fields)) return [];

	const normalizedFields: SubmissionFieldConfig[] = [];

	fields.forEach((field, index) => {
		if (!field || typeof field !== "object") return;

		const safeField = field as Record<string, unknown>;
		const key = typeof safeField.key === "string" ? safeField.key : "";
		const label =
			typeof safeField.label === "string" ? safeField.label : "";
		if (!key || !label) return;

		const order =
			typeof safeField.order === "number" ? safeField.order : index;
		const options =
			Array.isArray(safeField.options) &&
			(safeField.options as unknown[]).length > 0
				? (safeField.options as unknown[])
						.map((option) =>
							typeof option === "string"
								? option
								: String(option),
						)
						.filter((option) => option.trim() !== "")
				: undefined;

		normalizedFields.push({
			key,
			label,
			type: typeof safeField.type === "string" ? safeField.type : "text",
			required:
				safeField.required === undefined
					? false
					: Boolean(safeField.required),
			description:
				typeof safeField.description === "string"
					? safeField.description
					: undefined,
			enabled:
				safeField.enabled === undefined
					? true
					: Boolean(safeField.enabled),
			publicVisible:
				safeField.publicVisible === undefined
					? true
					: Boolean(safeField.publicVisible),
			placeholder:
				typeof safeField.placeholder === "string"
					? safeField.placeholder
					: undefined,
			options,
			order,
		});
	});

	return normalizedFields.sort((a, b) => a.order - b.order);
}

// add-event-submission-showcase §8/§11：公开返回的网页快照（demoUrl 旁新增，
// 可见范围与封面图、附件相同）。没有快照 → null；库内 source 是脏值（非
// capture/upload）时按无 source 处理；capturedAt 序列化为 ISO 字符串。
export function serializeSubmissionPageSnapshot(submission: {
	pageSnapshotUrl: string | null;
	pageSnapshotCapturedAt: Date | null;
	pageSnapshotWidth: number | null;
	pageSnapshotHeight: number | null;
	pageSnapshotSource: string | null;
}): SubmissionPageSnapshot | null {
	if (!submission.pageSnapshotUrl) {
		return null;
	}
	const source =
		submission.pageSnapshotSource === "capture" ||
		submission.pageSnapshotSource === "upload"
			? submission.pageSnapshotSource
			: null;
	return {
		url: submission.pageSnapshotUrl,
		capturedAt: submission.pageSnapshotCapturedAt
			? submission.pageSnapshotCapturedAt.toISOString()
			: null,
		width: submission.pageSnapshotWidth,
		height: submission.pageSnapshotHeight,
		source,
	};
}

// HH-ITER-R1-A6：export 供全站作品广场（/api/works/plaza 与 /works 页）
// 复用同一公开裁剪口径（不复制序列化逻辑）
export function serializeSubmission(
	submission: SubmissionWithRelations,
	options: { rank?: number; includePrivateFields?: boolean } = {},
) {
	const leader = submission.project.user;
	const uniqueMembers = new Map(
		submission.project.members.map((member) => [member.userId, member]),
	);
	uniqueMembers.delete(leader.id);
	const includePrivateFields = options.includePrivateFields === true;

	// Ensure attachment URLs are absolute and point to the configured public endpoint
	const resolvePublicUrl = (url: string | null | undefined) => {
		const value = url ?? "";
		if (!value) return value;
		if (value.startsWith("http://") || value.startsWith("https://"))
			return value;
		// mock（local driver）下相对 URL 是同源回读路径，拼 COS endpoint 会
		// 指向不可达域名，原样返回（S3EV-4）
		if (resolveUploadDriver() === "local") return value;
		const base = (config.storage.endpoints.public || "")
			.trim()
			.replace(/\/+$/, "");
		const path = value.replace(/^\/+/, "");
		return base ? `${base}/${path}` : value;
	};

	const attachments = submission.project.attachments.map((attachment) => ({
		id: attachment.id,
		fileName: attachment.fileName,
		fileUrl: resolvePublicUrl(attachment.fileUrl),
		fileType: attachment.fileType,
		mimeType: attachment.mimeType,
		fileSize: attachment.fileSize,
		order: attachment.order,
	}));

	const coverImage =
		attachments.find((attachment) => attachment.fileType === "image")
			?.fileUrl ||
		submission.project.screenshots?.[0] ||
		null;
	const hasCustomFieldsObject =
		submission.project.customFields &&
		typeof submission.project.customFields === "object" &&
		!Array.isArray(submission.project.customFields);
	const rawCustomFields = hasCustomFieldsObject
		? (submission.project.customFields as Record<string, unknown>)
		: null;
	const normalizedFieldConfigs = normalizeSubmissionFields(
		submission.event.submissionFormConfig,
	);
	const enabledFieldConfigs = normalizedFieldConfigs.filter(
		(field) => field.enabled !== false,
	);
	const visibleFieldConfigs = enabledFieldConfigs.filter(
		(field) => includePrivateFields || field.publicVisible !== false,
	);

	const visibleCustomFieldAnswers = rawCustomFields
		? visibleFieldConfigs
				.map((field) => ({
					...field,
					required: Boolean(field.required),
					enabled: field.enabled !== false,
					publicVisible: field.publicVisible !== false,
					value: rawCustomFields[field.key],
				}))
				.filter(
					(answer) =>
						answer.value !== undefined && answer.value !== null,
				)
		: [];

	const customFields =
		includePrivateFields && rawCustomFields
			? rawCustomFields
			: visibleCustomFieldAnswers.length > 0
				? Object.fromEntries(
						visibleCustomFieldAnswers.map((answer) => [
							answer.key,
							answer.value,
						]),
					)
				: null;

	return {
		id: submission.id,
		submissionId: submission.id,
		projectId: submission.projectId,
		eventId: submission.eventId,
		name: submission.project.title,
		tagline: submission.project.tagline,
		description: submission.project.description,
		demoUrl: submission.project.url,
		pageSnapshot: serializeSubmissionPageSnapshot(submission),
		communityUseAuthorization: submission.project.communityUseAuth,
		status: submission.status,
		customFieldAnswers: visibleCustomFieldAnswers,
		customFields,
		...getVoteStats(submission),
		rank: options.rank ?? null,
		submittedAt: submission.submittedAt,
		updatedAt: submission.updatedAt,
		coverImage,
		attachments,
		teamLeader: leader
			? {
					id: leader.id,
					name: leader.name,
					avatar: leader.image,
					username: leader.username,
					bio: leader.bio,
					...(includePrivateFields && {
						email: leader.email,
						phoneNumber: leader.phoneNumber,
						wechatId: leader.wechatId,
						region: leader.region,
						userRoleString: leader.userRoleString,
						currentWorkOn: leader.currentWorkOn,
					}),
					role: "LEADER",
				}
			: null,
		teamMembers: Array.from(uniqueMembers.values()).map((member) => ({
			id: member.user.id,
			name: member.user.name,
			avatar: member.user.image,
			username: member.user.username,
			bio: member.user.bio,
			...(includePrivateFields && {
				email: member.user.email,
				phoneNumber: member.user.phoneNumber,
				wechatId: member.user.wechatId,
				region: member.user.region,
				userRoleString: member.user.userRoleString,
				currentWorkOn: member.user.currentWorkOn,
			}),
			role: member.role,
		})),
		teamSize: 1 + uniqueMembers.size,
		submitter: {
			id: submission.user.id,
			name: submission.user.name,
			image: submission.user.image,
			username: submission.user.username,
			...(includePrivateFields && {
				email: submission.user.email,
				phoneNumber: submission.user.phoneNumber,
				wechatId: submission.user.wechatId,
				region: submission.user.region,
				userRoleString: submission.user.userRoleString,
				currentWorkOn: submission.user.currentWorkOn,
			}),
		},
		event: {
			id: submission.event.id,
			title: submission.event.title,
			startTime: submission.event.startTime,
			endTime: submission.event.endTime,
		},
		awards: submission.awards?.map((award) => ({
			id: award.id,
			award: award.award,
		})),
	};
}

// TEAM-QR-01：入参由完整 include 形态放宽为最小结构（只读 organizerId /
// organizationId），使 team-invite 端点可用轻量 select 复用同一份授权逻辑。
async function canAdministerEvent(
	event: { organizerId: string; organizationId: string | null },
	userId: string,
) {
	if (event.organizerId === userId) {
		return true;
	}
	if (!event.organizationId) {
		return false;
	}
	const membership = await db.member.findUnique({
		where: {
			organizationId_userId: {
				organizationId: event.organizationId,
				userId,
			},
		},
	});
	return Boolean(
		membership &&
			["owner", "admin"].includes((membership.role as string) || ""),
	);
}

/** 管理权限 = 提交者 ∨ 队长（project.userId）∨ 活动管理员（组织者 / 组织 owner·admin）；普通队员不算 */
async function canManageSubmission(
	submission: {
		userId: string;
		project: { userId: string };
		event: { organizerId: string; organizationId: string | null };
	},
	userId: string,
) {
	if (submission.project.userId === userId) {
		return true;
	}
	if (submission.userId === userId) {
		return true;
	}
	return await canAdministerEvent(submission.event, userId);
}

function getExistingMemberIds(submission: SubmissionWithRelations) {
	return submission.project.members
		.filter((member) => member.userId !== submission.project.userId)
		.map((member) => member.userId);
}

type VotingEligibilityError = {
	success: false;
	error: string;
	message: string;
	status: number;
};

async function validateVotingEligibility(
	submission: SubmissionWithRelations,
	userId: string,
): Promise<VotingEligibilityError | null> {
	// Check if user is the project owner
	if (submission.project.userId === userId) {
		return {
			success: false,
			error: "OWN_PROJECT",
			message: "You cannot vote for your own submission",
			status: 400,
		};
	}

	// Prevent team members from voting for their own team's submission
	const memberIds = getExistingMemberIds(submission);
	if (memberIds.includes(userId)) {
		return {
			success: false,
			error: "OWN_PROJECT",
			message: "You cannot vote for your own team's submission",
			status: 400,
		};
	}

	// Check if voting is open
	if (!submission.event.votingOpen) {
		return {
			success: false,
			error: "VOTING_CLOSED",
			message: "Voting is closed for this event",
			status: 403,
		};
	}

	// Check if voting period has ended
	if (isEventVotingClosed(submission.event)) {
		return {
			success: false,
			error: "VOTING_ENDED",
			message: "Voting has ended for this event",
			status: 400,
		};
	}

	// Get public voting configuration
	const publicVoting = getPublicVotingConfigForEvent({
		eventType: submission.event.type,
		hackathonConfig: submission.event.hackathonConfig as any,
		defaultQuota: MAX_VOTES_PER_USER,
	});

	// Check if public voting is allowed
	if (!publicVoting.allowPublicVoting) {
		return {
			success: false,
			error: "PUBLIC_VOTING_DISABLED",
			message: "Public voting is disabled for this event",
			status: 403,
		};
	}

	// Check participant registration if required
	if (publicVoting.scope === "PARTICIPANTS") {
		const eligible = await hasActiveRegistration(
			submission.eventId,
			userId,
		);
		if (!eligible) {
			return {
				success: false,
				error: "NOT_ELIGIBLE",
				message: "You need to register for this event to vote",
				status: 403,
			};
		}
	}

	return null;
}

async function castVote(submission: SubmissionWithRelations, userId: string) {
	// Validate voting eligibility
	const eligibilityError = await validateVotingEligibility(
		submission,
		userId,
	);
	if (eligibilityError) {
		return eligibilityError;
	}

	// Check if user has already voted
	const existingVote = await db.projectVote.findUnique({
		where: {
			projectId_userId_eventId: {
				projectId: submission.projectId,
				userId,
				eventId: submission.eventId,
			},
		},
	});

	if (existingVote) {
		return {
			success: false,
			error: "ALREADY_VOTED",
			message: "You have already voted for this submission",
			status: 400,
		};
	}

	// Check vote quota
	const policy = getPublicVotingPolicyForEvent({
		eventType: submission.event.type,
		hackathonConfig: submission.event.hackathonConfig as any,
		defaultQuota: MAX_VOTES_PER_USER,
	});

	let currentVotes: number | null = null;
	if (policy.quota !== null) {
		currentVotes = await db.projectVote.count({
			where: {
				eventId: submission.eventId,
				userId,
			},
		});

		if (!canCastVote(policy, currentVotes)) {
			return {
				success: false,
				error: "NO_VOTES_LEFT",
				message: "You have used all available votes",
				status: 400,
			};
		}
	}

	// Create the vote
	await db.projectVote.create({
		data: {
			projectId: submission.projectId,
			userId,
			eventId: submission.eventId,
		},
	});

	// Calculate new vote count
	const baseVoteCount = await db.projectVote.count({
		where: {
			projectId: submission.projectId,
		},
	});
	const voteCount = Math.max(
		0,
		Math.round(baseVoteCount + getManualVoteAdjustment(submission)),
	);

	return {
		success: true,
		voteCount,
		remainingVotes:
			policy.quota === null
				? null
				: Math.max(0, policy.quota - ((currentVotes ?? 0) + 1)),
	};
}

async function revokeVote(submission: SubmissionWithRelations, userId: string) {
	// Check if vote exists
	const existingVote = await db.projectVote.findUnique({
		where: {
			projectId_userId_eventId: {
				projectId: submission.projectId,
				userId,
				eventId: submission.eventId,
			},
		},
	});

	if (!existingVote) {
		return {
			success: false,
			error: "NOT_VOTED",
			message: "You have not voted for this submission",
			status: 400,
		};
	}

	// Validate voting eligibility (same checks as castVote)
	const eligibilityError = await validateVotingEligibility(
		submission,
		userId,
	);
	if (eligibilityError) {
		return eligibilityError;
	}

	// Delete the vote
	await db.projectVote.delete({
		where: { id: existingVote.id },
	});

	// Calculate new vote count
	const baseVoteCount = await db.projectVote.count({
		where: { projectId: submission.projectId },
	});
	const voteCount = Math.max(
		0,
		Math.round(baseVoteCount + getManualVoteAdjustment(submission)),
	);

	// Calculate remaining votes
	const policy = getPublicVotingPolicyForEvent({
		eventType: submission.event.type,
		hackathonConfig: submission.event.hackathonConfig as any,
		defaultQuota: MAX_VOTES_PER_USER,
	});
	const votesUsedAfterRevoke =
		policy.quota === null
			? 0
			: await db.projectVote.count({
					where: { eventId: submission.eventId, userId },
				});

	return {
		success: true,
		voteCount,
		remainingVotes:
			policy.quota === null
				? null
				: getRemainingVotes(policy, votesUsedAfterRevoke),
	};
}

function isEventVotingClosed(event: SubmissionWithRelations["event"]) {
	return Boolean(event.endTime && new Date() > new Date(event.endTime));
}

// ===== TEAM-QR-01：队伍邀请 / 入队辅助 =====

/** 队员数不含队长（与 serializeSubmission 的 teamMembers 口径一致） */
function countTeamMembers(project: {
	userId: string;
	members: Array<{ userId: string }>;
}): number {
	return project.members.filter((member) => member.userId !== project.userId)
		.length;
}

function serializeTeamInvite(
	event: TeamEvent,
	submission: Pick<TeamSubmission, "id" | "teamJoinToken" | "project">,
) {
	const joinPath = submission.teamJoinToken
		? buildTeamJoinPath({
				eventKey: event.shortId ?? event.id,
				submissionId: submission.id,
				token: submission.teamJoinToken,
			})
		: null;
	return {
		joinPath,
		maxTeamSize: resolveTeamMaxSize(event.hackathonConfig),
		memberCount: countTeamMembers(submission.project),
	};
}

/** 管理端点取数：活动按 id-or-shortId 解析，作品必须属于该活动；任一缺失均 404 */
async function loadManagedTeam(eventIdParam: string, submissionId: string) {
	const event = await findEventByIdOrShortId(eventIdParam, {
		select: teamEventSelect,
	});
	if (!event) {
		throw new HTTPException(404, { message: "Event not found" });
	}
	const submission = await db.eventProjectSubmission.findFirst({
		where: { id: submissionId, eventId: event.id },
		select: teamSelect,
	});
	if (!submission) {
		throw new HTTPException(404, { message: "Submission not found" });
	}
	return { event, submission };
}

/**
 * 公开端点取数：令牌必须与该投稿当前令牌完全相等。无效 / 已轮换 / 已关闭的
 * 令牌与「作品不存在」返回同一个 404，不向持链接者泄露作品是否存在或邀请状态。
 */
async function loadInvitedTeam(
	eventIdParam: string,
	submissionId: string,
	token: string,
) {
	const event = await findEventByIdOrShortId(eventIdParam, {
		select: teamEventSelect,
	});
	if (!event) {
		throw new HTTPException(404, { message: "Event not found" });
	}
	const submission = await db.eventProjectSubmission.findFirst({
		where: { id: submissionId, eventId: event.id, teamJoinToken: token },
		select: teamSelect,
	});
	if (!submission) {
		throw new HTTPException(404, { message: "Submission not found" });
	}
	return { event, submission };
}

async function assertCanManageTeam(
	submission: TeamSubmission,
	event: TeamEvent,
	userId: string,
) {
	const canManage = await canManageSubmission(
		{ userId: submission.userId, project: submission.project, event },
		userId,
	);
	if (!canManage) {
		throw new HTTPException(403, {
			message: "You don't have permission to manage this team invite",
		});
	}
}

/**
 * 仍在生效的「队伍」投稿状态（TEAM-QR-01 评审修正）。
 * 被驳回（REJECTED）或集合之外的状态不再代表一支队伍，不得据此把人永久挡在
 * 其它队伍门外。用白名单而非「排除 REJECTED」：将来新增状态默认不拦截。
 */
const LIVE_TEAM_STATUSES: SubmissionStatus[] = [
	"SUBMITTED",
	"UNDER_REVIEW",
	"APPROVED",
	"AWARDED",
];

/**
 * 「其它队伍」的判定：本活动下仍在生效的「真队伍」投稿里，该用户是队长
 * （project.userId）或队员（project_member）。
 *
 * 两条 OR 分支都限定 project.isSubmission = true：报名 / 兑换时若携带个人作品，
 * routes/events/registrations.ts（与 orders.ts 兑换路径）会为它挂一条
 * DEMO_PROJECT 投稿行（project.userId = 报名者，isSubmission = false）。那不是
 * 队伍——不过滤的话，凡是关联过个人作品的报名者扫任何队伍码都会 409。
 */
function otherTeamWhere(
	eventId: string,
	excludeSubmissionId: string,
	userId: string,
): Prisma.EventProjectSubmissionWhereInput {
	return {
		eventId,
		id: { not: excludeSubmissionId },
		status: { in: LIVE_TEAM_STATUSES },
		OR: [
			{ project: { isSubmission: true, userId } },
			{ project: { isSubmission: true, members: { some: { userId } } } },
		],
	};
}

/**
 * 生成并写入入队令牌：32 随机字节的 base64url（43 字符，URL 安全）。
 * 绝不由 submission / project / event 等 id 推导——提交 id 公开出现在 URL 中。
 * 唯一索引冲突（P2002）概率可忽略，兜底换串重试。
 */
async function issueTeamJoinToken(submissionId: string): Promise<string> {
	for (let attempt = 0; attempt < TEAM_JOIN_TOKEN_ATTEMPTS; attempt += 1) {
		const token = randomBytes(TEAM_JOIN_TOKEN_BYTES).toString("base64url");
		try {
			await db.eventProjectSubmission.update({
				where: { id: submissionId },
				data: { teamJoinToken: token },
			});
			return token;
		} catch (error) {
			const isUniqueViolation =
				error instanceof Error &&
				"code" in error &&
				(error as { code?: string }).code === "P2002";
			if (
				!isUniqueViolation ||
				attempt === TEAM_JOIN_TOKEN_ATTEMPTS - 1
			) {
				throw error;
			}
		}
	}
	throw new HTTPException(500, { message: "Failed to issue team invite" });
}

function teamJoinBlockedError(reason: TeamJoinBlockReason | null) {
	const { status, message } =
		TEAM_JOIN_BLOCK_ERRORS[reason ?? "login_required"];
	return new HTTPException(status as ContentfulStatusCode, { message });
}

/**
 * 入队成功后通知队长（站内通知，复用既有的 PROJECT_COLLABORATION_INVITE 类型；
 * 邮件按用户通知偏好走既有队列）。通知是附带能力：失败只记日志，不影响入队结果。
 */
async function notifyCaptainOfTeamJoin(params: {
	captainId: string;
	joinerId: string;
	joinerName?: string | null;
	teamName: string;
	actionUrl: string;
}) {
	if (params.captainId === params.joinerId) return;
	const joinerName = params.joinerName?.trim() || "新队员";
	try {
		await NotificationService.createNotification({
			userId: params.captainId,
			type: "PROJECT_COLLABORATION_INVITE",
			title: "有新队员加入队伍",
			content: `${joinerName} 通过二维码加入了「${params.teamName}」`,
			actionUrl: params.actionUrl,
			relatedUserId: params.joinerId,
		});
	} catch (error) {
		console.error(
			"[TEAM-QR-01] notify captain of team join failed:",
			error,
		);
	}
}

type TransactionClient = Parameters<typeof db.$transaction>[0] extends (
	tx: infer T,
) => unknown
	? T
	: never;
