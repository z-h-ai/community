import { authClient } from "@community/lib-client/auth/client";
import type { ActiveOrganization } from "@community/lib-server/auth";
import { useQuery } from "@tanstack/react-query";

// Helper function to transform null to undefined for optional fields
export function transformOrganization<T extends Record<string, any>>(
	org: T,
): T {
	const transformed: any = { ...org };
	const nullableFields = [
		"logo",
		"coverImage",
		"audienceQrCode",
		"memberQrCode",
		"summary",
		"description",
		"location",
		"contactInfo",
		"membershipRequirements",
	] as const;
	for (const field of nullableFields) {
		if (field in transformed && transformed[field] === null) {
			transformed[field] = undefined;
		}
	}
	return transformed;
}

export const organizationListQueryKey = ["user", "organizations"] as const;

export const organizationsByRoleQueryKey = [
	"user",
	"organizations",
	"by-role",
] as const;
export const useOrganizationsByRoleQuery = () => {
	return useQuery({
		queryKey: organizationsByRoleQueryKey,
		queryFn: async () => {
			const response = await fetch("/api/user/organizations");

			if (!response.ok) {
				throw new Error("Failed to fetch organizations with roles");
			}

			const result = await response.json();

			if (!result.success) {
				throw new Error(
					result.error || "Failed to fetch organizations",
				);
			}

			return result.data;
		},
	});
};

export const activeOrganizationQueryKey = (slug: string) =>
	["user", "activeOrganization", slug] as const;
export const useActiveOrganizationQuery = (
	slug: string,
	options?: {
		enabled?: boolean;
	},
) => {
	return useQuery({
		queryKey: activeOrganizationQueryKey(slug),
		queryFn: async () => {
			// T-ORG-DETAIL-PUBLIC-READ：改走 Hono 公开端点，不再经 better-auth
			// get-full-organization——后者对非成员回 403，且服务端在 403 前会
			// 清空 session.activeOrganizationId（副作用污染全局「当前组织」）。
			// Hono by-slug（GAP-06）对公开组织游客/非成员 200、私有组织非成员
			// 404；本 hook 消费只读 members[].userId/role 与 slug/name/logo/
			// membersCount，字段齐全（better-auth 独有的 invitations[] 与
			// member.user.email 全库无消费方，丢弃安全）。
			let response = await fetch(
				`/api/organizations/by-slug/${encodeURIComponent(slug)}`,
			);

			// slug 疑似 id 的场景兜底，回退口径与 useOrganizationBySlug 一致
			if (!response.ok && response.status === 404) {
				response = await fetch(
					`/api/organizations/${encodeURIComponent(slug)}`,
				);
			}

			// 未登录（401）/私有组织非成员（404，不泄漏存在性）/其余非 2xx 都
			// 是常态，静默返回 null 不抛错污染控制台；页面按「无组织上下文」
			// 降级，与旧 403→null 口径 UX 等价
			if (!response.ok) {
				return null;
			}

			try {
				const data = await response.json();
				return data
					? (transformOrganization(data) as ActiveOrganization)
					: data;
			} catch {
				// 非 JSON 响应体（如网关 HTML 错误页）同口径静默降级
				return null;
			}
		},
		enabled: options?.enabled,
	});
};

export const fullOrganizationQueryKey = (id: string) =>
	["fullOrganization", id] as const;
export const useFullOrganizationQuery = (id: string) => {
	return useQuery({
		queryKey: fullOrganizationQueryKey(id),
		queryFn: async () => {
			const { data, error } =
				await authClient.organization.getFullOrganization({
					query: {
						organizationId: id,
					},
				});

			if (error) {
				// T-ORG-DETAIL-PUBLIC-READ：403/FORBIDDEN（better-auth 对
				// get-full-organization 的非成员越权口径）静默返回 null，防止
				// 公开页误挂成员/邀请区块时整树报错；其余错误维持 throw
				if (error.status === 403 || error.statusText === "FORBIDDEN") {
					return null;
				}
				throw new Error(
					error.message || "Failed to fetch full organization",
				);
			}

			return data
				? (transformOrganization(data) as ActiveOrganization)
				: data;
		},
	});
};
