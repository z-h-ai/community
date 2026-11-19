import { ConditionalFooter } from "@/modules/public/shared/components/ConditionalFooter";
import { MobileCategoryNav } from "@/modules/public/shared/components/MobileCategoryNav";
import { TabBar } from "@/modules/public/shared/components/TabBar";
import { TopBar } from "@/modules/public/shared/components/TopBar";
import type { PropsWithChildren } from "react";

/**
 * 公共壳（花火形态）· 工单 IMPL-S-02 任务 2
 *
 * - 桌面导航：AppSidebar/SidebarProvider 移除，改挂 <TopBar />（design.md D-3：
 *   sticky 毛玻璃单条顶栏为全站唯一桌面导航，页面 Agent 不得各自造顶栏）。
 * - 移动导航（对齐原版 community 双层结构）：TabBar 收敛回 5 项
 *   （发现/文档/创建/消息 + 我的|登录），栏目入口（活动/作品/组织/任务/动态）
 *   移回 MobileCategoryNav 顶部承接——此前的「栏目并入 TabBar」方案被用户
 *   否决（底部按钮比原版多 4 个），恢复与原版一致的职责分工。
 * - ConditionalFooter 行为保持（仅 `/` 且游客渲染）。
 * - `pb-24 lg:pb-0`：为移动端 fixed TabBar 让位（lg=901px，globals.css @theme）。
 * - 画布 `bg-hh-bg`（值表 §1.1 --bg 页面底）。
 */
export default async function MarketingLayout({ children }: PropsWithChildren) {
	return (
		<div className="flex min-h-screen w-full flex-col bg-hh-bg">
			<TopBar />
			<main className="relative flex w-full flex-1 flex-col pb-24 lg:pb-0">
				<MobileCategoryNav />
				{children}
				<ConditionalFooter />
			</main>
			<TabBar />
		</div>
	);
}
