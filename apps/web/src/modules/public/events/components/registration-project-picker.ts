import type { Project } from "./types";

/**
 * 报名「关联作品」选择器的数据源：当前用户的个人作品
 *
 * 作品隔离（F3）：活动开启「需要作品关联」后，报名表单让报名人从自己的作品里
 * 选一个关联到报名上。GET /api/projects 默认返回当前用户的全部作品，其中含
 * 活动投稿流创建的作品（isSubmission=true）——不收窄的话活动作品可被挂到另一场
 * 活动的报名上，个人作品与活动作品再度混流。这里显式带 ?personalOnly=true，
 * 服务端只返回个人作品；「我的作品」等不带该参数的调用面不受影响。
 *
 * 返回语义沿用各表单原 fetchUserProjects：
 * - 非 2xx → null，调用方保持已有列表不变（不抛错，由界面呈现新建作品入口）
 * - 网络异常 / 响应体非法 JSON → 原样抛出，交由调用方 toast
 */
export async function fetchRegistrationProjectOptions(): Promise<
	Project[] | null
> {
	const response = await fetch("/api/projects?personalOnly=true");
	if (!response.ok) {
		return null;
	}
	const data = await response.json();
	return Array.isArray(data?.projects) ? (data.projects as Project[]) : [];
}
