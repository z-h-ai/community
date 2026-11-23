import { OrganizationList } from "@account/admin/components/organizations/OrganizationList";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { HH_CANVAS } from "../templates/huahuo-admin";

/**
 * P024 /admin/organizations · 花火化（工单 IMPL-R2-14，B24）
 * - 画布 HH_CANVAS（bg-hh-bg #FAFAF8）挂在页内。
 * - 登录墙与权限门（getSession → hasPermission(VIEW_ORGANIZATIONS) → redirect /）
 *   逐字零改动；OrganizationList（modules/account/admin，本单禁改域）只消费零改动，
 *   org-1 与空列表两态、列表 → 后台编辑表单链路（getOrganizationEditPath）不变。
 */
export default async function AdminOrganizationsPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!hasPermission(session.user, AdminPermission.VIEW_ORGANIZATIONS)) {
		return redirect("/");
	}

	return (
		<div className={HH_CANVAS}>
			<OrganizationList />
		</div>
	);
}
