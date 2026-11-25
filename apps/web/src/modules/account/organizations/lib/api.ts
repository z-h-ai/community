import { authClient } from "@community/lib-client/auth/client";
import type {
	OrganizationMemberRole,
	OrganizationMetadata,
} from "@community/lib-server/auth";
import { useMutation, useQuery } from "@tanstack/react-query";

// Re-export shared query keys and queries
export {
	transformOrganization,
	organizationListQueryKey,
	organizationsByRoleQueryKey,
	useOrganizationsByRoleQuery,
	activeOrganizationQueryKey,
	useActiveOrganizationQuery,
	fullOrganizationQueryKey,
	useFullOrganizationQuery,
} from "@shared/organizations/lib/api";

export const useOrganizationListQuery = () => {
	return useQuery({
		queryKey: ["user", "organizations"] as const,
		queryFn: async () => {
			const { data, error } = await authClient.organization.list();

			if (error) {
				throw new Error(
					error.message || "Failed to fetch organizations",
				);
			}

			return data;
		},
	});
};

export interface OrganizationInvitationMetadata {
	originalEmail?: string | null;
	targetUserId?: string | null;
	placeholderEmailUsed?: boolean;
	notificationSent?: boolean;
	linkType?: string;
	createdByUserId?: string;
	claimedByUserId?: string | null;
	pendingProfileUserId?: string | null;
	pendingProfileMissing?: string[];
}

export interface OrganizationInvitationTarget {
	id: string;
	name: string | null;
	email: string | null;
	username: string | null;
	image: string | null;
}

export interface OrganizationInvitationSummary {
	id: string;
	organizationId: string;
	role: string | null;
	status: string;
	email: string | null;
	expiresAt: string;
	targetUserId: string | null;
	targetUser: OrganizationInvitationTarget | null;
	inviter: {
		id: string;
		name: string | null;
		email: string | null;
	} | null;
	metadata: OrganizationInvitationMetadata;
	linkType?: string;
	notificationSent: boolean;
	sharePath: string;
	shareUrl: string;
	createdAt: string;
	updatedAt: string;
}

export interface CreateOrganizationInvitationPayload {
	role: "member" | "admin";
	email?: string;
	targetUserId?: string;
}

export const organizationInvitationsQueryKey = (slug: string) =>
	["organization", slug, "invitations"] as const;

export const useOrganizationInvitationsQuery = (
	slug: string | undefined,
	options?: {
		enabled?: boolean;
	},
) => {
	return useQuery({
		queryKey: organizationInvitationsQueryKey(slug ?? ""),
		enabled: Boolean(slug) && (options?.enabled ?? true),
		queryFn: async () => {
			if (!slug) {
				return [] as OrganizationInvitationSummary[];
			}

			const response = await fetch(
				`/api/organizations/${slug}/invitations`,
			);

			if (!response.ok) {
				const errorBody = await response.json().catch(() => ({}));
				throw new Error(
					errorBody.error ||
						"Failed to fetch organization invitations",
				);
			}

			const data = await response.json();
			return Array.isArray(data.invitations)
				? (data.invitations as OrganizationInvitationSummary[])
				: [];
		},
	});
};

export const createOrganizationInvitation = async ({
	slug,
	payload,
}: {
	slug: string;
	payload: CreateOrganizationInvitationPayload;
}) => {
	const response = await fetch(`/api/organizations/${slug}/invitations`, {
		method: "POST",
		headers: {
			"Content-Type": "application/json",
		},
		body: JSON.stringify(payload),
	});

	if (!response.ok) {
		const errorBody = await response.json().catch(() => ({}));
		throw new Error(
			errorBody.error || "Failed to create organization invitation",
		);
	}

	const data = await response.json();
	return data.invitation as OrganizationInvitationSummary;
};

/*
 * Create organization
 */
export const createOrganizationMutationKey = ["create-organization"] as const;
export const useCreateOrganizationMutation = () => {
	return useMutation({
		mutationKey: createOrganizationMutationKey,
		mutationFn: async ({
			name,
			metadata: _metadata, // Renamed to indicate it's intentionally unused
		}: {
			name: string;
			metadata?: OrganizationMetadata;
		}) => {
			// Use the same API endpoint as EnhancedCreateOrganizationForm
			const response = await fetch("/api/organizations/create", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					name,
					summary: "", // Default empty values for required fields
					description: "A new community organization", // Minimum 20 chars required
					location: "TBD", // Minimum 2 chars required
					tags: ["community"], // Minimum 1 tag required
					logo: "",
					coverImage: "",
					audienceQrCode: "",
					membershipRequirements: "",
					// Note: metadata is not used in this API endpoint
				}),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "Failed to create organization");
			}

			const data = await response.json();
			return data;
		},
	});
};

/*
 * 成员角色/移除（T-ORG-RUNTIME-04）
 * 统一走 Hono PATCH /api/organizations/:slug/members/:memberId/role 与
 * DELETE /api/organizations/:slug/members/:memberId，不再经 better-auth
 * organization.updateMemberRole / removeMember——后者服务端未配自定义
 * permissions，admin 可授 admin（绕过 GAP-13）且无「保留≥1 管理者」保护。
 * 非 2xx 错误形态复用 extractOrganizationApiError 抽取可读文案。
 */
export const updateOrganizationMemberRole = async ({
	slug,
	memberId,
	role,
}: {
	slug: string;
	memberId: string;
	role: OrganizationMemberRole;
}) => {
	const response = await fetch(
		`/api/organizations/${slug}/members/${memberId}/role`,
		{
			method: "PATCH",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify({ role }),
		},
	);

	if (!response.ok) {
		const errorBody = await response.json().catch(() => ({}));
		throw new Error(
			extractOrganizationApiError(errorBody) ??
				"Failed to update member role",
		);
	}

	return response.json();
};

export const removeOrganizationMember = async ({
	slug,
	memberId,
}: {
	slug: string;
	memberId: string;
}) => {
	const response = await fetch(
		`/api/organizations/${slug}/members/${memberId}`,
		{
			method: "DELETE",
		},
	);

	if (!response.ok) {
		const errorBody = await response.json().catch(() => ({}));
		throw new Error(
			extractOrganizationApiError(errorBody) ?? "Failed to remove member",
		);
	}

	return response.json();
};

// DEF-ORG-005：成员自助退出——走 Hono /members/self（后端按会话定位本人
// Member 行；member/admin 可退，owner 须先转移所有权返回 403）。
export const leaveOrganization = async ({ slug }: { slug: string }) => {
	const response = await fetch(`/api/organizations/${slug}/members/self`, {
		method: "DELETE",
	});

	if (!response.ok) {
		const errorBody = await response.json().catch(() => ({}));
		throw new Error(
			extractOrganizationApiError(errorBody) ??
				"Failed to leave organization",
		);
	}

	return response.json();
};

/*
 * Update organization
 */
// T-ORG-RUNTIME-03：Hono 组织更新接口的非 2xx 响应有两种形态——
// 路由层 `{ error: string }`（403 Forbidden / 内容审核 / 500）与 zod
// validator 的 `{ success:false, error:{ name:"ZodError", message:"<issues JSON>" } }`。
// 统一抽取可读文案：字符串直用；ZodError 解析 issues 取首条 message。
export const extractOrganizationApiError = (
	body: unknown,
): string | undefined => {
	const error = (body as { error?: unknown } | null)?.error;
	if (typeof error === "string" && error) {
		return error;
	}
	if (error && typeof error === "object") {
		const rawMessage = (error as { message?: unknown }).message;
		if (typeof rawMessage === "string" && rawMessage) {
			try {
				const issues = JSON.parse(rawMessage) as Array<{
					message?: unknown;
				}>;
				const first = Array.isArray(issues)
					? issues[0]?.message
					: undefined;
				if (typeof first === "string" && first) {
					return first;
				}
			} catch {
				return rawMessage;
			}
		}
	}
	return undefined;
};

/*
 * 组织邮件活动草稿创建（ORG-010 票C）
 * POST /api/organizations/:slug/admin/emails/campaigns——字段集对齐服务端
 * server/routes/organizations/emails.ts 的 createCampaignSchema（title/type/
 * templateId/subject/content/audienceConfig 必填，description/scheduledAt 可选），
 * scope=ORGANIZATION 与 status=DRAFT 由服务端落库。只建草稿，不触发发送；
 * 非 2xx 复用 extractOrganizationApiError 抽取可读文案（含 ZodError 形态）。
 */
export type OrganizationEmailCampaignType =
	| "NEWSLETTER"
	| "NOTIFICATION"
	| "MARKETING"
	| "ANNOUNCEMENT";

export interface CreateOrganizationEmailCampaignPayload {
	title: string;
	type: OrganizationEmailCampaignType;
	templateId: string;
	subject: string;
	content: Record<string, unknown>;
	audienceConfig: Record<string, unknown>;
	description?: string;
	scheduledAt?: string;
}

export interface OrganizationEmailCampaignDraft {
	id: string;
	title: string;
	type: string;
	status: string;
	subject: string;
}

export const createOrganizationEmailCampaign = async ({
	slug,
	payload,
}: {
	slug: string;
	payload: CreateOrganizationEmailCampaignPayload;
}): Promise<OrganizationEmailCampaignDraft> => {
	const response = await fetch(
		`/api/organizations/${slug}/admin/emails/campaigns`,
		{
			method: "POST",
			headers: {
				"Content-Type": "application/json",
			},
			body: JSON.stringify(payload),
		},
	);

	if (!response.ok) {
		const errorBody = await response.json().catch(() => ({}));
		throw new Error(
			extractOrganizationApiError(errorBody) ??
				"Failed to create email campaign",
		);
	}

	const data = await response.json();
	return data.campaign as OrganizationEmailCampaignDraft;
};

export const updateOrganizationMutationKey = ["update-organization"] as const;
export const useUpdateOrganizationMutation = () => {
	return useMutation({
		mutationKey: updateOrganizationMutationKey,
		mutationFn: async ({ id, name }: { id: string; name: string }) => {
			// T-ORG-RUNTIME-03：统一走 Hono PUT /api/organizations/:id
			// （owner/admin 鉴权 + OrganizationUpdateSchema 长度边界 +
			// validateOrganizationContent 文本审核），不再经 better-auth
			// organization.update 双写绕过校验。slug 不再随改名重生成：
			// PUT 契约不含 slug，既有 /orgs/[slug] 链接保持有效。
			const response = await fetch(`/api/organizations/${id}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ name }),
			});

			if (!response.ok) {
				const errorBody = await response.json().catch(() => ({}));
				throw new Error(
					extractOrganizationApiError(errorBody) ??
						"Failed to update organization",
				);
			}

			return response.json();
		},
	});
};
