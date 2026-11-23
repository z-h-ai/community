import {
	countAllOrganizations,
	getOrganizationById,
	getOrganizations,
} from "@community/lib-server/database";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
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
