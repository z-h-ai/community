import { NotificationService } from "@/features/notifications/service";
import { RestrictedAction, canUserDoAction } from "@/features/permissions";
import { getInvitationMissingFieldLabels } from "@/features/profile/invitation-requirements";
import { auth } from "@community/lib-server/auth";
import {
	ContentType,
	createContentValidator,
	ensureImageSafe,
	validateSingleContent,
} from "@community/lib-server/content-moderation";
import {
	getMarketingOrganizations,
	getOrganizationBySlug,
} from "@community/lib-server/database";
import { db } from "@community/lib-server/database/prisma/client";
import {
	getOrganizationContributions,
	reviewContribution,
} from "@community/lib-server/database/prisma/queries/contributions";
import { sendEmail } from "@community/lib-server/mail";
import { BatchCommunicationService } from "@community/lib-server/services/communication-service";
import { withOrganizationPublicUrls } from "@community/lib-server/storage";
import { getVisitorRestrictionsConfig } from "@community/lib-server/system-config/visitor-restrictions";
import {
	INVITATION_PLACEHOLDER_DOMAIN,
	isPlaceholderInvitationEmail,
} from "@community/lib-shared/auth/invitations";
import { getAllTags, getBaseUrl } from "@community/lib-shared/utils";
import { validateProfileForOrganizationApplication } from "@community/lib-shared/utils/profile-validation";
import { ContributionStatus, Prisma } from "@prisma/client";
import type { CommunicationType } from "@prisma/client";
import { APIError } from "better-auth/api";

import { randomUUID } from "node:crypto";
import { toLocalDisplayUrl } from "@/server/storage/public-url";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import { validator } from "hono-openapi/zod";
import { nanoid } from "nanoid";
import { z } from "zod";
import { authMiddleware, optionalAuthMiddleware } from "../../middleware/auth";

// S3ACCT-2：local driver 下展示 URL 归一（logo/cover/社群码转同源回读路径，
// S3 driver 原样透传），包在 packages withOrganizationPublicUrls 出口外
const withLocalDisplayUrls = (organization: Record<string, any>) => {
	const normalized = withOrganizationPublicUrls(organization);
	return {
		...normalized,
		logo: toLocalDisplayUrl(normalized.logo),
		coverImage: toLocalDisplayUrl(normalized.coverImage),
		audienceQrCode: toLocalDisplayUrl(normalized.audienceQrCode),
		memberQrCode: toLocalDisplayUrl(normalized.memberQrCode),
	};
};

// VFY-ORG-10：更新 schema 对齐 create 的长度边界（原先无 min/max，1 字 name / 20k summary 均被接受）
const OrganizationUpdateSchema = z.object({
	name: z.string().min(3).max(32).optional(),
	summary: z.string().max(1000).optional(),
	description: z.string().min(20).max(1000).optional(),
	location: z.string().min(2).max(100).optional(),
	tags: z.array(z.string()).min(1).max(10).optional(),
	logo: z.string().nullable().optional(),
	audienceQrCode: z.string().nullable().optional(),
	memberQrCode: z.string().nullable().optional(),
	contactInfo: z.string().max(200).optional(),
	coverImage: z.string().nullable().optional(),
	membershipRequirements: z.string().max(1000).optional(),
	isPublic: z.boolean().optional(),
});

const OrganizationCreateSchema = z.object({
	name: z.string().min(3).max(32),
	summary: z.string().optional(),
	description: z.string().min(20).max(1000),
	location: z.string().min(2),
	tags: z.array(z.string()).min(1).max(10),
	logo: z.string().optional(),
	coverImage: z.string().optional(),
	audienceQrCode: z.string().optional(),
	membershipRequirements: z.string().optional(),
	// OR-2（T-ORG-V32-01）：创建入参支持私有组织（原强制 isPublic: true，
	// 私有组织无法创建，GAP-06/07 的非成员 404/403 分支从未实际生效）
	isPublic: z.boolean().optional(),
});

const MAX_APPLICATION_REASON_LENGTH = 2000;

// VFY-ORG-09：新注册用户 membershipLevel 为 null（isVisitor() 也将 null 视为 VISITOR），
// 原严格 `=== "VISITOR"` 对 null 恒不匹配，导致邀请/申请两条入会路径都无法解除"新朋友"身份
const shouldPromoteToMember = (membershipLevel: string | null | undefined) =>
	membershipLevel === "VISITOR" || membershipLevel == null;

const OrganizationApplicationSchema = z.object({
	organizationId: z.string(),
	inviterId: z.string().optional(),
	invitationRequestCode: z
		.string()
		.min(8, "邀请码无效")
		.max(32, "邀请码无效")
		.optional(),
});

const buildInvitationPath = (invitationId: string) =>
	`/orgs/organization-invitation/${invitationId}`;

const buildInvitationUrl = (invitationId: string) =>
	`${getBaseUrl()}${buildInvitationPath(invitationId)}`;

type InvitationMetadata = {
	originalEmail?: string | null;
	targetUserId?: string | null;
	placeholderEmailUsed?: boolean;
	notificationSent?: boolean;
	linkType?: string;
	createdByUserId?: string;
	claimedByUserId?: string | null;
	claimedEmail?: string | null;
	claimedAt?: string | null;
	pendingProfileUserId?: string | null;
	inviterQuestionnaire?: {
		inviteeName?: string;
		invitationReason?: string;
		eligibilityDetails?: string;
	} | null;
};

const parseInvitationMetadata = (
	metadata: Prisma.JsonValue | null,
): InvitationMetadata => {
	if (!metadata || typeof metadata !== "object") {
		return {};
	}

	const record = metadata as Record<string, unknown>;

	const originalEmailRaw = record.originalEmail;
	let inviterQuestionnaire: InvitationMetadata["inviterQuestionnaire"];
	const inviterQuestionnaireRaw = record.inviterQuestionnaire;

	if (
		inviterQuestionnaireRaw &&
		typeof inviterQuestionnaireRaw === "object"
	) {
		const questionnaire = inviterQuestionnaireRaw as Record<
			string,
			unknown
		>;
		inviterQuestionnaire = {
			inviteeName:
				typeof questionnaire.inviteeName === "string"
					? questionnaire.inviteeName
					: undefined,
			invitationReason:
				typeof questionnaire.invitationReason === "string"
					? questionnaire.invitationReason
					: undefined,
			eligibilityDetails:
				typeof questionnaire.eligibilityDetails === "string"
					? questionnaire.eligibilityDetails
					: undefined,
		};
	}

	return {
		originalEmail:
			typeof originalEmailRaw === "string"
				? originalEmailRaw
				: originalEmailRaw === null
					? null
					: undefined,
		targetUserId:
			typeof record.targetUserId === "string"
				? record.targetUserId
				: null,
		placeholderEmailUsed: record.placeholderEmailUsed === true,
		notificationSent: record.notificationSent === true,
		linkType:
			typeof record.linkType === "string" ? record.linkType : undefined,
		createdByUserId:
			typeof record.createdByUserId === "string"
				? record.createdByUserId
				: undefined,
		claimedByUserId:
			typeof record.claimedByUserId === "string"
				? record.claimedByUserId
				: null,
		claimedEmail:
			typeof record.claimedEmail === "string"
				? record.claimedEmail
				: null,
		claimedAt:
			typeof record.claimedAt === "string" ? record.claimedAt : null,
		pendingProfileUserId:
			typeof record.pendingProfileUserId === "string"
				? record.pendingProfileUserId
				: null,
		inviterQuestionnaire,
	};
};

const CreateInvitationSchema = z.object({
	role: z.enum(["member", "admin"]).default("member"),
	email: z.string().email().optional(),
	targetUserId: z.string().optional(),
});

/**
 * DEF-ORG-006（B4）乙案 W4 加严：邀请接受回填 member 时的角色归一。
 * 存量邀请记录（历史数据）可能携带非标准角色字符串（如已废弃的 "core"），
 * 回填前只放行 owner/admin/member 三个合法值，其余（含 null/undefined）
 * 一律归一为 "member"——墓碑角色不再通过回填再生产。
 */
const INVITED_MEMBER_ROLES = ["owner", "admin", "member"] as const;

export function normalizeInvitedMemberRole(role: unknown): string {
	return (INVITED_MEMBER_ROLES as readonly unknown[]).includes(role)
		? (role as string)
		: "member";
}

async function getMissingProfileFields(userId: string) {
	const user = await db.user.findUnique({
		where: { id: userId },
		select: {
			email: true,
			phoneNumber: true,
			userRoleString: true,
			bio: true,
			lifeStatus: true,
			currentWorkOn: true,
		},
	});

	if (!user) {
		return ["用户信息缺失"];
	}

	return getInvitationMissingFieldLabels(user);
}

const validateOrganizationContent = createContentValidator({
	name: { type: ContentType.ORGANIZATION_NAME },
	summary: { type: ContentType.ORGANIZATION_SUMMARY },
	description: { type: ContentType.ORGANIZATION_DESCRIPTION },
});

// GAP-07：联系方式脱敏——非组织 admin 只能拿到打码后的 email/wechatId，
// 明文仅对 org admin/owner 返回
const maskContact = (value: string | null | undefined) => {
	if (!value) {
		return value ?? null;
	}
	if (value.length <= 2) {
		return `${value[0]}*`;
	}
	if (value.length <= 5) {
		return `${value.slice(0, 1)}***${value.slice(-1)}`;
	}
	return `${value.slice(0, 2)}***${value.slice(-2)}`;
};

const validateOrganizationApplicationReason = (reason?: string) =>
	validateSingleContent(reason, ContentType.ORGANIZATION_APPLICATION_REASON);

const OrganizationQuerySchema = z.object({
	location: z.string().optional(),
	tags: z.string().optional(),
	search: z.string().optional(),
	page: z.coerce.number().min(1).default(1),
	limit: z.coerce.number().min(1).max(50).default(12),
});

const fetchOrganizationMembersWithUsers = async ({
	organizationId,
	userSelect,
	includeInviter = false,
}: {
	organizationId: string;
	userSelect: Prisma.UserSelect;
	includeInviter?: boolean;
}) => {
	const members = await db.member.findMany({
		where: { organizationId },
		orderBy: {
			createdAt: "asc",
		},
		select: {
			id: true,
			organizationId: true,
			role: true,
			createdAt: true,
			userId: true,
			invitedBy: true,
			invitationId: true,
		},
	});

	if (members.length === 0) {
		return [];
	}

	const userIds = new Set<string>();
	for (const member of members) {
		userIds.add(member.userId);
		if (includeInviter && member.invitedBy) {
			userIds.add(member.invitedBy);
		}
	}

	const selectWithId: Prisma.UserSelect = {
		...userSelect,
		id: true,
	};
	const users =
		userIds.size > 0
			? await db.user.findMany({
					where: { id: { in: Array.from(userIds) } },
					select: selectWithId,
				})
			: [];
	const usersById = new Map(users.map((user) => [user.id, user]));

	return members.flatMap((member) => {
		const user = usersById.get(member.userId);
		if (!user) {
			return [];
		}

		if (!includeInviter) {
			return [
				{
					id: member.id,
					organizationId: member.organizationId,
					role: member.role,
					createdAt: member.createdAt,
					userId: member.userId,
					invitedBy: member.invitedBy,
					invitationId: member.invitationId,
					user,
				},
			];
		}

		const inviterUser = member.invitedBy
			? (usersById.get(member.invitedBy) ?? null)
			: null;

		return [
			{
				id: member.id,
				organizationId: member.organizationId,
				role: member.role,
				createdAt: member.createdAt,
				userId: member.userId,
				invitedBy: member.invitedBy,
				invitationId: member.invitationId,
				user,
				inviter: inviterUser
					? {
							id: inviterUser.id,
							name: inviterUser.name ?? null,
							username: inviterUser.username ?? null,
						}
					: null,
			},
		];
	});
};

// DEF-ORG-005：成员自助退出（self-removal）共享语义。
//
// 产品口径（ORG 产品地图 MEMBER-USER-JOURNEY / PERMISSION-MATRIX）：
// - member / admin（含历史墓碑角色 core，member 等价）可自助退出组织；
// - owner 是唯一所有者，不能退出——须先转移所有权（403 + 明确文案）；
// - 非成员 / 组织不存在 → 404；admin 移除他人路径不受影响。
//
// 状态码风格对齐既有错误面：组织/成员不存在 404（同 "Member not found"）、
// owner 越权 403（同 "Forbidden - not an admin"）；400
// （"Cannot remove organization owner"）保留给 admin 路径触达 owner 行的场景。
const leaveOrganizationSelf = async (
	slug: string,
	userId: string,
): Promise<{ ok: true } | { ok: false; status: 403 | 404; error: string }> => {
	const organization = await db.organization.findUnique({
		where: { slug },
		select: { id: true, name: true, slug: true },
	});

	if (!organization) {
		return {
			ok: false,
			status: 404,
			error: "Organization not found",
		};
	}

	const selfMember = await db.member.findFirst({
		where: { organizationId: organization.id, userId },
	});

	if (!selfMember) {
		return {
			ok: false,
			status: 404,
			error: "You are not a member of this organization",
		};
	}

	if (selfMember.role === "owner") {
		return {
			ok: false,
			status: 403,
			error: "Organization owner must transfer ownership before leaving",
		};
	}

	await db.member.delete({ where: { id: selfMember.id } });
	return { ok: true };
};

export const organizationsRouter = new Hono()
	.basePath("/organizations")
	.get(
		"/generate-slug",
		validator(
			"query",
			z.object({
				name: z.string(),
			}),
		),
		describeRoute({
			summary: "Generate a slug for an organization",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { name } = c.req.valid("query");

			// 生成简短、随机的slug (8字符以降低冲突概率)
			let slug: string;
			let hasAvailableSlug = false;
			let attempts = 0;
			const maxAttempts = 10;

			// 使用更强的重试机制
			do {
				attempts++;
				slug = nanoid(8).toLowerCase(); // 增加到8位以降低冲突概率

				const existing = await getOrganizationBySlug(slug);
				if (!existing) {
					hasAvailableSlug = true;
					break;
				}
			} while (attempts < maxAttempts);

			if (!hasAvailableSlug) {
				return c.json(
					{
						error: "Unable to generate unique slug after multiple attempts",
					},
					500,
				);
			}

			return c.json({
				slug,
			});
		},
	)
	.get(
		"/",
		validator("query", OrganizationQuerySchema),
		describeRoute({
			summary: "Get organizations with filtering",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { location, tags, search, page, limit } =
				c.req.valid("query");

			const tagArray = tags
				? tags
						.split(",")
						.map((t) => t.trim())
						.filter(Boolean)
				: undefined;

			const marketingData = await getMarketingOrganizations({
				search,
				location,
				tags: tagArray,
				page,
				limit,
			});

			return c.json(marketingData);
		},
	)
	.get(
		"/tags",
		describeRoute({
			summary: "Get available organization tags",
			tags: ["Organizations"],
		}),
		async (c) => {
			return c.json({
				tags: getAllTags(),
			});
		},
	)
	.get(
		"/cities",
		describeRoute({
			summary: "Get available cities",
			tags: ["Organizations"],
		}),
		async (c) => {
			return c.json({
				cities: [], // Empty since we're using location instead
			});
		},
	)
	.post(
		"/create",
		authMiddleware,
		validator("json", OrganizationCreateSchema),
		describeRoute({
			summary: "Create a new organization",
			tags: ["Organizations"],
		}),
		async (c) => {
			const organizationData = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			const membership = await db.user.findUnique({
				where: { id: user.id },
				select: { membershipLevel: true, role: true },
			});

			if (!membership) {
				return c.json({ error: "用户不存在" }, 404);
			}

			const restrictions = await getVisitorRestrictionsConfig();
			const membershipInfo = {
				membershipLevel: membership.membershipLevel,
				role: membership.role, // SHELL-11: 管理侧角色豁免新朋友门槛
			};
			const { allowed, reason } = canUserDoAction(
				membershipInfo,
				RestrictedAction.CREATE_ORGANIZATION,
				restrictions,
			);

			if (!allowed) {
				return c.json(
					{
						error:
							reason ??
							"创建组织需要成为社区成员，请联系社区负责人！",
					},
					403,
				);
			}

			const moderation = await validateOrganizationContent({
				name: organizationData.name,
				summary: organizationData.summary,
				description: organizationData.description,
			});

			if (!moderation.isValid) {
				console.warn("Organization content moderation failed", {
					userId: user.id,
					errors: moderation.errors,
					results: moderation.results,
				});

				return c.json(
					{
						error: "组织信息未通过内容审核",
						details: moderation.errors,
					},
					400,
				);
			}

			const imageFieldsForCreate: Array<{
				value?: string;
				name: string;
				mode: "avatar" | "content";
			}> = [
				{
					value: organizationData.logo,
					name: "organization_logo",
					mode: "avatar",
				},
				{
					value: organizationData.coverImage,
					name: "organization_cover",
					mode: "content",
				},
				{
					value: organizationData.audienceQrCode,
					name: "organization_audience_qrcode",
					mode: "content",
				},
			];

			for (const field of imageFieldsForCreate) {
				if (!field.value) continue;
				const moderation = await ensureImageSafe(
					field.value,
					field.mode,
					{
						skipIfEmpty: true,
					},
				);
				if (!moderation.isApproved) {
					console.warn("Organization image moderation failed", {
						userId: user.id,
						field: field.name,
						value: field.value,
						result: moderation.result,
					});
					return c.json(
						{
							error: moderation.reason ?? "组织图片未通过审核",
						},
						400,
					);
				}
			}

			try {
				// 生成简短、随机的slug并使用数据库唯一约束处理并发
				let organization: any;
				let attempts = 0;
				const maxAttempts = 10;

				do {
					attempts++;
					const slug = nanoid(8).toLowerCase(); // 增加到8位以降低冲突概率

					try {
						// 直接尝试创建，让数据库的唯一约束处理并发
						organization = await db.organization.create({
							data: {
								name: organizationData.name,
								slug,
								summary: organizationData.summary,
								description: organizationData.description,
								location: organizationData.location,
								tags: organizationData.tags,
								logo: organizationData.logo,
								coverImage: organizationData.coverImage,
								audienceQrCode: organizationData.audienceQrCode,
								membershipRequirements:
									organizationData.membershipRequirements,
								// OR-2：按入参落库，缺省公开（前端开关默认公开）
								isPublic: organizationData.isPublic ?? true,
								createdAt: new Date(),
								members: {
									create: {
										userId: user.id,
										role: "owner",
										createdAt: new Date(),
									},
								},
							},
							include: {
								_count: {
									select: {
										members: true,
										events: true,
									},
								},
							},
						});
						break; // 创建成功，跳出循环
					} catch (error: any) {
						// 检查是否是唯一约束违反错误
						if (
							error.code === "P2002" &&
							error.meta?.target?.includes("slug")
						) {
							// slug冲突，继续重试
							if (attempts >= maxAttempts) {
								return c.json(
									{
										error: "Unable to generate unique slug after multiple attempts",
									},
									500,
								);
							}
							continue;
						}
						// 其他错误直接抛出
						throw error;
					}
				} while (attempts < maxAttempts);

				if (!organization) {
					return c.json(
						{
							error: "Failed to create organization",
						},
						500,
					);
				}

				const organizationWithUrls = withLocalDisplayUrls(organization);
				return c.json({
					...organizationWithUrls,
					membersCount: organization._count.members,
					eventsCount: organization._count.events,
				});
			} catch (error) {
				console.error("Failed to create organization:", error);
				return c.json({ error: "Failed to create organization" }, 500);
			}
		},
	)
	.get(
		"/by-slug/:slug",
		optionalAuthMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		describeRoute({
			summary: "Get organization by slug for public access",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");

			const organization = await db.organization.findUnique({
				where: { slug },
				include: {
					events: {
						where: {
							status: "PUBLISHED",
							startTime: {
								gte: new Date(),
							},
						},
						orderBy: {
							startTime: "asc",
						},
						take: 5,
					},
					_count: {
						select: {
							members: true,
							events: true,
						},
					},
				},
			});

			if (!organization) {
				return c.json({ error: "Organization not found" }, 404);
			}

			// GAP-06：私有组织对其成员（含 admin）放行——管理页与申请/
			// 邀请流程依赖 by-slug 取组织；游客与非成员维持 404（不泄漏存在性）
			if (!organization.isPublic) {
				const viewer = c.get("user");
				const membership = viewer
					? await db.member.findFirst({
							where: {
								organizationId: organization.id,
								userId: viewer.id,
							},
							select: { id: true },
						})
					: null;

				if (!membership) {
					return c.json({ error: "Organization not found" }, 404);
				}
			}

			const members = await fetchOrganizationMembersWithUsers({
				organizationId: organization.id,
				userSelect: {
					id: true,
					name: true,
					username: true,
					image: true,
					bio: true,
					userRoleString: true,
					currentWorkOn: true,
					skills: true,
					cpValue: true,
					createdAt: true,
					membershipLevel: true,
				},
			});

			const organizationWithUrls = withLocalDisplayUrls(organization);
			return c.json({
				...organizationWithUrls,
				members,
				membersCount: members.length,
				eventsCount: organization._count.events,
			});
		},
	)
	.get(
		"/:slug/members",
		optionalAuthMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		describeRoute({
			summary: "Get organization members by slug",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");

			const organization = await db.organization.findUnique({
				where: { slug },
				select: {
					id: true,
					name: true,
					slug: true,
					logo: true,
					summary: true,
					isPublic: true,
				},
			});

			if (!organization) {
				return c.json({ error: "Organization not found" }, 404);
			}

			// GAP-07：成员列表鉴权——私有组织的非成员（含游客）一律 403；
			// 公开组织游客仍可看（保 P097/P098 已验收视觉），但联系方式脱敏
			const viewer = c.get("user");
			const viewerMember = viewer
				? await db.member.findFirst({
						where: {
							organizationId: organization.id,
							userId: viewer.id,
						},
						select: { role: true },
					})
				: null;
			const viewerIsOrgAdmin =
				viewerMember?.role === "owner" ||
				viewerMember?.role === "admin";

			if (!organization.isPublic && !viewerMember) {
				return c.json({ error: "Forbidden" }, 403);
			}

			const members = await fetchOrganizationMembersWithUsers({
				organizationId: organization.id,
				includeInviter: true,
				userSelect: {
					id: true,
					name: true,
					username: true,
					image: true,
					bio: true,
					region: true,
					userRoleString: true,
					githubUrl: true,
					twitterUrl: true,
					websiteUrl: true,
					wechatId: true,
					email: true,
					showEmail: true,
					showWechat: true,
					profilePublic: true,
					skills: true,
				},
			});

			// GAP-07：email/wechatId 明文仅 org admin/owner 可见，其余打码
			const sanitizedMembers = viewerIsOrgAdmin
				? members
				: members.map((member) => ({
						...member,
						user: {
							...member.user,
							email: maskContact(member.user.email),
							wechatId: maskContact(member.user.wechatId),
						},
					}));

			return c.json({
				organization: {
					id: organization.id,
					name: organization.name,
					slug: organization.slug,
					logo: organization.logo,
					summary: organization.summary,
				},
				members: sanitizedMembers,
			});
		},
	)
	.delete(
		// DEF-ORG-005：成员自助退出专用端点（member/admin 可退；owner 须先
		// 转移所有权）。静态段注册在 :memberId 参数路由之前，两者同语义：
		// /members/self 与 /members/<本人 memberRowId> 均走 self-removal。
		"/:slug/members/self",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		describeRoute({
			summary: "Leave organization (self-removal)",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const result = await leaveOrganizationSelf(slug, user.id);
				if (!result.ok) {
					return c.json({ error: result.error }, result.status);
				}
				return c.json({ message: "You have left the organization" });
			} catch (error) {
				console.error("Error leaving organization:", error);
				return c.json({ error: "Failed to leave organization" }, 500);
			}
		},
	)
	.delete(
		"/:slug/members/:memberId",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
				memberId: z.string(),
			}),
		),
		describeRoute({
			summary: "Remove a member from organization",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { slug, memberId } = c.req.valid("param");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Get organization
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				// DEF-ORG-005：自助退出分支——memberId 为 "self" 或等于本人
				// Member 行 id 时走 self-removal 语义（member/admin 可退，owner
				// 须先转移所有权），不再要求 admin 权限；admin 移除「他人」的
				// 原路径在下方原样保留。
				const selfMemberRow =
					memberId === "self"
						? null
						: await db.member.findFirst({
								where: {
									organizationId: organization.id,
									userId: user.id,
								},
								select: { id: true, role: true },
							});

				if (
					memberId === "self" ||
					(selfMemberRow && memberId === selfMemberRow.id)
				) {
					const leaveResult = await leaveOrganizationSelf(
						slug,
						user.id,
					);
					if (!leaveResult.ok) {
						return c.json(
							{ error: leaveResult.error },
							leaveResult.status,
						);
					}
					return c.json({
						message: "You have left the organization",
					});
				}

				// Check if user is organization admin or owner
				const userMember = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!userMember) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				// Check if the member to be removed exists
				const memberToRemove = await db.member.findUnique({
					where: { id: memberId },
				});

				if (
					!memberToRemove ||
					memberToRemove.organizationId !== organization.id
				) {
					return c.json({ error: "Member not found" }, 404);
				}

				// Prevent removing the organization owner
				if (memberToRemove.role === "owner") {
					return c.json(
						{ error: "Cannot remove organization owner" },
						400,
					);
				}

				// Remove the member
				await db.member.delete({
					where: { id: memberId },
				});

				return c.json({
					message: "Member removed successfully",
				});
			} catch (error) {
				console.error("Error removing member:", error);
				return c.json({ error: "Failed to remove member" }, 500);
			}
		},
	)
	.patch(
		"/:slug/members/:memberId/role",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
				memberId: z.string(),
			}),
		),
		validator(
			"json",
			// DEF-ORG-006（B4）乙案收紧：移除墓碑角色 "core"——该角色全站权限
			// 判定均只认 owner/admin（core 与 member 等价），属历史半成品；
			// 不再允许新授。存量 core 成员的展示面（徽章/文案）保留不变。
			z.object({
				role: z.enum(["member", "admin"]),
			}),
		),
		describeRoute({
			summary: "Update member role in organization",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { slug, memberId } = c.req.valid("param");
			const { role } = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Get organization
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				// Check if user is organization admin or owner
				const userMember = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!userMember) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				// Check if the member exists
				const memberToUpdate = await db.member.findUnique({
					where: { id: memberId },
				});

				if (
					!memberToUpdate ||
					memberToUpdate.organizationId !== organization.id
				) {
					return c.json({ error: "Member not found" }, 404);
				}

				// Prevent changing owner role
				if (memberToUpdate.role === "owner") {
					return c.json({ error: "Cannot change owner role" }, 400);
				}

				// GAP-13：仅 owner 可授 admin（admin 之间不得互升权限）
				if (role === "admin" && userMember.role !== "owner") {
					return c.json(
						{
							error: "只有组织所有者可以授予管理员角色",
						},
						403,
					);
				}

				// GAP-13：降级现任 owner/admin 时须保留至少 1 名管理员/所有者
				if (
					["owner", "admin"].includes(memberToUpdate.role) &&
					!["owner", "admin"].includes(role)
				) {
					const remainingAdmins = await db.member.count({
						where: {
							organizationId: organization.id,
							role: { in: ["owner", "admin"] },
							id: { not: memberId },
						},
					});

					if (remainingAdmins === 0) {
						return c.json(
							{ error: "组织至少需要保留一名管理员或所有者" },
							400,
						);
					}
				}

				// Update the member role
				const updatedMember = await db.member.update({
					where: { id: memberId },
					data: { role },
				});

				return c.json({
					message: "Member role updated successfully",
					member: updatedMember,
				});
			} catch (error) {
				console.error("Error updating member role:", error);
				return c.json({ error: "Failed to update member role" }, 500);
			}
		},
	)
	.post(
		"/:slug/invitations",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		validator("json", CreateInvitationSchema),
		describeRoute({
			summary: "Create a new organization invitation",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");
			const { role, email, targetUserId } = c.req.valid("json");
			const sessionUser = c.get("user");

			if (!sessionUser) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				const adminMember = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: sessionUser.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!adminMember) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				// DEF-ORG-038（GAP-13 收口）：邀请轨与 PATCH /members/:memberId/role
				// 同口径——授予 admin 角色的邀请仅 owner 可发起，admin 不得借邀请
				// 绕过 owner 再造 admin（better-auth 只拦「非 owner 邀 owner」）。
				// CreateInvitationSchema 的 role 枚举为 member|admin（默认 member），
				// owner 不可透传，故此处仅显式 admin 需拦截；owner 邀 admin 200、
				// admin 邀 member 200 维持不变。
				if (role === "admin" && adminMember.role !== "owner") {
					return c.json(
						{
							error: "只有组织所有者可以授予管理员角色",
						},
						403,
					);
				}

				if (targetUserId) {
					const targetUser = await db.user.findUnique({
						where: { id: targetUserId },
						select: {
							id: true,
							name: true,
							email: true,
							username: true,
							image: true,
						},
					});

					if (!targetUser) {
						return c.json({ error: "Target user not found" }, 404);
					}

					const existingMember = await db.member.findFirst({
						where: {
							organizationId: organization.id,
							userId: targetUserId,
						},
					});

					if (existingMember) {
						return c.json(
							{
								error: "User is already a member of this organization",
							},
							400,
						);
					}

					const existingPendingForUser =
						await db.invitation.findFirst({
							where: {
								organizationId: organization.id,
								targetUserId,
								status: "pending",
								expiresAt: { gt: new Date() },
							},
						});

					if (existingPendingForUser) {
						return c.json(
							{
								error: "An active invitation already exists for this user",
							},
							409,
						);
					}
				}

				const normalizedEmail = email?.toLowerCase();
				if (normalizedEmail) {
					const existingPendingForEmail =
						await db.invitation.findFirst({
							where: {
								organizationId: organization.id,
								email: normalizedEmail,
								status: "pending",
								expiresAt: { gt: new Date() },
							},
						});

					if (existingPendingForEmail) {
						return c.json(
							{
								error: "An active invitation already exists for this email",
							},
							409,
						);
					}
				}

				const placeholderEmail = `invite-${randomUUID()}@${INVITATION_PLACEHOLDER_DOMAIN}`;
				const invitationEmail = (
					normalizedEmail ?? placeholderEmail
				).toLowerCase();

				const invitation = await (auth.api as any).createInvitation({
					headers: c.req.raw.headers,
					body: {
						email: invitationEmail,
						role,
						organizationId: organization.id,
						...(targetUserId ? { targetUserId } : {}),
					},
				});

				if (!invitation) {
					return c.json(
						{ error: "Failed to create invitation" },
						500,
					);
				}

				const linkType = normalizedEmail
					? targetUserId
						? "email+in-app"
						: "email"
					: targetUserId
						? "in-app"
						: "link";

				const invitationMetadata: Prisma.JsonObject = {
					originalEmail: normalizedEmail ?? null,
					targetUserId: targetUserId ?? null,
					placeholderEmailUsed: !normalizedEmail,
					notificationSent: Boolean(targetUserId),
					linkType,
					createdByUserId: sessionUser.id,
				};

				await db.invitation.update({
					where: { id: invitation.id },
					data: {
						metadata: invitationMetadata,
						targetUserId: targetUserId ?? null,
					},
				});

				if (targetUserId) {
					try {
						await db.notification.create({
							data: {
								userId: targetUserId,
								type: "ORGANIZATION_MEMBER_INVITED",
								title: "组织邀请",
								content: `${sessionUser.name || "管理员"} 邀请您加入 ${organization.name}`,
								actionUrl: buildInvitationPath(invitation.id),
								relatedUserId: sessionUser.id,
								metadata: {
									organizationName: organization.name,
									organizationSlug: organization.slug,
									invitationId: invitation.id,
									role,
								},
							},
						});
					} catch (notificationError) {
						console.error(
							"Failed to create invitation notification:",
							notificationError,
						);
					}
				}

				const fullInvitation = await db.invitation.findUnique({
					where: { id: invitation.id },
					include: {
						targetUser: {
							select: {
								id: true,
								name: true,
								email: true,
								username: true,
								image: true,
							},
						},
						user: {
							select: {
								id: true,
								name: true,
								email: true,
							},
						},
					},
				});

				if (!fullInvitation) {
					return c.json(
						{ error: "Invitation not found after creation" },
						500,
					);
				}

				const parsedMetadata = parseInvitationMetadata(
					fullInvitation.metadata as Prisma.JsonValue | null,
				);
				const sharePath = buildInvitationPath(fullInvitation.id);
				const effectiveEmail =
					parsedMetadata.originalEmail ??
					(isPlaceholderInvitationEmail(fullInvitation.email)
						? null
						: fullInvitation.email);

				return c.json({
					invitation: {
						id: fullInvitation.id,
						organizationId: fullInvitation.organizationId,
						role: fullInvitation.role,
						status: fullInvitation.status,
						email: effectiveEmail,
						expiresAt: fullInvitation.expiresAt,
						targetUserId: fullInvitation.targetUserId,
						targetUser: fullInvitation.targetUser,
						inviter: fullInvitation.user,
						metadata: parsedMetadata,
						linkType: parsedMetadata.linkType,
						notificationSent:
							parsedMetadata.notificationSent ??
							Boolean(targetUserId),
						sharePath,
						shareUrl: buildInvitationUrl(fullInvitation.id),
						createdAt: fullInvitation.createdAt,
						updatedAt: fullInvitation.updatedAt,
					},
				});
			} catch (error) {
				console.error("Error creating invitation:", error);
				return c.json({ error: "Failed to create invitation" }, 500);
			}
		},
	)
	.get(
		"/:slug/invitations",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		describeRoute({
			summary: "List organization invitations",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");
			const sessionUser = c.get("user");

			if (!sessionUser) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				const adminMember = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: sessionUser.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!adminMember) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				const invitations = await db.invitation.findMany({
					where: {
						organizationId: organization.id,
					},
					include: {
						targetUser: {
							select: {
								id: true,
								name: true,
								email: true,
								username: true,
								image: true,
							},
						},
						user: {
							select: {
								id: true,
								name: true,
								email: true,
							},
						},
					},
					orderBy: {
						createdAt: "desc",
					},
				});

				const referralRequests =
					await db.organizationInvitationRequest.findMany({
						where: {
							organizationId: organization.id,
							status: {
								in: ["PENDING", "APPLICATION_SUBMITTED"],
							},
						},
						include: {
							inviter: {
								select: {
									id: true,
									name: true,
									email: true,
								},
							},
							application: {
								include: {
									user: {
										select: {
											id: true,
											name: true,
											email: true,
											username: true,
										},
									},
								},
							},
						},
						orderBy: {
							createdAt: "desc",
						},
					});

				const result = invitations.map((invitation) => {
					const parsedMetadata = parseInvitationMetadata(
						invitation.metadata as Prisma.JsonValue | null,
					);
					const sharePath = buildInvitationPath(invitation.id);
					const effectiveEmail =
						parsedMetadata.originalEmail ??
						(isPlaceholderInvitationEmail(invitation.email)
							? null
							: invitation.email);

					return {
						id: invitation.id,
						organizationId: invitation.organizationId,
						role: invitation.role,
						status: invitation.status,
						email: effectiveEmail,
						expiresAt: invitation.expiresAt,
						targetUserId: invitation.targetUserId,
						targetUser: invitation.targetUser,
						inviter: invitation.user,
						metadata: parsedMetadata,
						linkType: parsedMetadata.linkType,
						notificationSent:
							parsedMetadata.notificationSent ?? false,
						sharePath,
						shareUrl: buildInvitationUrl(invitation.id),
						createdAt: invitation.createdAt,
						updatedAt: invitation.updatedAt,
					};
				});

				const referralResult = referralRequests.map((request) => ({
					id: request.id,
					code: request.code,
					status: request.status,
					inviteeName: request.inviteeName,
					invitationReason: request.invitationReason,
					eligibilityDetails: request.eligibilityDetails,
					inviter: request.inviter,
					application: request.application
						? {
								id: request.application.id,
								status: request.application.status,
								submittedAt: request.application.submittedAt,
								user: request.application.user
									? {
											id: request.application.user.id,
											name: request.application.user.name,
											email: request.application.user
												.email,
											username:
												request.application.user
													.username,
										}
									: null,
							}
						: null,
					createdAt: request.createdAt,
					updatedAt: request.updatedAt,
				}));

				return c.json({
					invitations: result,
					referralRequests: referralResult,
				});
			} catch (error) {
				console.error("Error fetching invitations:", error);
				return c.json({ error: "Failed to fetch invitations" }, 500);
			}
		},
	)
	.post(
		"/invitations/:invitationId/accept",
		authMiddleware,
		validator(
			"param",
			z.object({
				invitationId: z.string(),
			}),
		),
		describeRoute({
			summary:
				"Accept organization invitation with profile completeness guard",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { invitationId } = c.req.valid("param");
			const currentUser = c.get("user");

			if (!currentUser) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const invitationRecord = await db.invitation.findUnique({
					where: { id: invitationId },
					include: {
						organization: {
							select: {
								id: true,
								slug: true,
								name: true,
							},
						},
					},
				});

				if (!invitationRecord) {
					return c.json({ error: "邀请不存在" }, 404);
				}

				const clearPendingStateForUser = async () => {
					await db.user.updateMany({
						where: {
							id: currentUser.id,
							pendingInvitationId: invitationId,
						},
						data: { pendingInvitationId: null },
					});

					if (
						invitationRecord.metadata &&
						typeof invitationRecord.metadata === "object"
					) {
						const {
							pendingProfileUserId,
							pendingProfileMissing,
							...rest
						} = invitationRecord.metadata as Record<
							string,
							Prisma.JsonValue
						>;

						if (pendingProfileUserId === currentUser.id) {
							await db.invitation.update({
								where: { id: invitationId },
								data: {
									metadata:
										Object.keys(rest).length > 0
											? (rest as Prisma.JsonObject)
											: Prisma.JsonNull,
								},
							});
						}
					}
				};

				if (invitationRecord.status !== "pending") {
					await clearPendingStateForUser();
					return c.json({ error: "邀请已失效或已处理" }, 400);
				}

				if (new Date(invitationRecord.expiresAt) <= new Date()) {
					await clearPendingStateForUser();
					return c.json({ error: "邀请已过期" }, 400);
				}

				let invitationMetadata = parseInvitationMetadata(
					invitationRecord.metadata as Prisma.JsonValue | null,
				);
				const linkType = invitationMetadata.linkType
					? invitationMetadata.linkType
					: invitationRecord.targetUserId
						? "in-app"
						: "link";
				const shouldRestrictToRecipient =
					linkType === "in-app" || linkType === "email+in-app";
				// OR-2：按被邀邮箱锁定的邀请不可被他人 claim——只允许被邀
				// 邮箱本人或 org admin 推进，其余一律 403
				const isEmailBoundInvitation =
					linkType === "email" || linkType === "email+in-app";

				const normalizedCurrentUserEmail = currentUser.email
					? currentUser.email.trim().toLowerCase()
					: "";
				const normalizedInvitationEmail = invitationRecord.email
					? invitationRecord.email.trim().toLowerCase()
					: "";
				const emailMismatch =
					Boolean(normalizedCurrentUserEmail) &&
					Boolean(normalizedInvitationEmail) &&
					normalizedCurrentUserEmail !== normalizedInvitationEmail;

				// GAP-02 + OR-2：org admin 可代目标成员「通过」邀请；此前 403
				// 拦截后前端改走的 accept 请求头会话是 admin 自己，导致 admin 入组。
				// - in-app/email+in-app：targetUserId ≠ 当前会话用户
				// - email：invitation.email ≠ 当前会话用户 email（admin 代邮箱被邀人
				//   通过；此前误走 claim 改写 + better-auth 本人路径，产生 500 半提交）
				let actingForTarget = false;
				if (
					shouldRestrictToRecipient &&
					invitationRecord.targetUserId &&
					invitationRecord.targetUserId !== currentUser.id
				) {
					const adminMember = await db.member.findFirst({
						where: {
							organizationId: invitationRecord.organizationId,
							userId: currentUser.id,
							role: { in: ["owner", "admin"] },
						},
					});

					if (!adminMember) {
						return c.json(
							{
								error: "该邀请仅面向特定成员，您无法接受",
							},
							403,
						);
					}

					actingForTarget = true;
				} else if (
					!shouldRestrictToRecipient &&
					isEmailBoundInvitation &&
					emailMismatch
				) {
					const adminMember = await db.member.findFirst({
						where: {
							organizationId: invitationRecord.organizationId,
							userId: currentUser.id,
							role: { in: ["owner", "admin"] },
						},
					});

					if (!adminMember) {
						return c.json(
							{
								error: `该邀请面向邮箱 ${normalizedInvitationEmail}，请使用该邮箱登录后接受`,
							},
							403,
						);
					}

					actingForTarget = true;
				}

				// OR-2：代操作目标解析（提前到资料检查之前）——in-app 用
				// targetUserId；email 邀请按被邀邮箱反查用户；邮箱未注册则
				// 明确 400、邀请保持 pending 不烧毁
				let actingForTargetUserId: string | null = null;
				if (actingForTarget) {
					let resolvedUser: { id: string } | null = null;
					if (invitationRecord.targetUserId) {
						resolvedUser = await db.user.findUnique({
							where: { id: invitationRecord.targetUserId },
							select: { id: true },
						});
					} else if (
						normalizedInvitationEmail &&
						!isPlaceholderInvitationEmail(normalizedInvitationEmail)
					) {
						resolvedUser = await db.user.findUnique({
							where: { email: normalizedInvitationEmail },
							select: { id: true },
						});
					}

					if (!resolvedUser) {
						return invitationRecord.targetUserId
							? c.json({ error: "目标成员不存在" }, 404)
							: c.json(
									{
										error: `被邀邮箱 ${normalizedInvitationEmail} 尚未注册，请其注册后再通过邀请`,
									},
									400,
								);
					}

					actingForTargetUserId = resolvedUser.id;
				}

				const profileReviewUserId = actingForTarget
					? (actingForTargetUserId as string)
					: currentUser.id;
				const missingFields =
					await getMissingProfileFields(profileReviewUserId);

				if (missingFields.length > 0 && actingForTarget) {
					return c.json(
						{
							error: `目标成员资料不完整（${missingFields.join("、")}），请其完善资料后再通过邀请`,
						},
						400,
					);
				}

				if (missingFields.length > 0) {
					await db.user.update({
						where: { id: currentUser.id },
						data: { pendingInvitationId: invitationId },
					});

					const existingMetadata =
						(invitationRecord.metadata as Prisma.JsonObject | null) ??
						{};
					const updatedMetadata: Prisma.JsonObject = {
						...(existingMetadata as Record<
							string,
							Prisma.JsonValue
						>),
						pendingProfileUserId: currentUser.id,
						pendingProfileMissing: missingFields,
					};

					await db.invitation.update({
						where: { id: invitationId },
						data: { metadata: updatedMetadata },
					});

					return c.json({
						status: "needs_profile",
						missingFields,
					});
				}

				if (
					!shouldRestrictToRecipient &&
					!isEmailBoundInvitation &&
					(isPlaceholderInvitationEmail(invitationRecord.email) ||
						emailMismatch)
				) {
					if (!normalizedCurrentUserEmail) {
						return c.json(
							{
								error: "请先完善账号邮箱后再接受邀请",
							},
							400,
						);
					}

					const existingMetadata =
						(invitationRecord.metadata as Prisma.JsonObject | null) ??
						{};
					const metadataRecord = existingMetadata as Record<
						string,
						Prisma.JsonValue
					>;
					const hasOriginalEmail =
						Object.prototype.hasOwnProperty.call(
							metadataRecord,
							"originalEmail",
						);
					const updatedMetadata: Prisma.JsonObject = {
						...metadataRecord,
						...(!hasOriginalEmail &&
						!isPlaceholderInvitationEmail(invitationRecord.email) &&
						normalizedInvitationEmail
							? { originalEmail: normalizedInvitationEmail }
							: {}),
						claimedByUserId: currentUser.id,
						claimedEmail: normalizedCurrentUserEmail,
						claimedAt: new Date().toISOString(),
					};
					const shouldUpdateEmail =
						isPlaceholderInvitationEmail(invitationRecord.email) ||
						emailMismatch;

					await db.invitation.update({
						where: { id: invitationId },
						data: {
							...(shouldUpdateEmail
								? { email: normalizedCurrentUserEmail }
								: {}),
							metadata: updatedMetadata,
						},
					});

					if (shouldUpdateEmail) {
						invitationRecord.email = normalizedCurrentUserEmail;
					}
					invitationRecord.metadata = updatedMetadata;
					invitationMetadata =
						parseInvitationMetadata(updatedMetadata);
				}

				// OR-4（T-ORG-RUNTIME-01）：站内邀请被邀人本人接受。占位邮箱邀请交给
				// better-auth acceptInvitation 必 403（其强校验 invitation.email ===
				// session.user.email，站内邀请的 email 是占位地址，永不相等），且失败
				// 分支会误清 pendingInvitationId。与 GAP-02 代通过同理走自研事务：
				// invitation accepted + member 创建 + 清挂起引用 + 游客升级。
				const isSelfInAppAccept =
					!actingForTarget &&
					shouldRestrictToRecipient &&
					invitationRecord.targetUserId === currentUser.id &&
					isPlaceholderInvitationEmail(normalizedInvitationEmail);

				if (actingForTarget || isSelfInAppAccept) {
					// GAP-02：以目标成员身份落库（不走请求头会话的
					// acceptInvitation——那会把当前操作的 admin 入组）。
					// 与 better-auth organization 插件 accept 语义保持一致：
					// invitation 置 accepted + member 关系创建。
					// OR-2：目标已在上方解析（targetUserId 或按被邀邮箱反查）
					// OR-4：本人接受时目标就是当前会话用户
					const targetUserId = actingForTarget
						? (actingForTargetUserId as string)
						: currentUser.id;
					const targetUserBefore = await db.user.findUnique({
						where: { id: targetUserId },
						select: { membershipLevel: true },
					});

					if (!targetUserBefore) {
						return c.json({ error: "目标成员不存在" }, 404);
					}

					const promoteVisitor = shouldPromoteToMember(
						targetUserBefore.membershipLevel,
					);

					try {
						// OR-2：单事务保证「邀请 accepted ⇒ member 行存在」，
						// 消灭 P2002 半提交（邀请被置 accepted 但无 member 行）
						await db.$transaction([
							db.invitation.update({
								where: { id: invitationId },
								data: { status: "accepted" },
							}),
							db.member.create({
								data: {
									organizationId:
										invitationRecord.organizationId,
									userId: targetUserId,
									// DEF-ORG-006（B4）乙案 W4 加严：历史邀请
									// 记录可能携带非标准角色（如已废弃的
									// "core"），落库前归一——owner/admin/member
									// 三个合法值原样保留，其余一律按 member。
									role: normalizeInvitedMemberRole(
										invitationRecord.role,
									),
									createdAt: new Date(),
									invitedBy: invitationRecord.inviterId,
									invitationId,
								},
							}),
							db.user.update({
								where: { id: targetUserId },
								data: {
									pendingInvitationId: null,
									// 如果是游客，自动升级为成员
									...(promoteVisitor
										? { membershipLevel: "MEMBER" }
										: {}),
								},
							}),
						]);
					} catch (error) {
						if (
							error instanceof
								Prisma.PrismaClientKnownRequestError &&
							error.code === "P2002"
						) {
							// 目标用户已是组织成员：接受动作幂等，仅关闭邀请
							// 并清挂起引用
							await db.$transaction([
								db.invitation.update({
									where: { id: invitationId },
									data: { status: "accepted" },
								}),
								db.user.update({
									where: { id: targetUserId },
									data: {
										pendingInvitationId: null,
										...(promoteVisitor
											? { membershipLevel: "MEMBER" }
											: {}),
									},
								}),
							]);
						} else {
							throw error;
						}
					}
				} else {
					try {
						await (auth.api as any).acceptInvitation({
							headers: c.req.raw.headers,
							body: {
								invitationId,
							},
						});
					} catch (error) {
						if (error instanceof APIError) {
							const statusCode = error.statusCode ?? 400;
							const message =
								error.body?.error ||
								error.message ||
								"无法接受邀请";

							if (statusCode === 403 || statusCode === 404) {
								await clearPendingStateForUser();
							}

							return c.json(
								{ error: message },
								statusCode as any,
							);
						}

						throw error;
					}

					// 更新用户状态：清除待处理邀请，并自动升级为成员
					const userBeforeUpdate = await db.user.findUnique({
						where: { id: currentUser.id },
						select: { membershipLevel: true },
					});

					await db.user.update({
						where: { id: currentUser.id },
						data: {
							pendingInvitationId: null,
							// 如果是游客（含 membershipLevel 为 null 的新用户），自动升级为成员
							...(shouldPromoteToMember(
								userBeforeUpdate?.membershipLevel,
							)
								? { membershipLevel: "MEMBER" }
								: {}),
						},
					});

					const memberRecord = await db.member.findFirst({
						where: {
							organizationId: invitationRecord.organizationId,
							userId: currentUser.id,
						},
						select: {
							id: true,
							invitedBy: true,
							invitationId: true,
						},
					});

					if (memberRecord) {
						const updateData: Prisma.MemberUncheckedUpdateInput =
							{};

						if (
							!memberRecord.invitedBy &&
							invitationRecord.inviterId
						) {
							updateData.invitedBy = invitationRecord.inviterId;
						}

						if (!memberRecord.invitationId) {
							updateData.invitationId = invitationId;
						}

						if (Object.keys(updateData).length > 0) {
							await db.member.update({
								where: { id: memberRecord.id },
								data: updateData,
							});
						}
					}
				}

				const metadataValue =
					(invitationRecord.metadata as Prisma.JsonObject | null) ??
					null;
				let cleanedMetadata: Prisma.JsonObject | null = null;

				if (metadataValue && typeof metadataValue === "object") {
					const {
						pendingProfileUserId: _pendingProfileUserId,
						pendingProfileMissing: _pendingProfileMissing,
						...rest
					} = metadataValue as Record<string, Prisma.JsonValue>;
					cleanedMetadata = rest;
				}

				await db.invitation.update({
					where: { id: invitationId },
					data: {
						metadata:
							cleanedMetadata === null
								? Prisma.JsonNull
								: (cleanedMetadata as Prisma.InputJsonValue),
					},
				});

				return c.json({
					status: "accepted",
					organizationSlug: invitationRecord.organization.slug,
				});
			} catch (error) {
				console.error("Error accepting invitation:", error);
				return c.json({ error: "Failed to accept invitation" }, 500);
			}
		},
	)
	.post(
		"/invitations/:invitationId/reject",
		authMiddleware,
		validator(
			"param",
			z.object({
				invitationId: z.string(),
			}),
		),
		describeRoute({
			summary:
				"Reject organization invitation (org admin or target user)",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { invitationId } = c.req.valid("param");
			const currentUser = c.get("user");

			if (!currentUser) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const invitationRecord = await db.invitation.findUnique({
					where: { id: invitationId },
					include: {
						organization: {
							select: {
								id: true,
								slug: true,
								name: true,
							},
						},
					},
				});

				if (!invitationRecord) {
					return c.json({ error: "邀请不存在" }, 404);
				}

				// GAP-05：组织 admin 可拒绝邀请；被邀请目标本人也可拒绝自己的邀请。
				// OR-3：邮件邀请（无 targetUserId）的被邀人按 invitation.email
				// 匹配当前用户邮箱，否则被邀人永远 403 无法自拒
				const adminMember = await db.member.findFirst({
					where: {
						organizationId: invitationRecord.organizationId,
						userId: currentUser.id,
						role: { in: ["owner", "admin"] },
					},
				});
				const normalizedCurrentUserEmail = currentUser.email
					? currentUser.email.trim().toLowerCase()
					: "";
				const normalizedInvitationEmail = invitationRecord.email
					? invitationRecord.email.trim().toLowerCase()
					: "";
				const isTargetUser =
					invitationRecord.targetUserId === currentUser.id ||
					(Boolean(normalizedCurrentUserEmail) &&
						normalizedCurrentUserEmail ===
							normalizedInvitationEmail);

				if (!adminMember && !isTargetUser) {
					return c.json({ error: "Forbidden" }, 403);
				}

				if (invitationRecord.status !== "pending") {
					return c.json({ error: "邀请已失效或已处理" }, 400);
				}

				if (new Date(invitationRecord.expiresAt) <= new Date()) {
					return c.json({ error: "邀请已过期" }, 400);
				}

				await db.$transaction([
					db.invitation.update({
						where: { id: invitationId },
						data: { status: "rejected" },
					}),
					// 清掉目标用户挂起的待处理邀请引用（如有）
					db.user.updateMany({
						where: { pendingInvitationId: invitationId },
						data: { pendingInvitationId: null },
					}),
				]);

				return c.json({
					status: "rejected",
					organizationSlug: invitationRecord.organization.slug,
				});
			} catch (error) {
				console.error("Error rejecting invitation:", error);
				return c.json({ error: "Failed to reject invitation" }, 500);
			}
		},
	)
	.post(
		"/:slug/members/direct-add",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		describeRoute({
			summary: "Deprecated direct member addition endpoint",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			return c.json(
				{
					error: "Direct member addition is no longer supported. Please create an invitation instead.",
				},
				410,
			);
		},
	)
	.get(
		"/:id",
		optionalAuthMiddleware,
		validator(
			"param",
			z.object({
				id: z.string(),
			}),
		),
		describeRoute({
			summary: "Get organization by ID with members",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { id } = c.req.valid("param");

			const organization = await db.organization.findUnique({
				where: { id },
				include: {
					members: {
						include: {
							user: {
								select: {
									id: true,
									name: true,
									username: true,
									image: true,
									bio: true,
									userRoleString: true,
									currentWorkOn: true,
									skills: true,
									cpValue: true,
									createdAt: true,
									membershipLevel: true,
								},
							},
						},
						orderBy: {
							createdAt: "asc",
						},
					},
					events: {
						where: {
							status: "PUBLISHED",
							startTime: {
								gte: new Date(),
							},
						},
						orderBy: {
							startTime: "asc",
						},
						take: 5,
					},
					_count: {
						select: {
							members: true,
							events: true,
						},
					},
				},
			});

			if (!organization) {
				return c.json({ error: "Organization not found" }, 404);
			}

			// PV-ORG-001（T-ORG-V32-02 · P059）：私有组织对成员放行——
			// settings/general 以本端点回填表单，原 isPublic 一刀切 404 使
			// owner 打开设置即空表单且有保存覆写风险；语义与 GAP-06 by-slug
			// 一致（非成员/游客维持 404 不泄漏存在性）。公开组织行为不变。
			if (!organization.isPublic) {
				const viewer = c.get("user");
				const membership = viewer
					? await db.member.findFirst({
							where: {
								organizationId: organization.id,
								userId: viewer.id,
							},
							select: { id: true },
						})
					: null;

				if (!membership) {
					return c.json({ error: "Organization not found" }, 404);
				}
			}

			const organizationWithUrls = withLocalDisplayUrls(organization);
			return c.json({
				...organizationWithUrls,
				membersCount: organization._count.members,
				eventsCount: organization._count.events,
			});
		},
	)
	.put(
		"/:id",
		authMiddleware,
		validator("param", z.object({ id: z.string() })),
		validator("json", OrganizationUpdateSchema),
		describeRoute({
			summary: "Update organization information",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { id } = c.req.valid("param");
			const updateData = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Check if user is organization member with admin/owner role
				const userMember = await db.member.findFirst({
					where: {
						organizationId: id,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!userMember) {
					return c.json({ error: "Forbidden" }, 403);
				}

				const moderation = await validateOrganizationContent({
					name: updateData.name,
					summary: updateData.summary,
					description: updateData.description,
				});

				if (!moderation.isValid) {
					console.warn("Organization update moderation failed", {
						userId: user.id,
						organizationId: id,
						errors: moderation.errors,
						results: moderation.results,
					});

					return c.json(
						{
							error: "组织信息未通过内容审核",
							details: moderation.errors,
						},
						400,
					);
				}

				const imageFieldsForUpdate: Array<{
					value?: string;
					name: string;
					mode: "avatar" | "content";
				}> = [
					{
						value: updateData.logo ?? undefined,
						name: "organization_logo",
						mode: "avatar",
					},
					{
						value: updateData.coverImage ?? undefined,
						name: "organization_cover",
						mode: "content",
					},
					{
						value: updateData.audienceQrCode ?? undefined,
						name: "organization_audience_qrcode",
						mode: "content",
					},
					{
						value: updateData.memberQrCode ?? undefined,
						name: "organization_member_qrcode",
						mode: "content",
					},
				];

				for (const field of imageFieldsForUpdate) {
					if (field.value === undefined) continue;
					const moderation = await ensureImageSafe(
						field.value,
						field.mode,
						{
							skipIfEmpty: true,
						},
					);
					if (!moderation.isApproved) {
						console.warn(
							"Organization image moderation failed on update",
							{
								userId: user.id,
								organizationId: id,
								field: field.name,
								value: field.value,
								result: moderation.result,
							},
						);
						return c.json(
							{
								error:
									moderation.reason ?? "组织图片未通过审核",
							},
							400,
						);
					}
				}

				const organization = await db.organization.update({
					where: { id },
					data: updateData,
					include: {
						_count: {
							select: {
								members: true,
								events: true,
							},
						},
					},
				});

				const organizationWithUrls = withLocalDisplayUrls(organization);
				return c.json({
					...organizationWithUrls,
					membersCount: organization._count.members,
					eventsCount: organization._count.events,
				});
			} catch (error) {
				return c.json({ error: "Failed to update organization" }, 500);
			}
		},
	)
	.post(
		"/applications",
		authMiddleware,
		validator("json", OrganizationApplicationSchema),
		describeRoute({
			summary: "Submit organization application",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { organizationId, invitationRequestCode, inviterId } =
				c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// DEF-ORG-001（B2）：补组织存在性校验（此前缺失，不存在的
				// organizationId 会落到「邀请人必须是该社区成员」误导性 400）；
				// 只收紧不放宽，放行路径与 apply 页 OR-2/GAP-06 口径一致。
				const targetOrganization = await db.organization.findUnique({
					where: { id: organizationId },
					select: { id: true, isPublic: true },
				});

				if (!targetOrganization) {
					return c.json({ error: "组织不存在或未公开" }, 404);
				}

				// Check if user is already a member of this organization
				const existingMembership = await db.member.findFirst({
					where: {
						organizationId,
						userId: user.id,
					},
				});

				if (existingMembership) {
					return c.json(
						{ error: "Already a member of this organization" },
						400,
					);
				}

				// Check if there's already a pending application
				const existingApplication =
					await db.organizationApplication.findFirst({
						where: {
							organizationId,
							userId: user.id,
							status: "PENDING",
						},
					});

				if (existingApplication) {
					return c.json(
						{ error: "Application already submitted" },
						400,
					);
				}

				let invitationRequest: Awaited<
					ReturnType<
						typeof db.organizationInvitationRequest.findUnique
					>
				> = null;

				if (invitationRequestCode) {
					invitationRequest =
						await db.organizationInvitationRequest.findUnique({
							where: { code: invitationRequestCode },
						});

					if (
						!invitationRequest ||
						invitationRequest.organizationId !== organizationId
					) {
						return c.json({ error: "邀请码无效或已失效" }, 400);
					}

					if (invitationRequest.status !== "PENDING") {
						return c.json(
							{ error: "该邀请码已被使用或正在审核" },
							400,
						);
					}
				}

				const resolvedInviterId =
					invitationRequest?.inviterId ?? inviterId ?? null;

				if (!resolvedInviterId) {
					return c.json({ error: "请填写邀请人" }, 400);
				}

				if (resolvedInviterId === user.id) {
					return c.json({ error: "邀请人不能是自己" }, 400);
				}

				const inviterMembership = await db.member.findFirst({
					where: {
						organizationId,
						userId: resolvedInviterId,
					},
				});

				if (!inviterMembership) {
					return c.json({ error: "邀请人必须是该社区成员" }, 400);
				}

				const inviterProfile = await db.user.findUnique({
					where: { id: resolvedInviterId },
					select: {
						id: true,
						name: true,
						username: true,
						email: true,
					},
				});

				const applicantProfile = await db.user.findUnique({
					where: { id: user.id },
					select: {
						id: true,
						name: true,
						username: true,
						region: true,
						gender: true,
						phoneNumber: true,
						wechatId: true,
						email: true,
						bio: true,
						userRoleString: true,
						currentWorkOn: true,
						lifeStatus: true,
					},
				});

				if (!applicantProfile) {
					return c.json({ error: "User not found" }, 404);
				}

				const profileValidation =
					validateProfileForOrganizationApplication(applicantProfile);

				if (!profileValidation.isComplete) {
					return c.json(
						{
							error: `资料未完善，请先完善：${profileValidation.missingFields.join("、")}`,
							missingFields: profileValidation.missingFields,
						},
						400,
					);
				}

				const formatProfileValue = (value?: string | null) =>
					value && value.trim().length > 0 ? value.trim() : "未填写";

				const formatGenderLabel = (gender?: string | null) => {
					switch (gender) {
						case "MALE":
							return "男";
						case "FEMALE":
							return "女";
						case "OTHER":
							return "其他";
						case "NOT_SPECIFIED":
							return "不愿透露";
						default:
							return "未填写";
					}
				};

				const applicationReason = [
					`【邀请人】${
						inviterProfile
							? `${formatProfileValue(
									inviterProfile.name ||
										inviterProfile.username,
								)}${
									inviterProfile.username
										? ` (@${inviterProfile.username})`
										: ""
								}${
									inviterProfile.email
										? ` (${inviterProfile.email})`
										: ""
								}`
							: "未填写"
					}`,
					`【姓名】${formatProfileValue(applicantProfile.name)}`,
					`【用户名】${formatProfileValue(applicantProfile.username)}`,
					`【地区】${formatProfileValue(applicantProfile.region)}`,
					`【性别】${formatGenderLabel(applicantProfile.gender)}`,
					`【手机号】${formatProfileValue(applicantProfile.phoneNumber)}`,
					`【微信号】${formatProfileValue(applicantProfile.wechatId)}`,
					`【邮箱】${formatProfileValue(applicantProfile.email)}`,
					`【个人简介】${formatProfileValue(applicantProfile.bio)}`,
					`【主要角色】${formatProfileValue(applicantProfile.userRoleString)}`,
					`【当前在做】${formatProfileValue(applicantProfile.currentWorkOn)}`,
					`【当前状态】${formatProfileValue(applicantProfile.lifeStatus)}`,
				].join("\n\n");

				if (applicationReason.length > MAX_APPLICATION_REASON_LENGTH) {
					return c.json(
						{ error: "申请信息过长，请精简后再提交" },
						400,
					);
				}

				const reasonModeration =
					await validateOrganizationApplicationReason(
						applicationReason,
					);

				if (!reasonModeration.isValid) {
					console.warn("Organization application moderation failed", {
						userId: user.id,
						organizationId,
						reasonModeration,
					});

					return c.json(
						{
							error: "申请理由未通过内容审核",
							details: {
								reason:
									reasonModeration.error ?? "内容审核未通过",
							},
						},
						400,
					);
				}

				// Create new application
				const application = await db.organizationApplication.create({
					data: {
						organizationId,
						userId: user.id,
						inviterId: resolvedInviterId,
						reason: applicationReason,
						status: "PENDING",
						submittedAt: new Date(),
					},
					include: {
						organization: true,
						user: true,
					},
				});

				if (invitationRequest) {
					await db.organizationInvitationRequest.update({
						where: { id: invitationRequest.id },
						data: {
							status: "APPLICATION_SUBMITTED",
							applicationId: application.id,
						},
					});
				}

				// Send notification to organization admins
				try {
					const organization = application.organization;
					const admins = await db.member.findMany({
						where: {
							organizationId: organization.id,
							role: { in: ["owner", "admin"] },
						},
						include: {
							user: true,
						},
					});

					// Send notifications to organization admins using NotificationService
					const adminUserIds = admins.map((admin) => admin.user.id);
					await NotificationService.notifyOrganizationMemberApplication(
						organization.id,
						organization.name,
						adminUserIds,
						user.id,
						user.name || "未知用户",
						organization.slug,
					);

					// Also send email notifications directly (keeping existing email logic)
					for (const admin of admins) {
						if (admin.user?.email) {
							const emailSubject = `新的加入申请 - ${organization.name}`;
							await sendEmail({
								to: admin.user.email,
								subject: emailSubject,
								templateId: "organizationApplicationReceived",
								context: {
									organizationName: organization.name,
									applicantName: user.name || "Unknown User",
									applicantEmail: user.email,
									reason: application.reason,
									dashboardUrl: `${process.env.NEXT_PUBLIC_APP_URL}/orgs/${organization.slug}/settings/members`,
								},
							});
						}
					}
				} catch (emailError) {
					// Log email error but don't fail the application
					console.error("Failed to send notification:", emailError);
				}

				return c.json({
					message: "Application submitted successfully",
					application,
				});
			} catch (error) {
				console.error("Failed to submit application:", error);
				return c.json({ error: "Failed to submit application" }, 500);
			}
		},
	)
	.post(
		"/:id/join",
		// DEF-ORG-003（B3）：deprecated 墓碑端点补 authMiddleware。核实结论：
		// handler 内无会话自校验、也不落库（纯 302 指路 /applications），匿名
		// 调用无写入面；仍补登录门槛对齐同路由写端点口径——只收紧不放宽，
		// 已登录调用方行为不变，zod param/json 校验原有。
		authMiddleware,
		validator("param", z.object({ id: z.string() })),
		validator("json", z.object({ message: z.string().optional() })),
		describeRoute({
			summary:
				"Request to join organization (deprecated - use /applications)",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { id } = c.req.valid("param");
			const { message } = c.req.valid("json");

			// Redirect to new applications endpoint
			return c.json(
				{
					message:
						"Please use /api/organizations/applications endpoint instead",
					redirectTo: "/api/organizations/applications",
				},
				302,
			);
		},
	)
	// Admin endpoints for organization applications
	.get(
		"/:organizationId/applications",
		authMiddleware,
		validator(
			"param",
			z.object({
				organizationId: z.string(),
			}),
		),
		validator(
			"query",
			z.object({
				status: z.enum(["PENDING", "APPROVED", "REJECTED"]).optional(),
				page: z.coerce.number().min(1).default(1),
				limit: z.coerce.number().min(1).max(50).default(20),
			}),
		),
		describeRoute({
			summary: "Get organization applications (admin only)",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { organizationId } = c.req.valid("param");
			const { status, page, limit } = c.req.valid("query");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Check if user is organization admin or owner
				const userMember = await db.member.findFirst({
					where: {
						organizationId,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!userMember) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				const skip = (page - 1) * limit;
				const where: any = {
					organizationId,
				};

				if (status) {
					where.status = status;
				}

				const [applications, total] = await Promise.all([
					db.organizationApplication.findMany({
						where,
						include: {
							user: {
								select: {
									id: true,
									name: true,
									email: true,
									image: true,
									bio: true,
									username: true,
									githubUrl: true,
									phoneNumber: true,
									phoneNumberVerified: true,
									skills: true,
									wechatId: true,
									createdAt: true,
								},
							},
							organization: {
								select: {
									id: true,
									name: true,
									slug: true,
								},
							},
							inviter: {
								select: {
									id: true,
									name: true,
									email: true,
									username: true,
								},
							},
							invitationRequest: {
								include: {
									inviter: {
										select: {
											id: true,
											name: true,
											email: true,
										},
									},
								},
							},
						},
						orderBy: {
							submittedAt: "desc",
						},
						skip,
						take: limit,
					}),
					db.organizationApplication.count({ where }),
				]);

				return c.json({
					applications,
					pagination: {
						page,
						limit,
						total,
						totalPages: Math.ceil(total / limit),
					},
				});
			} catch (error) {
				console.error("Error fetching applications:", error);
				return c.json({ error: "Failed to fetch applications" }, 500);
			}
		},
	)
	.put(
		"/applications/:applicationId/review",
		authMiddleware,
		validator(
			"param",
			z.object({
				applicationId: z.string(),
			}),
		),
		validator(
			"json",
			z.object({
				status: z.enum(["APPROVED", "REJECTED"]),
				reviewNote: z.string().optional(),
			}),
		),
		describeRoute({
			summary: "Review organization application (admin only)",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { applicationId } = c.req.valid("param");
			const { status, reviewNote } = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Get the application first
				const application = await db.organizationApplication.findUnique(
					{
						where: { id: applicationId },
						include: {
							organization: true,
							user: true,
							invitationRequest: true,
						},
					},
				);

				if (!application) {
					return c.json({ error: "Application not found" }, 404);
				}

				// Check if user is organization admin or owner
				const userMember = await db.member.findFirst({
					where: {
						organizationId: application.organizationId,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!userMember) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				// VFY-ORG-12：已终态（APPROVED/REJECTED）申请不允许重复审核，
				// 与组织贡献 PATCH 的「已审核处理」400 口径对齐（原先重复审核仍 200）
				if (
					application.status === "APPROVED" ||
					application.status === "REJECTED"
				) {
					return c.json(
						{
							error: "该申请已审核处理，不能重复审核",
							currentStatus: application.status,
						},
						400,
					);
				}

				// Update the application
				// VFY-ORG-09 附带修复（RECHECK 新观察：全新申请审批 APPROVED 稳定 500）：
				// OrganizationApplication 有 @@unique([organizationId, userId, status])，
				// 同一用户在同一组织已有历史 APPROVED/REJECTED 记录时，把 PENDING 申请审成
				// 相同状态会撞唯一约束抛 P2002 → 500。先清掉同用户同组织同目标状态的
				// 历史重复申请行（约束本身不允许两者共存），再落本次审核状态
				let updatedApplication = application;
				try {
					const [, updated] = await db.$transaction([
						db.organizationApplication.deleteMany({
							where: {
								organizationId: application.organizationId,
								userId: application.userId,
								status,
								id: { not: applicationId },
							},
						}),
						db.organizationApplication.update({
							where: { id: applicationId },
							data: {
								status,
								reviewedAt: new Date(),
								reviewedBy: user.id,
								reviewNote,
							},
							// include 与上方 findUnique 对齐，保证两个查询 payload 形状一致
							include: {
								user: true,
								organization: true,
								invitationRequest: true,
							},
						}),
					]);
					updatedApplication = updated;
				} catch (error) {
					if (
						error instanceof Prisma.PrismaClientKnownRequestError &&
						error.code === "P2002"
					) {
						return c.json(
							{
								error: "该用户在组织下已存在同状态申请记录，无法重复审核",
							},
							409,
						);
					}
					throw error;
				}

				// If approved, add user as member
				if (status === "APPROVED") {
					try {
						await db.member.create({
							data: {
								organizationId: application.organizationId,
								userId: application.userId,
								role: "member",
								createdAt: new Date(),
								invitedBy:
									application.inviterId ??
									application.invitationRequest?.inviterId ??
									null,
							},
						});
					} catch (error) {
						if (
							error instanceof
								Prisma.PrismaClientKnownRequestError &&
							error.code === "P2002"
						) {
							// Already a member; allow the review action to be idempotent.
						} else {
							throw error;
						}
					}

					// VFY-ORG-09：审批通过后同步解除新用户「新朋友」身份
					// （membershipLevel 为 null 或 VISITOR 时升为 MEMBER）。
					// 原实现该路径完全没有升级逻辑，申请入会成功后仍是 VISITOR
					const applicant = await db.user.findUnique({
						where: { id: application.userId },
						select: { membershipLevel: true },
					});

					if (
						applicant &&
						shouldPromoteToMember(applicant.membershipLevel)
					) {
						await db.user.update({
							where: { id: application.userId },
							data: { membershipLevel: "MEMBER" },
						});
					}
				}

				if (application.invitationRequest) {
					await db.organizationInvitationRequest.update({
						where: { id: application.invitationRequest.id },
						data: {
							status:
								status === "APPROVED" ? "APPROVED" : "REJECTED",
						},
					});
				}

				// Send notification to applicant using NotificationService
				await NotificationService.notifyOrganizationApplicationResult(
					application.userId,
					application.organization.name,
					status === "APPROVED",
					application.organization.slug,
				);

				return c.json({
					message: "Application reviewed successfully",
					application: updatedApplication,
				});
			} catch (error) {
				console.error("Error reviewing application:", error);
				return c.json({ error: "Failed to review application" }, 500);
			}
		},
	)
	.post(
		// DEF-ORG-004（B3）：ApplicationStatus WITHDRAWN 的唯一生产者——
		// 此前枚举值无任何写入路径，申请人无法撤回申请，状态机缺撤回分支。
		// 口径：本人 + PENDING 才可撤；不收敛枚举、零 schema 迁移。
		"/applications/withdraw",
		authMiddleware,
		validator("json", z.object({ organizationId: z.string().min(1) })),
		describeRoute({
			summary: "Withdraw own pending organization application",
			tags: ["Organizations"],
		}),
		async (c) => {
			const { organizationId } = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// 查询即限定本人 + PENDING：不存在即无可撤回申请（不泄漏
				// 组织申请历史，组织存在性由 POST /applications 已校验口径
				// 把守，此处对未知 organizationId 同样落 404）
				const application = await db.organizationApplication.findFirst({
					where: {
						organizationId,
						userId: user.id,
						status: "PENDING",
					},
					include: {
						organization: true,
						invitationRequest: true,
					},
				});

				if (!application) {
					return c.json({ error: "没有可撤回的待审申请" }, 404);
				}

				const updated = await db.$transaction(async (tx) => {
					// @@unique([organizationId, userId, status])：同组织同用户
					// 可能已有历史 WITHDRAWN 行（VFY-ORG-09 同法），先清历史
					// 再落本次，避免撞唯一约束 P2002 → 500
					await tx.organizationApplication.deleteMany({
						where: {
							organizationId,
							userId: user.id,
							status: "WITHDRAWN",
							id: { not: application.id },
						},
					});

					const row = await tx.organizationApplication.update({
						where: { id: application.id },
						data: { status: "WITHDRAWN" },
						include: {
							organization: true,
							invitationRequest: true,
						},
					});

					if (application.invitationRequest) {
						// 邀请码链路回滚：APPLICATION_SUBMITTED 会把邀请码永久
						// 锁死（POST /applications 只认 PENDING），撤回后回到
						// PENDING 并解除关联，受邀人可用同一邀请码重新申请
						await tx.organizationInvitationRequest.update({
							where: { id: application.invitationRequest.id },
							data: { status: "PENDING", applicationId: null },
						});
					}

					return row;
				});

				return c.json({
					message: "申请已撤回",
					application: updated,
				});
			} catch (error) {
				console.error("Error withdrawing application:", error);
				return c.json({ error: "撤回申请失败，请稍后重试" }, 500);
			}
		},
	)
	.get(
		"/:slug/analytics",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		describeRoute({
			summary: "Get organization analytics data",
			tags: ["Organizations", "Analytics"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");

			try {
				// Get organization
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				// Get current user for permission check
				const user = c.get("user");
				if (!user) {
					return c.json({ error: "Unauthorized" }, 401);
				}

				// Check if user is organization admin
				const membership = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!membership) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				// Get analytics data
				const now = new Date();
				const twelveMonthsAgo = new Date();
				twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);

				const [
					totalMembers,
					memberGrowth,
					activeMembers,
					contributionStats,
					topContributors,
					eventStats,
				] = await Promise.all([
					// Total members
					db.member.count({
						where: { organizationId: organization.id },
					}),

					// Monthly member growth for past 12 months
					db.member.findMany({
						where: {
							organizationId: organization.id,
							createdAt: {
								gte: twelveMonthsAgo,
							},
						},
						select: {
							createdAt: true,
						},
						orderBy: {
							createdAt: "asc",
						},
					}),

					// Active members (contributed in last 90 days)
					db.user.count({
						where: {
							members: {
								some: {
									organizationId: organization.id,
								},
							},
							contributions: {
								some: {
									organizationId: organization.id,
									status: "APPROVED",
									createdAt: {
										gte: new Date(
											now.getTime() -
												90 * 24 * 60 * 60 * 1000,
										),
									},
								},
							},
						},
					}),

					// Contribution types
					db.contribution.groupBy({
						by: ["type"],
						where: {
							organizationId: organization.id,
							status: "APPROVED",
						},
						_sum: {
							cpValue: true,
						},
						_count: {
							id: true,
						},
					}),

					// Top contributors
					db.user.findMany({
						where: {
							members: {
								some: {
									organizationId: organization.id,
								},
							},
							contributions: {
								some: {
									organizationId: organization.id,
									status: "APPROVED",
								},
							},
						},
						select: {
							id: true,
							name: true,
							contributions: {
								where: {
									organizationId: organization.id,
									status: "APPROVED",
								},
								select: {
									cpValue: true,
								},
							},
						},
						take: 10,
					}),

					// Event statistics
					db.event.groupBy({
						by: ["status"],
						where: {
							organizationId: organization.id,
						},
						_count: {
							id: true,
						},
					}),
				]);

				// Process member growth data
				const memberGrowthByMonth = new Map<string, number>();
				memberGrowth.forEach((member) => {
					const month = member.createdAt.toLocaleDateString("zh-CN", {
						year: "numeric",
						month: "short",
					});
					memberGrowthByMonth.set(
						month,
						(memberGrowthByMonth.get(month) || 0) + 1,
					);
				});

				const memberGrowthData: { month: string; count: number }[] = [];
				const currentDate = new Date(twelveMonthsAgo);
				let cumulativeMembers = 0;

				while (currentDate <= now) {
					const month = currentDate.toLocaleDateString("zh-CN", {
						year: "numeric",
						month: "short",
					});
					cumulativeMembers += memberGrowthByMonth.get(month) || 0;
					memberGrowthData.push({
						month,
						count: cumulativeMembers,
					});
					currentDate.setMonth(currentDate.getMonth() + 1);
				}

				// Process contribution types
				const contributionTypes = contributionStats.map((stat) => ({
					type: stat.type,
					count: stat._count.id,
					cpValue: stat._sum.cpValue || 0,
				}));

				// Process top contributors
				const topContributorsList = topContributors
					.map((user) => ({
						name: user.name,
						cpValue: user.contributions.reduce(
							(sum, contrib) => sum + contrib.cpValue,
							0,
						),
					}))
					.filter((contributor) => contributor.cpValue > 0)
					.sort((a, b) => b.cpValue - a.cpValue)
					.slice(0, 10);

				// Calculate KPIs
				const totalContributionValue = contributionTypes.reduce(
					(sum, type) => sum + type.cpValue,
					0,
				);
				const activeMemberRate =
					totalMembers > 0 ? (activeMembers / totalMembers) * 100 : 0;

				// Calculate monthly growth rate
				const monthlyGrowthRate =
					memberGrowthData.length > 1
						? ((memberGrowthData[memberGrowthData.length - 1]
								.count -
								memberGrowthData[memberGrowthData.length - 2]
									.count) /
								Math.max(
									1,
									memberGrowthData[
										memberGrowthData.length - 2
									].count,
								)) *
							100
						: 0;

				// Get event participation data
				const eventParticipationData = await db.event.findMany({
					where: {
						organizationId: organization.id,
						startTime: {
							gte: twelveMonthsAgo,
						},
					},
					select: {
						startTime: true,
						_count: {
							select: {
								registrations: true,
							},
						},
						maxAttendees: true,
					},
				});

				// Calculate average event participation rate
				const avgEventParticipation =
					eventParticipationData.length > 0
						? eventParticipationData.reduce((sum, event) => {
								const rate =
									event.maxAttendees && event.maxAttendees > 0
										? (event._count.registrations /
												event.maxAttendees) *
											100
										: 0;
								return sum + rate;
							}, 0) / eventParticipationData.length
						: 0;

				const eventParticipationByMonth = new Map<
					string,
					{ events: number; participants: number }
				>();
				eventParticipationData.forEach((event) => {
					const month = event.startTime.toLocaleDateString("zh-CN", {
						year: "numeric",
						month: "short",
					});
					if (!eventParticipationByMonth.has(month)) {
						eventParticipationByMonth.set(month, {
							events: 0,
							participants: 0,
						});
					}
					const data = eventParticipationByMonth.get(month)!;
					data.events += 1;
					data.participants += event._count.registrations;
				});

				const eventParticipationDataFormatted = Array.from(
					eventParticipationByMonth.entries(),
				).map(([month, data]) => ({
					month,
					events: data.events,
					participants: data.participants,
				}));

				const analytics = {
					memberGrowth: memberGrowthData,
					eventParticipation: eventParticipationDataFormatted,
					contributionTypes,
					memberActivity: memberGrowthData, // Simplified for now
					topContributors: topContributorsList,
					kpis: {
						totalMembers,
						monthlyGrowthRate:
							Math.round(monthlyGrowthRate * 100) / 100,
						avgEventParticipation:
							Math.round(avgEventParticipation * 100) / 100,
						totalContributionValue,
						activeMemberRate:
							Math.round(activeMemberRate * 100) / 100,
					},
				};

				return c.json({ analytics });
			} catch (error) {
				console.error("Failed to fetch organization analytics:", error);
				return c.json({ error: "Failed to fetch analytics" }, 500);
			}
		},
	)
	.get(
		"/:slug/contributions",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		validator(
			"query",
			z.object({
				status: z
					.enum(["PENDING", "APPROVED", "REJECTED", "REVISED"])
					.optional(),
				limit: z.coerce.number().min(1).max(200).optional(),
				offset: z.coerce.number().min(0).optional(),
			}),
		),
		describeRoute({
			summary: "List organization contributions (org admin only)",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");
			const { status, limit, offset } = c.req.valid("query");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				const membership = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!membership) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				const contributions = await getOrganizationContributions(
					organization.id,
					{
						status: status
							? (status as ContributionStatus)
							: undefined,
						limit,
						offset,
					},
				);

				// GAP-01：P053 管理页 DTO 已定型（title/requestedCpValue 等），
				// 服务端做形状适配，前端渲染与视觉不变
				return c.json({
					contributions: contributions.map((item) => ({
						id: item.id,
						userId: item.userId,
						userName: item.user.name,
						userEmail: item.user.email,
						type: item.type,
						title: item.category,
						description: item.description,
						requestedCpValue: item.cpValue,
						approvedCpValue:
							item.status === ContributionStatus.APPROVED
								? item.cpValue
								: undefined,
						// VFY-ORG-13：状态值对齐平台大写口径（原 toLowerCase 返回 "pending"）
						status: item.status,
						submittedAt: item.createdAt,
						reviewedAt: item.reviewedAt,
						evidenceUrl: item.evidence ?? undefined,
						reviewComment: item.reviewNote ?? undefined,
					})),
				});
			} catch (error) {
				console.error(
					"Failed to fetch organization contributions:",
					error,
				);
				return c.json({ error: "Failed to fetch contributions" }, 500);
			}
		},
	)
	.patch(
		"/:slug/contributions/:contributionId",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
				contributionId: z.string(),
			}),
		),
		validator(
			"json",
			z.object({
				action: z.enum(["approve", "reject"]),
				approvedCpValue: z.number().min(0).optional(),
				comment: z.string().optional(),
			}),
		),
		describeRoute({
			summary: "Review organization contribution (org admin only)",
			tags: ["Organizations", "Admin"],
		}),
		async (c) => {
			const { slug, contributionId } = c.req.valid("param");
			const { action, approvedCpValue, comment } = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				const organization = await db.organization.findUnique({
					where: { slug },
					select: { id: true, name: true, slug: true },
				});

				if (!organization) {
					return c.json({ error: "Organization not found" }, 404);
				}

				const membership = await db.member.findFirst({
					where: {
						organizationId: organization.id,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
				});

				if (!membership) {
					return c.json({ error: "Forbidden - not an admin" }, 403);
				}

				const contribution = await db.contribution.findUnique({
					where: { id: contributionId },
				});

				if (
					!contribution ||
					contribution.organizationId !== organization.id
				) {
					return c.json({ error: "Contribution not found" }, 404);
				}

				if (contribution.status !== ContributionStatus.PENDING) {
					return c.json({ error: "该贡献已审核处理" }, 400);
				}

				const targetStatus =
					action === "approve"
						? ContributionStatus.APPROVED
						: ContributionStatus.REJECTED;

				// 批准且指定了最终贡献点时先落 cpValue（schema 无独立 awardedCp，
				// 批准态 cpValue 即最终值），再走既有 review 逻辑（写审核人/时间，
				// APPROVED 时内部会按最终值重算用户 CP 汇总）
				if (
					targetStatus === ContributionStatus.APPROVED &&
					typeof approvedCpValue === "number" &&
					Math.round(approvedCpValue) !== contribution.cpValue
				) {
					await db.contribution.update({
						where: { id: contributionId },
						data: { cpValue: Math.round(approvedCpValue) },
					});
				}

				const reviewed = await reviewContribution(
					contributionId,
					targetStatus,
					user.id,
					comment,
				);

				return c.json({
					message:
						targetStatus === ContributionStatus.APPROVED
							? "已批准该贡献"
							: "已拒绝该贡献",
					contribution: {
						id: reviewed.id,
						userId: reviewed.userId,
						userName: reviewed.user.name,
						userEmail: reviewed.user.email,
						type: reviewed.type,
						title: reviewed.category,
						description: reviewed.description,
						requestedCpValue: reviewed.cpValue,
						approvedCpValue:
							reviewed.status === ContributionStatus.APPROVED
								? reviewed.cpValue
								: undefined,
						status: reviewed.status.toLowerCase(),
						submittedAt: reviewed.createdAt,
						reviewedAt: reviewed.reviewedAt,
						evidenceUrl: reviewed.evidence ?? undefined,
						reviewComment: reviewed.reviewNote ?? undefined,
					},
				});
			} catch (error) {
				console.error(
					"Error reviewing organization contribution:",
					error,
				);
				return c.json({ error: "Failed to review contribution" }, 500);
			}
		},
	)
	.post(
		"/:slug/send-message",
		authMiddleware,
		validator(
			"param",
			z.object({
				slug: z.string(),
			}),
		),
		validator(
			"json",
			z.object({
				type: z.enum(["EMAIL", "SMS"]),
				subject: z.string().min(1, "主题不能为空"),
				content: z.string().min(1, "内容不能为空"),
				memberIds: z.array(z.string()).optional(),
			}),
		),
		describeRoute({
			summary: "Send bulk message to organization members",
			tags: ["Organizations", "Communications"],
		}),
		async (c) => {
			const { slug } = c.req.valid("param");
			const { type, subject, content, memberIds } = c.req.valid("json");
			const user = c.get("user");

			if (!user) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Get organization with members
				const organization = await db.organization.findUnique({
					where: { slug },
					include: {
						members: {
							include: {
								user: {
									select: {
										id: true,
										name: true,
										email: true,
										phoneNumber: true,
									},
								},
							},
						},
					},
				});

				if (!organization) {
					return c.json({ error: "组织不存在" }, 404);
				}

				// Check if user is organization admin or owner
				const userMember = organization.members.find(
					(member) =>
						member.userId === user.id &&
						["owner", "admin"].includes(member.role),
				);

				if (!userMember) {
					return c.json({ error: "权限不足" }, 403);
				}

				// Get target members
				let targetMembers = organization.members.map((member) => ({
					recordId: member.id,
					recipientEmail: member.user?.email || undefined,
					recipientPhone: member.user?.phoneNumber || undefined,
					recipientName: member.user?.name || "未知用户",
				}));

				// Filter by specific member IDs if provided
				if (memberIds && memberIds.length > 0) {
					targetMembers = targetMembers.filter((member) =>
						memberIds.includes(member.recordId),
					);
				}

				if (targetMembers.length === 0) {
					return c.json({ error: "没有找到目标成员" }, 400);
				}

				// Filter members with valid contact info
				const validMembers = targetMembers.filter((member) => {
					if (type === "EMAIL") {
						return member.recipientEmail;
					}
					if (type === "SMS") {
						return member.recipientPhone;
					}
					return false;
				});

				if (validMembers.length === 0) {
					const missingField =
						type === "EMAIL" ? "邮箱地址" : "手机号";
					return c.json(
						{ error: `所有目标成员都没有${missingField}信息` },
						400,
					);
				}

				// Send messages using BatchCommunicationService
				const result = await BatchCommunicationService.sendBatch({
					type: type as CommunicationType,
					records: validMembers,
					subject,
					content,
				});

				return c.json({
					success: true,
					message: "消息发送完成",
					totalCount: validMembers.length,
					successCount: result.summary.success,
					failedCount: result.summary.failed,
					results: result.results,
				});
			} catch (error) {
				console.error("Error sending message:", error);
				return c.json(
					{
						error:
							error instanceof Error ? error.message : "发送失败",
					},
					500,
				);
			}
		},
	)
	.post(
		"/member-invitations",
		authMiddleware,
		validator(
			"json",
			z.object({
				organizationId: z.string(),
			}),
		),
		describeRoute({
			summary: "Create member invitation link",
			tags: ["Organizations", "Members"],
		}),
		async (c) => {
			const { organizationId } = c.req.valid("json");
			const currentUser = c.get("user");

			if (!currentUser) {
				return c.json({ error: "Unauthorized" }, 401);
			}

			try {
				// Check if user is a member of the organization
				const membership = await db.member.findFirst({
					where: {
						organizationId,
						userId: currentUser.id,
					},
					include: {
						organization: {
							select: {
								id: true,
								name: true,
								slug: true,
							},
						},
					},
				});

				if (!membership) {
					return c.json({ error: "只有组织成员才能邀请新成员" }, 403);
				}

				const organization = membership.organization;
				if (!organization) {
					return c.json(
						{ error: "Organization information not found" },
						404,
					);
				}
				const invitationPath = `/orgs/${organization.slug}/apply?inviteby=${encodeURIComponent(
					currentUser.id,
				)}`;
				const invitationUrl = `${getBaseUrl()}${invitationPath}`;

				return c.json({
					success: true,
					mode: "apply",
					invitationUrl,
					invitationPath,
				});
			} catch (error) {
				console.error("Error creating member invitation:", error);
				if (error instanceof APIError) {
					const status =
						typeof error.statusCode === "number"
							? error.statusCode
							: typeof error.status === "number"
								? error.status
								: 500;
					return c.json(
						{
							error:
								error.message ||
								"您没有权限为该组织创建邀请链接",
						},
						status as any,
					);
				}

				return c.json({ error: "Failed to create invitation" }, 500);
			}
		},
	);

export const organizationsRouterExtended = organizationsRouter.get(
	"/invitation-requests/:code",
	authMiddleware,
	validator(
		"param",
		z.object({
			code: z.string().min(8).max(32),
		}),
	),
	describeRoute({
		summary: "Get referral invitation details by code",
		tags: ["Organizations", "Members"],
	}),
	async (c) => {
		const { code } = c.req.valid("param");
		const user = c.get("user");

		if (!user) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		try {
			const request = await db.organizationInvitationRequest.findUnique({
				where: { code },
				include: {
					inviter: {
						select: {
							id: true,
							name: true,
							email: true,
						},
					},
					organization: {
						select: {
							id: true,
							name: true,
							slug: true,
						},
					},
					application: {
						select: {
							id: true,
							status: true,
							userId: true,
						},
					},
				},
			});

			if (!request) {
				return c.json({ error: "邀请链接无效或已过期" }, 404);
			}

			// T-ORG-RUNTIME-06：补齐关系校验。该端点唯一消费方是申请表单预填
			// （OrganizationApplicationForm 仅读取 request.inviter.id/name），
			// 而被邀请人在提交申请前无法从服务端识别（表无 invitee 身份字段，
			// applications POST 对 code 也只校验有效性），code 本身就是发给
			// 被邀请人的凭据。因此持有效 code 的登录用户仍可读取预填所需的
			// 最小字段，但推荐内容与联系方式（inviteeName / invitationReason /
			// eligibilityDetails / inviter.email / applicationStatus）仅对
			// 关系方返回：inviter 本人、目标组织 owner/admin、已关联申请的
			// 被邀请人，堵住任意登录用户越权读取他人推荐申请详情。
			const isInviter = request.inviterId === user.id;
			const isLinkedInvitee = request.application?.userId === user.id;

			let isOrgManager = false;
			if (!isInviter && !isLinkedInvitee) {
				const membership = await db.member.findFirst({
					where: {
						organizationId: request.organizationId,
						userId: user.id,
						role: { in: ["owner", "admin"] },
					},
					select: { id: true },
				});
				isOrgManager = Boolean(membership);
			}

			if (!isInviter && !isLinkedInvitee && !isOrgManager) {
				return c.json({
					request: {
						id: request.id,
						code: request.code,
						status: request.status,
						organization: request.organization,
						inviter: request.inviter
							? {
									id: request.inviter.id,
									name: request.inviter.name,
								}
							: null,
					},
				});
			}

			return c.json({
				request: {
					id: request.id,
					code: request.code,
					status: request.status,
					inviteeName: request.inviteeName,
					invitationReason: request.invitationReason,
					eligibilityDetails: request.eligibilityDetails,
					organization: request.organization,
					inviter: request.inviter,
					applicationId: request.applicationId,
					applicationStatus: request.application?.status ?? null,
				},
			});
		} catch (error) {
			console.error("Error fetching invitation request:", error);
			return c.json({ error: "Failed to fetch invitation request" }, 500);
		}
	},
);
