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
 *
 * AD-05/F1（角色口缝）：页面门 hasPermission(MANAGE_SYSTEM) 放行 super_admin 与
 * legacy `admin`（hasPermission 将 admin 映射为超管全集），但评论配置卡走的
 * POST /api/admin/comments/config 服务端字面校验 `role === "super_admin"`
 * （server/routes/admin/comments.ts requireSuperAdmin）→ legacy admin 进得来、
 * 通用卡能存、评论卡必 403。裁决：收紧 UI 不放宽端点（放宽影响面大，已否决），
 * 与 /admin/comments 页面层同口径（admin/comments/page.tsx `user.role !== "super_admin"`
 * 即灰置）——按会话角色传 canManageCommentConfig，非 super_admin 渲染说明卡而非
 * 可编辑表单，避免「界面允许、保存必败」的口缝。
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
			<SystemConfigCenter
				canManageCommentConfig={session.user.role === "super_admin"}
			/>
		</div>
	);
}
