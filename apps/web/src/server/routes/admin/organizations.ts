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
	});
