import { SuperAdminDashboard } from "@account/admin/components/SuperAdminDashboard";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { HH_DASHBOARD_SCOPE } from "./huahuo-dashboard";

/**
 * P016 /admin/dashboard（花火形态）· 工单 IMPL-R2-13。
 * 访问守卫 byte 级保留：getSession → 匿名 307 /auth/login；isAdmin 否则 redirect /
 * （isAdmin 本体零触碰）。视觉：SuperAdminDashboard 禁改，页级 HH_DASHBOARD_SCOPE
 * 叠压迁移（§10.2 .card + D-7 指标色映射：green→orange-d、blue/purple/yellow→ink、
 * destructive→warn 对）；待处理任务卡片为纯入口跳转，无写动作。
 */
export default async function SuperAdminPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!isAdmin(session.user)) {
		return redirect("/");
	}

	return (
		<div className={HH_DASHBOARD_SCOPE}>
			<SuperAdminDashboard />
		</div>
	);
}
