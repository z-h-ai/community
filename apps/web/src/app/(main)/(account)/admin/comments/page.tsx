"use client";

import { CommentAdminDashboard } from "@community/ui/ui/comments/CommentAdminDashboard";
import {
	HH_CANVAS,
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
 */
export default function AdminCommentsPage() {
	return (
		<div className={HH_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-6">
					<div className={HH_PAGE_HEAD}>
						<h1 className={HH_PAGE_TITLE}>评论管理</h1>
						<p className={HH_PAGE_SUB}>
							管理和审核用户评论，配置评论系统设置
						</p>
					</div>

					<CommentAdminDashboard />
				</div>
			</div>
		</div>
	);
}
