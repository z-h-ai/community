import { ProjectsManagement } from "@account/admin/components/ProjectsManagement";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { HH_CANVAS } from "../templates/huahuo-admin";

/**
 * P025 /admin/projects · 花火化（工单 IMPL-R2-14，B24）
 * - 画布 HH_CANVAS（bg-hh-bg #FAFAF8）挂在页内。
 * - 登录墙与权限门（getSession → isAdmin → redirect /）逐字零改动；
 *   ProjectsManagement（modules/account/admin，本单禁改域）只消费零改动，
 *   检索、所有者与状态核对口径不变。
 */
export default async function ProjectsManagementPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!isAdmin(session.user)) {
		return redirect("/");
	}

	return (
		<div className={HH_CANVAS}>
			<ProjectsManagement />
		</div>
	);
}
