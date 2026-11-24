"use client";
import { useRouter } from "@/hooks/router";
import { authClient } from "@community/lib-client/auth/client";
import type { ActiveOrganization } from "@community/lib-server/auth";
import { useSession } from "@shared/auth/hooks/use-session";
import { sessionQueryKey } from "@shared/auth/lib/api";
import {
	activeOrganizationQueryKey,
	transformOrganization,
	useActiveOrganizationQuery,
} from "@shared/organizations/lib/api";
import { isOrganizationAdminByMembership } from "@shared/organizations/lib/organization-admin";
import { useQueryClient } from "@tanstack/react-query";
import { useParams } from "next/navigation";
import nProgress from "nprogress";
import { type ReactNode, useEffect, useState } from "react";
import { ActiveOrganizationContext } from "../lib/active-organization-context";

export function ActiveOrganizationProvider({
	children,
}: {
	children: ReactNode;
}) {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { session, user } = useSession();
	const params = useParams();

	const activeOrganizationSlug = (params.slug ??
		params.organizationSlug) as string;

	const { data: activeOrganization } = useActiveOrganizationQuery(
		activeOrganizationSlug,
		{
			// 未登录（匿名游客）无组织上下文，不发请求——避免 get-full-organization 401
			enabled: !!activeOrganizationSlug && !!session,
		},
	);

	const refetchActiveOrganization = async () => {
		await queryClient.refetchQueries({
			queryKey: activeOrganizationQueryKey(activeOrganizationSlug),
		});
	};

	const setActiveOrganization = async (organizationSlug: string | null) => {
		nProgress.start();

		const response = await authClient.organization.setActive(
			organizationSlug
				? {
						organizationSlug: organizationSlug,
					}
				: {
						organizationId: null,
					},
		);

		const { data: newActiveOrganization } = response;

		if (!newActiveOrganization) {
			nProgress.done();
			return;
		}

		// Transform the organization data
		const transformedOrganization = transformOrganization(
			newActiveOrganization,
		) as ActiveOrganization;

		await queryClient.setQueryData(
			activeOrganizationQueryKey(newActiveOrganization.slug),
			transformedOrganization,
		);

		await queryClient.setQueryData(sessionQueryKey, (data: any) => {
			return {
				...data,
				session: {
					...data?.session,
					activeOrganizationId: newActiveOrganization.id,
				},
			};
		});

		router.push(`/orgs/${newActiveOrganization.slug}`);
	};

	const [loaded, setLoaded] = useState(activeOrganization !== undefined);

	useEffect(() => {
		if (!loaded && activeOrganization !== undefined) {
			setLoaded(true);
		}
	}, [activeOrganization]);

	const activeOrganizationUserRole = activeOrganization?.members?.find(
		(member: any) => member.userId === session?.userId,
	)?.role;

	return (
		<ActiveOrganizationContext.Provider
			value={{
				loaded,
				activeOrganization: activeOrganization ?? null,
				activeOrganizationUserRole: activeOrganizationUserRole ?? null,
				// CROSS-07（B3）：平台 admin/super_admin 不再视作组织管理员，
				// 只认组织成员角色（owner/admin）。
				isOrganizationAdmin:
					!!activeOrganization &&
					!!user &&
					isOrganizationAdminByMembership(
						activeOrganization,
						user.id,
					),
				setActiveOrganization,
				refetchActiveOrganization,
			}}
		>
			{children}
		</ActiveOrganizationContext.Provider>
	);
}
