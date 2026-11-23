import { SidebarContentLayout } from "@/modules/account/shared/components/SidebarContentLayout";
import {
	AdminPermission,
	hasPermission,
	isAdmin,
} from "@community/lib-shared/auth/permissions";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import type { PropsWithChildren } from "react";
import { AdminMobileNav, AdminNav } from "./AdminNav";

// SEOP-7（SEO-12）：管理后台整组 noindex（与 robots.txt Disallow: /admin 双保险，
// 页面组仍可被直链访问，仅不入索引）
export const metadata: Metadata = {
	robots: { index: false, follow: false },
};

/**
 * admin 共享壳（花火形态）· 工单 IMPL-R2-13（本文件 + AdminNav.tsx 归本单唯一所有）
 *
 * 值表取值（docs/design-system/rules/huahuo-derived-v1.md）：
 * - §1.1 画布：页面底 #FAFAF8（bg-hh-bg；(main) 壳 body 走旧 --bg-main #FAFAF9，本壳自挂）。
 * - §2.2 `.page-head`：标题 .h1 30px/800/1.2/-.01em，副文 14px/上 6px/muted。
 * - §3 版心：唯一 1040px（值表 §3 `.page` max-width 1040px；T-ADMIN-FIX-01 版心统一
 *   批次 max-w-7xl(1280) → 1040；debug 页 max-w-4xl 为登记例外，不在此壳内）。
 * - §11.1 管理版型（SPC-02 推导）：SidebarContentLayout 消费方式零改动（B12 共享件禁碰），
 *   桌面左栏 220px + 内容列；≤900px 隐藏侧栏，顶部横滑 AdminMobileNav（.tabbar 选中语言）。
 * 守卫逻辑零改动：getSession → 匿名 307 /auth/login；非 admin redirect /；
 * MANAGE_SYSTEM 决定标题（超级管理员/运营管理员）——hasPermission/isAdmin 本体零触碰。
 */
export default async function AdminLayout({ children }: PropsWithChildren) {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	if (!isAdmin(session.user)) {
		redirect("/");
	}

	const isSuper = hasPermission(session.user, AdminPermission.MANAGE_SYSTEM);
	const pageTitle = isSuper ? "超级管理员" : "运营管理员";
	const pageSubtitle = isSuper ? "社区管理与运营中心" : "社区运营管理中心";

	return (
		<div className="min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]">
			<div className="mx-auto w-full max-w-[1040px] px-4 pt-4 pb-24 lg:px-8 lg:pt-6">
				{/* Page Header（值表 §2.2 .page-head） */}
				<div className="mb-6">
					<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
						{pageTitle}
					</h1>
					<p className="mt-1.5 text-sm leading-[1.6] text-hh-muted">
						{pageSubtitle}
					</p>
				</div>

				{/* Mobile Navigation（≤900px 顶部横滑，AdminMobileNav 内部为 .tabbar 选中语言） */}
				<div className="lg:hidden">
					<AdminMobileNav />
				</div>

				{/* Desktop: Sidebar + Content */}
				<SidebarContentLayout
					sidebar={<AdminNav />}
					sidebarPosition="left"
					sidebarWidth={220}
					gap="lg"
					wrapSidebar={false}
					hideSidebarOnMobile={true}
				>
					{children}
				</SidebarContentLayout>
			</div>
		</div>
	);
}
