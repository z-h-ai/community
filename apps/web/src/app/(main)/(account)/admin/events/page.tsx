import { EventsManagement } from "@account/admin/components/EventsManagement";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { HH_CANVAS } from "../templates/huahuo-admin";

/**
 * P021 /admin/events · 花火化（工单 IMPL-R2-14，B24）
 * - 画布 HH_CANVAS（bg-hh-bg #FAFAF8）挂在页内（(main) 壳 body 走旧 --background）。
 * - 登录墙与权限门（getSession → isAdmin → redirect /）逐字零改动；
 *   EventsManagement（modules/account/admin，本单禁改域）只消费零改动，
 *   状态筛选与管理入口口径不变。
 */
export default async function EventsManagementPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!isAdmin(session.user)) {
		return redirect("/");
	}

	return (
		<div className={HH_CANVAS}>
			<EventsManagement />
		</div>
	);
}
