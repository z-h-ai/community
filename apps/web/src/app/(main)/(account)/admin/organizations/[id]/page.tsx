import { OrganizationForm } from "@account/admin/components/organizations/OrganizationForm";
import { getAdminPath } from "@account/admin/lib/links";
import { adminOrganizationDetailQueryKey } from "@account/admin/lib/organizations";
import { getServerQueryClient } from "@community/lib-server/server";
import { getOrganizationById } from "@community/lib-server/database";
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
 * - AD-06（工单 T-ADMIN-IMPL-03，断点 D-8）：prefetch 由 better-auth
 *   organization.getFullOrganization（要求调用者是组织成员，平台管理员非成员必
 *   失败 → 详情页整页对管理员不可用）改走平台级读：getOrganizationById
 *   DB 直读，query key 与 OrganizationForm 消费的 /api/admin/organizations/:id
 *   （VIEW_ORGANIZATIONS）一致；无效 id 仍保持既有错误形态（表单错误卡）。
 *   OrganizationForm（modules/account/admin）的提交改走平台级 PUT，本页零改动。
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
		queryKey: adminOrganizationDetailQueryKey(id),
		queryFn: async () => {
			const organization = await getOrganizationById(id);

			if (!organization) {
				throw new Error("Organization not found");
			}

			return organization;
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
