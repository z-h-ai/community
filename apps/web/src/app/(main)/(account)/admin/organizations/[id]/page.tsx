import { OrganizationForm } from "@account/admin/components/organizations/OrganizationForm";
import { getAdminPath } from "@account/admin/lib/links";
import { authClient } from "@community/lib-client/auth/client";
import { getServerQueryClient } from "@community/lib-server/server";
import { fullOrganizationQueryKey } from "@shared/organizations/lib/api";
import { HydrationBoundary, dehydrate } from "@tanstack/react-query";
import { ArrowLeftIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import {
	HH_BACK_LINK,
	HH_CANVAS,
	HH_PAGE_SHELL,
} from "../../templates/huahuo-admin";

/**
 * P023 /admin/organizations/[id] · 花火化（工单 IMPL-R2-14，B24）
 * - 画布 HH_CANVAS + 版心 HH_PAGE_SHELL；「返回组织列表」从共享 Button link 变体改
 *   原生 Link + HH_BACK_LINK（值表 §2.2 `.crumb` 13px muted hover ink），
 *   href（backTo ?? getAdminPath("/organizations")）与文案 key 零改动。
 * - prefetch（authClient.organization.getFullOrganization）与 HydrationBoundary
 *   数据面逐字零改动：有效 id 回填表单、无效 id 保持既有错误形态零变化；
 *   OrganizationForm（modules/account/admin，本单禁改域）只消费零改动，
 *   保存/成员/邀请写动作零点击取证。
 */
export default async function OrganizationFormPage({
	params,
	searchParams,
}: {
	params: Promise<{ id: string }>;
	searchParams: Promise<{ backTo?: string }>;
}) {
	const { id } = await params;
	const { backTo } = await searchParams;

	const t = await getTranslations();
	const queryClient = getServerQueryClient();

	await queryClient.prefetchQuery({
		queryKey: fullOrganizationQueryKey(id),
		queryFn: async () => {
			const { data, error } =
				await authClient.organization.getFullOrganization({
					query: {
						organizationId: id,
					},
				});

			if (error) {
				throw new Error(
					error.message || "Failed to fetch full organization",
				);
			}

			return data;
		},
	});

	return (
		<HydrationBoundary state={dehydrate(queryClient)}>
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<div className="mb-4 flex justify-start">
						<Link
							href={backTo ?? getAdminPath("/organizations")}
							className={HH_BACK_LINK}
						>
							<ArrowLeftIcon className="size-4" />
							{t("admin.organizations.backToList")}
						</Link>
					</div>
					<OrganizationForm organizationId={id} />
				</div>
			</div>
		</HydrationBoundary>
	);
}
