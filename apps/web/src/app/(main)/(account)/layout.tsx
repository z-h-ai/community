"use client";

import { TabBar } from "@/modules/public/shared/components/TabBar";
import { TopBar } from "@/modules/public/shared/components/TopBar";
import { Footer } from "@/modules/shared/components/Footer";
import { usePathname } from "next/navigation";
import type { PropsWithChildren } from "react";

/**
 * 登录态壳（花火形态）· 工单 IMPL-S-02 任务 3
 *
 * - AppSidebar/SidebarProvider 移除，改挂 <TopBar />（design.md D-3）；TabBar 保留。
 *   业务权限逻辑零删减：投稿编辑页（/events/:eventId/submissions/**）剥壳分支
 *   原样保留（a-mapping §2 #6——专注编辑态无全局导航，属既有边界语义）。
 * - 导航重复检查：桌面 TopBar 单导航；移动 TabBar 单导航；管理/设置/组织设置
 *   子壳的业务侧导航（AdminNav/SettingsNav/OrgSettingsNav）按值表 §11.1
 *   管理版型推导规则保留，不与本壳全局导航互斥。
 * - Footer 全站化（HD-4 · T-SHELL-V31-01 SH-3）：非剥壳分支挂花火 full 变体；
 *   剥壳分支（投稿编辑态）保持无 footer；auth（(app) 组）与 docs（fumadocs 壳）
 *   按原型口径不接。
 */
export default function UserLayout({ children }: PropsWithChildren) {
	const pathname = usePathname();
	const isSubmissionPage =
		typeof pathname === "string" &&
		/^\/events\/[^/]+\/submissions(?:\/.*)?$/.test(pathname);

	// AuthWrapper 聚焦壳页（自带 Logo + minimal 页脚的自足壳）：不叠全站 full 页脚。
	// 原项目 (account) 段无全站 Footer，HD-4 Footer 全站化时未排除聚焦壳页导致
	// minimal + full 双页脚（PV-SHELL-2）；TopBar/TabBar 叠加为原项目既有形态，保留。
	const isFocusShellPage =
		typeof pathname === "string" &&
		(/^\/onboarding(?:\/.*)?$/.test(pathname) ||
			/^\/orgs\/(?:new-organization|organization-invitation\/)(?:.*)?$/.test(
				pathname,
			));

	if (isSubmissionPage) {
		return <div className="min-h-screen bg-background">{children}</div>;
	}

	return (
		// SHELL-S2（D-04）：移动端 fixed TabBar 会叠在贴底的 Footer 空白区上。
		// (public) 壳的 pb-24 落在 main 内、Footer 之后，文档底留 96px 让位；
		// 本壳 Footer 在 main 外（兄弟节点），故让位加在外壳 div 上，
		// padding 生效于 Footer 之后（lg=901px，与 (public) 同构）。
		// form-factor-adaptation「fixed bars cover the content that scrolls
		// under them」——内容侧让位而非裁短 Footer。
		<div className="flex min-h-screen w-full flex-col pb-24 lg:pb-0">
			<TopBar />
			<main className="min-w-0 flex-1">{children}</main>
			{!isFocusShellPage && <Footer />}
			<TabBar />
		</div>
	);
}
