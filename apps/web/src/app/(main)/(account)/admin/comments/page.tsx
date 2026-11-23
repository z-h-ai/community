"use client";

import { CommentAdminDashboard } from "@community/ui/ui/comments/CommentAdminDashboard";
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
 * P013 /admin/comments · 花火化（工单 IMPL-R2-14，B24）
 * - 页头改值表 `.page-head` 语言（HH_PAGE_TITLE 30px/800 + HH_PAGE_SUB 14px muted、
 *   容器下距 24px），画布 HH_CANVAS（bg-hh-bg）+ 版心 HH_PAGE_SHELL（1040px）。
 * - CommentAdminDashboard（packages/ui，本单禁改域）只消费零改动：正常/待处理筛选、
 *   详情与处理权限口径不变；删除/通过写动作保持零点击取证。
 * - FE-4 403 静默治理（T-ADMIN-V31-01）：评论管理写接口服务端仅 super_admin
 *   （requireSuperAdmin），页面层用 useSession 判定，非 super_admin 不渲染
 *   CommentAdminDashboard，改渲染「无权限访问」卡；super_admin（含会话未加载期）
 *   行为零变化。packages/ui 组件本体禁改，仅在 page 层包判断。
 */
export default function AdminCommentsPage() {
	const { user } = useSession();
	// FE-4：会话已加载且非 super_admin 才灰置，避免会话未加载期对 super_admin 闪错误卡
	const forbidden = Boolean(user && user.role !== "super_admin");

	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-6">
					<div className={HH_PAGE_HEAD}>
						<h2 className={HH_PAGE_TITLE}>评论管理</h2>
						<p className={HH_PAGE_SUB}>
							管理和审核用户评论，配置评论系统设置
						</p>
					</div>

					{forbidden ? (
						<div className={HH_CARD}>
							<h3 className="text-base font-bold text-hh-ink">
								无权限访问
							</h3>
							<p className="mt-1 text-[13px] text-hh-muted">
								评论管理仅超级管理员可用，当前账号无权限访问
							</p>
						</div>
					) : (
						<CommentAdminDashboard />
					)}
				</div>
			</div>
		</div>
	);
}
