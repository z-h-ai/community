import { TaskManagementCenter } from "@/modules/account/admin/components/TaskManagementCenter";
import { HH_CANVAS } from "../templates/huahuo-admin";

/**
 * P026 /admin/tasks · 花火化（工单 IMPL-R2-14，B24）
 * - 画布 HH_CANVAS（bg-hh-bg #FAFAF8）挂在页内。
 * - TaskManagementCenter（modules/account/admin，本单禁改域）只消费零改动：
 *   可管理任务筛选与操作权限口径不变，无匹配态与发布/取消/删除写动作零点击取证。
 */
export default function TasksAdminPage() {
	return (
		<div className={HH_CANVAS}>
			<TaskManagementCenter />
		</div>
	);
}
