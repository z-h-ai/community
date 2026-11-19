import { SystemConfigCenter } from "@account/admin/components/SystemConfigCenter";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";
import { HH_CONFIG_SCOPE } from "./huahuo-config";

/**
 * P014 /admin/config（花火形态）· 工单 IMPL-R2-13。
 * 访问守卫 byte 级保留：getSession → 匿名 307 /auth/login；
 * 缺 MANAGE_SYSTEM → redirect /（hasPermission/AdminPermission 本体零触碰）。
 * 视觉：SystemConfigCenter 禁改，页级 HH_CONFIG_SCOPE 叠压迁移
 * （§10.2 .card + §10.4 按钮 + §10.6 field；保存按钮橙化仅视觉，写动作零点击红线不变）。
 */
export default async function SystemConfigPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!hasPermission(session.user, AdminPermission.MANAGE_SYSTEM)) {
		return redirect("/");
	}

	return (
		<div className={HH_CONFIG_SCOPE}>
			<SystemConfigCenter />
		</div>
	);
}
