import { OrganizationApplicationsCenter } from "@account/admin/components/OrganizationApplicationsCenter";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

/**
 * AD-04（工单 T-ADMIN-RUNTIME-01 票C）：平台级组织申请审批页。
 * 权限门写法对齐同目录 contributions/page.tsx：MANAGE_ORGANIZATIONS
 *（ROLE_PERMISSIONS 中仅 super_admin 持有），无权限 redirect /。
 */
export default async function OrganizationApplicationsPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!hasPermission(session.user, AdminPermission.MANAGE_ORGANIZATIONS)) {
		return redirect("/");
	}

	return <OrganizationApplicationsCenter />;
}
