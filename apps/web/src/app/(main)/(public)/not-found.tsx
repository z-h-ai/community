import { StatusState } from "@/modules/public/shared/components/StatusState";

/**
 * P113 · (main)/(public) 段未找到边界 · 工单 IMPL-S-02 任务 4
 * q-contract-v1 §2.3：接收 P071 catch-all / P081 错 eventId / 投稿错配的
 * notFound()；恢复入口指向 `/`；T-SHELL-V31-01 SH-3 footer 全站化后
 * 404 页随 (public) 壳渲染全站 footer（原 ConditionalFooter 条件机制已删除）。
 * 404 终态挂 community-not-found 标识；
 * 原 `NotFound` 组件（英文文案）不再引用，文件按工单「组件文件保留」处理。
 */
export default async function NotFoundPage() {
	return (
		<StatusState
			kicker="404"
			title="页面未找到"
			description="你要访问的页面不存在，或已被移动。"
			testId="community-not-found"
			actions={[{ label: "返回首页", href: "/", variant: "primary" }]}
		/>
	);
}
