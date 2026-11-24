import { NotificationService } from "@/features/notifications/service";
import {
	countAllOrganizations,
	db,
	getOrganizationById,
	getOrganizations,
} from "@community/lib-server/database";
import { logAdminAction } from "@community/lib-server/database/prisma/queries/admin";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { type ApplicationStatus, Prisma } from "@prisma/client";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import { validator } from "hono-openapi/zod";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { adminMiddleware } from "../../middleware/admin";
import { restoreLocalPublicUrl } from "../../storage/local-storage";

// local driver 消费侧还原（T-ADMIN-E2E-S3-01）：withOrganizationPublicUrls
//（packages 红线）把 mock 相对路径 logo 拼上 COS fallback 域名成死链，出域前还原。
// 与 withOrganizationPublicUrls 同一批四个 URL 字段，语义见 restoreLocalPublicUrl。
const restoreOrganizationLocalPublicUrls = <T extends Record<string, any>>(
	organization: T,
): T => ({
	...organization,
	logo: restoreLocalPublicUrl(organization.logo),
	coverImage: restoreLocalPublicUrl(organization.coverImage),
	audienceQrCode: restoreLocalPublicUrl(organization.audienceQrCode),
	memberQrCode: restoreLocalPublicUrl(organization.memberQrCode),
});

// 与 organizations/router.ts 同口径：申请通过后 VISITOR（含 null）升 MEMBER
const shouldPromoteToMember = (membershipLevel: string | null | undefined) =>
	membershipLevel === null || membershipLevel === "VISITOR";

export const organizationRouter = new Hono()
	.basePath("/organizations")
	.use(adminMiddleware)
	.get(
		"/",
		validator(
			"query",
			z.object({
				query: z.string().optional(),
				// ADMIN-04（工单 T-ADMIN-FIX-02）：非法分页参数 400，不再 transform(Number) 产 NaN 落 500
				limit: z.coerce.number().int().min(0).default(10),
				offset: z.coerce.number().int().min(0).default(0),
			}),
		),
		describeRoute({
			summary: "Get all organizations",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			if (!hasPermission(user, AdminPermission.VIEW_ORGANIZATIONS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { query, limit, offset } = c.req.valid("query");

			const organizations = await getOrganizations({
				limit,
				offset,
				query,
			});

			const total = await countAllOrganizations({ query });

			return c.json({
				organizations: organizations.map(
					restoreOrganizationLocalPublicUrls,
				),
				total,
			});
		},
	)
	// AD-04（工单 T-ADMIN-RUNTIME-01 票C）：平台级组织申请审批。
	// 根因：唯一审批端点 organizations/router.ts PUT /applications/:id/review 要求
	// 审批人必须是该组织 owner/admin 成员，平台管理员（super_admin）无法触达任何
	// PENDING 申请，后台也没有申请列表入口——组织申请审批对平台管理员完全不可达。
	// 本组端点挂 adminRouter（/api/admin/organizations/*），仅 MANAGE_ORGANIZATIONS
	//（ROLE_PERMISSIONS 中仅 super_admin）可访问；写库字段/副作用与组织自治版逐一对齐
	//（status/reviewedAt/reviewedBy/reviewNote + APPROVED 建成员 + VISITOR 升
	// MEMBER + 邀请请求同步 + 申请人通知），另补 admin_log 审计（票 B approve_contribution 命名风格）。
	// 注意必须注册在 .get("/:id") 之前，否则 /applications 会被 :id 参数路由吞掉。
	.get(
		"/applications",
		validator(
			"query",
			z.object({
				status: z
					.enum(["PENDING", "APPROVED", "REJECTED", "ALL"])
					.default("PENDING"),
				limit: z.coerce.number().int().min(0).default(20),
				offset: z.coerce.number().int().min(0).default(0),
			}),
		),
		describeRoute({
			summary: "Get all organization applications (platform admin only)",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			if (!hasPermission(user, AdminPermission.MANAGE_ORGANIZATIONS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { status, limit, offset } = c.req.valid("query");

			const where: Prisma.OrganizationApplicationWhereInput =
				status === "ALL" ? {} : { status: status as ApplicationStatus };

			const [applications, total] = await Promise.all([
				db.organizationApplication.findMany({
					where,
					orderBy: { submittedAt: "desc" },
					take: limit,
					skip: offset,
					include: {
						user: {
							select: {
								id: true,
								name: true,
								email: true,
								image: true,
							},
						},
						organization: {
							select: {
								id: true,
								name: true,
								slug: true,
								logo: true,
							},
						},
					},
				}),
				db.organizationApplication.count({ where }),
			]);

			return c.json({
				applications,
				total,
				limit,
				offset,
			});
		},
	)
	.post(
		"/applications/:applicationId/review",
		validator(
			"param",
			z.object({
				applicationId: z.string(),
			}),
		),
		validator(
			"json",
			z.object({
				action: z.enum(["approve", "reject"]),
				reviewNote: z.string().optional(),
			}),
		),
		describeRoute({
			summary: "Review an organization application (platform admin only)",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			if (!hasPermission(user, AdminPermission.MANAGE_ORGANIZATIONS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { applicationId } = c.req.valid("param");
			const { action, reviewNote } = c.req.valid("json");
			const status: ApplicationStatus =
				action === "approve" ? "APPROVED" : "REJECTED";

			const application = await db.organizationApplication.findUnique({
				where: { id: applicationId },
				include: {
					organization: true,
					user: true,
					invitationRequest: true,
				},
			});

			if (!application) {
				throw new HTTPException(404, {
					message: "Application not found",
				});
			}

			// 幂等保护：已终态（APPROVED/REJECTED）不允许重复审核
			if (
				application.status === "APPROVED" ||
				application.status === "REJECTED"
			) {
				return c.json(
					{
						error: "Application already reviewed",
						currentStatus: application.status,
					},
					400,
				);
			}

			// 与组织自治版同口径：@@unique([organizationId, userId, status]) 下，
			// 同用户同组织已有同目标状态历史记录时先清理旧行再落本次审核状态，
			// 避免撞唯一约束 P2002 → 500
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
						include: {
							user: {
								select: {
									id: true,
									name: true,
									email: true,
									image: true,
								},
							},
							organization: {
								select: {
									id: true,
									name: true,
									slug: true,
									logo: true,
								},
							},
						},
					}),
				]);

				// APPROVED 副作用与组织自治版逐一对齐：
				// 1) 申请人入会（role=member，已在组织中则幂等跳过）
				if (action === "approve") {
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
							// 已是成员；审批保持幂等
						} else {
							throw error;
						}
					}

					// 2) 新朋友（VISITOR/null）升 MEMBER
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

				// 3) 关联邀请请求状态同步（approve → APPROVED / reject → REJECTED）
				if (application.invitationRequest) {
					await db.organizationInvitationRequest.update({
						where: { id: application.invitationRequest.id },
						data: {
							status:
								action === "approve" ? "APPROVED" : "REJECTED",
						},
					});
				}

				// 4) 通知申请人审批结果
				await NotificationService.notifyOrganizationApplicationResult(
					application.userId,
					application.organization.name,
					action === "approve",
					application.organization.slug,
				);

				// 5) 平台级审计日志（组织自治版无此步；命名对齐票 B approve_contribution 风格）
				await logAdminAction({
					adminId: user.id,
					action:
						action === "approve"
							? "approve_organization_application"
							: "reject_organization_application",
					targetType: "organization_application",
					targetId: applicationId,
					details: {
						applicationId,
						organizationId: application.organizationId,
						userId: application.userId,
						action,
						note: reviewNote ?? null,
					},
				});

				return c.json({
					message: "Application reviewed successfully",
					application: updated,
				});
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
		},
	)
	.get("/:id", async (c) => {
		const user = c.get("user");

		if (!hasPermission(user, AdminPermission.VIEW_ORGANIZATIONS)) {
			throw new HTTPException(403, {
				message: "Insufficient permissions",
			});
		}

		const id = c.req.param("id");

		const organization = await getOrganizationById(id);

		if (!organization) {
			throw new HTTPException(404);
		}

		return c.json(restoreOrganizationLocalPublicUrls(organization));
	})
	// AD-06（工单 T-ADMIN-IMPL-03）：组织平台级改名（断点 D-8）。
	// 根因：唯一改名入口 better-auth organization.update（organizations/lib/api.ts
	// useUpdateOrganizationMutation）要求调用者是该组织 owner/admin 成员，
	// 平台管理员非任何组织成员必失败 → 改名对本库全部管理员 100% 不可达。
	// 挂 adminRouter（/api/admin/organizations/*），MANAGE_ORGANIZATIONS
	//（ROLE_PERMISSIONS 中仅 super_admin；legacy 'admin' 经 hasPermission
	// 映射 super_admin 全集，行为如实记录不改权限）；Prisma 直写 name/slug，
	// slug 撞唯一约束 P2002 → 409；审计 logAdminAction（命名对齐
	// approve_organization_application 风格 → update_organization）。
	.put(
		"/:id",
		validator(
			"param",
			z.object({
				id: z.string(),
			}),
		),
		validator(
			"json",
			z
				.object({
					name: z.string().min(1).max(100).optional(),
					slug: z
						.string()
						.regex(
							/^[a-z0-9-]+$/,
							"slug 仅允许小写字母、数字与连字符",
						)
						.min(1)
						.max(64)
						.optional(),
				})
				.refine(
					(data) =>
						data.name !== undefined || data.slug !== undefined,
					{ message: "name 与 slug 至少提供一项" },
				),
		),
		describeRoute({
			summary: "Update an organization (platform admin only)",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			if (!hasPermission(user, AdminPermission.MANAGE_ORGANIZATIONS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { id } = c.req.valid("param");
			const { name, slug } = c.req.valid("json");

			const organization = await db.organization.findUnique({
				where: { id },
			});

			if (!organization) {
				throw new HTTPException(404, {
					message: "Organization not found",
				});
			}

			try {
				const updated = await db.organization.update({
					where: { id },
					data: {
						...(name === undefined ? {} : { name }),
						...(slug === undefined ? {} : { slug }),
					},
				});

				await logAdminAction({
					adminId: user.id,
					action: "update_organization",
					targetType: "organization",
					targetId: id,
					details: {
						organizationId: id,
						previousName: organization.name,
						previousSlug: organization.slug,
						name: name ?? null,
						slug: slug ?? null,
					},
				});

				return c.json({
					message: "Organization updated",
					organization: restoreOrganizationLocalPublicUrls(updated),
				});
			} catch (error) {
				if (
					error instanceof Prisma.PrismaClientKnownRequestError &&
					error.code === "P2002"
				) {
					return c.json(
						{
							error: "slug 已被占用",
						},
						409,
					);
				}
				throw error;
			}
		},
	)
	// AD-06（工单 T-ADMIN-IMPL-03）：组织平台级删除（断点 D-8），防级联意外。
	// 根因：唯一删除入口 better-auth organization.delete 要求调用者是该组织
	// owner，平台管理员非成员必失败 → 删除对本库全部管理员 100% 不可达。
	// 安全口径：先统计 Organization model 在 schema.prisma 声明的全部 17 条
	// 关系面引用计数（member/event/contribution/communityTask/emailCampaign/
	// organizationApplication/organizationInvitationRequest/eventSeries/
	// functionalRole/roleAssignment/eventTemplate/award/website/
	// eventHostSubscription + invitation/purchase/aiChat），有任何引用 →
	// 409 带各表计数，绝不静默级联删除业务数据（级联删除语义需主 Agent
	// schema 票裁决）；仅零引用才放行 db.organization.delete + 审计
	// delete_organization。
	.delete(
		"/:id",
		validator(
			"param",
			z.object({
				id: z.string(),
			}),
		),
		describeRoute({
			summary:
				"Delete an organization with zero references (platform admin only)",
			tags: ["Administration"],
		}),
		async (c) => {
			const user = c.get("user");

			if (!hasPermission(user, AdminPermission.MANAGE_ORGANIZATIONS)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions",
				});
			}

			const { id } = c.req.valid("param");

			const organization = await db.organization.findUnique({
				where: { id },
			});

			if (!organization) {
				throw new HTTPException(404, {
					message: "Organization not found",
				});
			}

			const [
				memberCount,
				eventCount,
				contributionCount,
				communityTaskCount,
				emailCampaignCount,
				organizationApplicationCount,
				organizationInvitationRequestCount,
				eventSeriesCount,
				functionalRoleCount,
				roleAssignmentCount,
				eventTemplateCount,
				awardCount,
				websiteCount,
				eventHostSubscriptionCount,
				invitationCount,
				purchaseCount,
				aiChatCount,
			] = await Promise.all([
				db.member.count({ where: { organizationId: id } }),
				db.event.count({ where: { organizationId: id } }),
				db.contribution.count({ where: { organizationId: id } }),
				db.communityTask.count({ where: { organizationId: id } }),
				db.emailCampaign.count({ where: { organizationId: id } }),
				db.organizationApplication.count({
					where: { organizationId: id },
				}),
				db.organizationInvitationRequest.count({
					where: { organizationId: id },
				}),
				db.eventSeries.count({ where: { organizationId: id } }),
				db.functionalRole.count({ where: { organizationId: id } }),
				db.roleAssignment.count({ where: { organizationId: id } }),
				db.eventTemplate.count({ where: { organizationId: id } }),
				db.award.count({ where: { organizationId: id } }),
				db.website.count({ where: { organizationId: id } }),
				db.eventHostSubscription.count({
					where: { organizationId: id },
				}),
				db.invitation.count({ where: { organizationId: id } }),
				db.purchase.count({ where: { organizationId: id } }),
				db.aiChat.count({ where: { organizationId: id } }),
			]);

			// schema.prisma Organization model 关系面全量（顺序与上面计数一一对应）
			const references = [
				{ key: "member", label: "成员", count: memberCount },
				{ key: "event", label: "活动", count: eventCount },
				{
					key: "contribution",
					label: "贡献",
					count: contributionCount,
				},
				{
					key: "community_task",
					label: "任务",
					count: communityTaskCount,
				},
				{
					key: "email_campaign",
					label: "邮件活动",
					count: emailCampaignCount,
				},
				{
					key: "organization_application",
					label: "入会申请",
					count: organizationApplicationCount,
				},
				{
					key: "organization_invitation_request",
					label: "邀请请求",
					count: organizationInvitationRequestCount,
				},
				{
					key: "event_series",
					label: "系列活动",
					count: eventSeriesCount,
				},
				{
					key: "functional_role",
					label: "职能角色",
					count: functionalRoleCount,
				},
				{
					key: "role_assignment",
					label: "角色分配",
					count: roleAssignmentCount,
				},
				{
					key: "event_template",
					label: "活动模板",
					count: eventTemplateCount,
				},
				{ key: "award", label: "奖项", count: awardCount },
				{ key: "website", label: "站点", count: websiteCount },
				{
					key: "event_host_subscription",
					label: "活动订阅",
					count: eventHostSubscriptionCount,
				},
				{ key: "invitation", label: "邀请", count: invitationCount },
				{ key: "purchase", label: "购买记录", count: purchaseCount },
				{ key: "ai_chat", label: "AI 会话", count: aiChatCount },
			];
			const totalReferences = references.reduce(
				(sum, reference) => sum + reference.count,
				0,
			);

			if (totalReferences > 0) {
				const nonZero = references.filter(
					(reference) => reference.count > 0,
				);

				return c.json(
					{
						error: `组织下存在关联业务数据（${nonZero.map((reference) => `${reference.label} ${reference.count}`).join("/")}），暂不支持级联删除（需主 Agent schema 票裁决）`,
						totalReferences,
						references: Object.fromEntries(
							references.map((reference) => [
								reference.key,
								reference.count,
							]),
						),
					},
					409,
				);
			}

			await db.organization.delete({ where: { id } });

			await logAdminAction({
				adminId: user.id,
				action: "delete_organization",
				targetType: "organization",
				targetId: id,
				details: {
					organizationId: id,
					name: organization.name,
					slug: organization.slug,
				},
			});

			return c.json({
				message: "Organization deleted",
				organization: {
					id: organization.id,
					name: organization.name,
					slug: organization.slug,
				},
			});
		},
	);
