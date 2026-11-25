import { RestrictedAction, canUserDoAction } from "@/features/permissions";
import { OrganizationDiscovery } from "@/modules/public/organizations/components/OrganizationDiscovery";
import {
	HH_BTN_PRIMARY,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/public/organizations/components/huahuo-organizations";
import { CACHE_TAGS } from "@community/lib-server/cache/events-cache-constants";
import {
	getMarketingOrganizations,
	getUserOrganizations,
} from "@community/lib-server/database/prisma/queries/organizations";
import { getServerQueryClient } from "@community/lib-server/server";
import type { MarketingOrganizationListParams } from "@community/lib-shared/api/api-fetchers";
import { cn } from "@community/lib-shared/utils";
import type { MembershipLevel } from "@prisma/client";
import { getSession } from "@shared/auth/lib/server";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { Plus } from "lucide-react";
import type { Metadata } from "next";
import { unstable_cache } from "next/cache";
import Link from "next/link";

const DEFAULT_ORG_QUERY: MarketingOrganizationListParams = {
	search: "",
	tags: [],
	page: 1,
	limit: 12,
};

const getCachedMarketingOrganizations = unstable_cache(
	(params: MarketingOrganizationListParams) =>
		getMarketingOrganizations(params),
	["marketing-organizations"],
	{
		revalidate: 300,
		tags: [CACHE_TAGS.organizations],
	},
);

export async function generateMetadata(): Promise<Metadata> {
	return {
		title: "发现组织",
		description: "探索和加入感兴趣的社区组织",
	};
}

export default async function OrganizationsPage({
	searchParams,
}: {
	searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
	await searchParams;

	const marketingPromise = getCachedMarketingOrganizations(DEFAULT_ORG_QUERY);
	const session = await getSession();

	// 简化用户组织信息获取 - 仅在登录时获取，不阻塞页面渲染
	let userOrganizations: Array<{
		id: string;
		name: string;
		slug: string | null;
	}> = [];

	// 只有登录用户才获取用户组织（这是次要功能，不应该影响主要性能）
	const userOrganizationsPromise = session?.user
		? getUserOrganizations(session.user.id).catch((error) => {
				console.error("Failed to fetch user organizations:", error);
				return [];
			})
		: Promise.resolve([]);

	const [marketingData, orgs] = await Promise.all([
		marketingPromise,
		userOrganizationsPromise,
	]);

	if (orgs.length > 0) {
		userOrganizations = orgs.map((org) => ({
			id: org.id,
			name: org.name,
			slug: org.slug,
		}));
	}

	// 检查用户是否有创建组织的权限
	const canCreateOrg = session?.user
		? canUserDoAction(
				{
					membershipLevel: session.user
						.membershipLevel as MembershipLevel,
					role: session.user.role, // SHELL-11: 管理侧角色豁免新朋友门槛
				},
				RestrictedAction.CREATE_ORGANIZATION,
			).allowed
		: false;

	const queryClient = getServerQueryClient();

	queryClient.setQueryData(
		["organizations", DEFAULT_ORG_QUERY],
		marketingData,
	);

	const dehydratedState = dehydrate(queryClient);

	return (
		<HydrationBoundary state={dehydratedState}>
			{/*
			 * P099 花火版心（值表 §3 .main/.page：1040px 居中、移动 16px 侧距 +
			 * 12px 上距、桌面 32px + 36px）· 工单 IMPL-R1-09。
			 */}
			<div className={HH_PAGE_SHELL}>
				{/* Page Head（值表 §2.2 .page-head：.h1 30/800/-.01em + 14px muted 副文、下距 24px） */}
				<div className="mb-6 flex flex-col justify-between gap-3 sm:flex-row sm:items-end">
					<div>
						<h1 className={HH_PAGE_TITLE}>发现组织</h1>
						<p className={HH_PAGE_SUB}>
							寻找伙伴，产生链接，与志同道合的人一起成长
						</p>
					</div>
					{canCreateOrg && (
						<Link
							href="/orgs/new-organization"
							className={cn(
								HH_BTN_PRIMARY,
								"hidden lg:inline-flex",
							)}
						>
							<Plus className="size-4" />
							创建组织
						</Link>
					)}
				</div>

				<OrganizationDiscovery userOrganizations={userOrganizations} />
			</div>
		</HydrationBoundary>
	);
}
