"use client";

import { TaskManagementCenter } from "@/modules/account/admin/components/TaskManagementCenter";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { useSession } from "@shared/auth/hooks/use-session";
import {
	HH_CANVAS,
	HH_CARD,
	HH_PAGE_HEAD,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "../templates/huahuo-admin";

/**
 * P026 /admin/tasks · 花火化（工单 IMPL-R2-14，B24）
 * - 画布 HH_CANVAS（bg-hh-bg #FAFAF8）挂在页内。
 * - TaskManagementCenter（modules/account/admin）只消费零改动：
 *   可管理任务筛选与操作权限口径不变，无匹配态与发布/取消/删除写动作零点击取证。
 *
 * AD-07（工单 T-ADMIN-IMPL-03，断点 D-2/D-9）：页面门与端点权限对齐。
 * 根因：本页数据全部来自 GET/PATCH /api/tasks/*（服务端要求 MANAGE_SYSTEM），
 * 而 /admin/tasks 此前无页面门——operation_admin（ROLE_PERMISSIONS 不含
 * MANAGE_SYSTEM）能点进来但整页死（列表 403、统计空、toast 报错）。
 * 现对齐 comments/page.tsx 的门模式：hasPermission(MANAGE_SYSTEM) 不通过时
 * 不渲染 TaskManagementCenter，改渲染「无权限访问」说明卡（不静默白屏，
 * 保留页头与导航）；MANAGE_SYSTEM 仅 super_admin 持有，legacy 'admin' 经
 * hasPermission 映射 super_admin 全集照常可用。会话未加载期（user=null）
 * 不卡，避免 super_admin 刷新闪错误卡。
 */
export default function TasksAdminPage() {
	const { user } = useSession();
	const forbidden = Boolean(
		user && !hasPermission(user, AdminPermission.MANAGE_SYSTEM),
	);

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-6">
					<div className={HH_PAGE_HEAD}>
						<h2 className={HH_PAGE_TITLE}>任务管理</h2>
						<p className={HH_PAGE_SUB}>
							管理社区任务的发布、审核与状态流转
						</p>
					</div>

					{forbidden ? (
						<div className={HH_CARD}>
							<h3 className="text-base font-bold text-hh-ink">
								无权限访问
							</h3>
							<p className="mt-1 text-[13px] text-hh-muted">
								任务管理仅超级管理员可用（需要 manage_system
								权限），当前账号无权限访问
							</p>
						</div>
					) : (
						<TaskManagementCenter />
					)}
				</div>
			</div>
		</div>
	);
}
