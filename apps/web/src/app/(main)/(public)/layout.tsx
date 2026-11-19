import { ConditionalFooter } from "@/modules/public/shared/components/ConditionalFooter";
import { TabBar } from "@/modules/public/shared/components/TabBar";
import { TopBar } from "@/modules/public/shared/components/TopBar";
import type { PropsWithChildren } from "react";

/**
 * 公共壳（花火形态）· 工单 IMPL-S-02 任务 2
 *
 * - 桌面导航：AppSidebar/SidebarProvider 移除，改挂 <TopBar />（design.md D-3：
 *   sticky 毛玻璃单条顶栏为全站唯一桌面导航，页面 Agent 不得各自造顶栏）。
 * - 移动导航：TabBar 保留；MobileCategoryNav 调用移除——其栏目入口已由 S-01
 *   并入 TabBar（events/projects/orgs/tasks/posts，含偏好组织直达），避免
 *   「TabBar + MobileCategoryNav」双导航（工单任务 5 硬验收）。组件文件保留。
 * - ConditionalFooter 行为保持（仅 `/` 且游客渲染）。
 * - `pb-24 lg:pb-0`：为移动端 fixed TabBar 让位（lg=901px，globals.css @theme）。
 * - 画布 `bg-hh-bg`（值表 §1.1 --bg 页面底）。
 */
export default async function MarketingLayout({ children }: PropsWithChildren) {
	return (
		<div className="flex min-h-screen w-full flex-col bg-hh-bg">
			<TopBar />
			<main className="relative flex w-full flex-1 flex-col pb-24 lg:pb-0">
				{children}
				<ConditionalFooter />
			</main>
			<TabBar />
		</div>
	);
}
