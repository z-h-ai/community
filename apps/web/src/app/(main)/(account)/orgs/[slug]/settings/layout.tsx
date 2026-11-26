import { SidebarContentLayout } from "@/modules/account/shared/components/SidebarContentLayout";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { isOrganizationAdminByMembership } from "@/modules/shared/organizations/lib/organization-admin";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@account/organizations/components/huahuo-org-settings";
import { getServerQueryClient } from "@community/lib-server/server";
import { getActiveOrganization, getSession } from "@shared/auth/lib/server";
import { activeOrganizationQueryKey } from "@shared/organizations/lib/api";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { PropsWithChildren } from "react";
import { OrgSettingsMobileNav, OrgSettingsNav } from "./OrgSettingsNav";

export default async function OrgSettingsLayout({
	children,
	params,
}: PropsWithChildren<{
	params: Promise<{ slug: string }>;
}>) {
	const session = await getSession();
	const { slug } = await params;
	const organization = await getActiveOrganization(slug);

	if (!organization) {
		redirect("/");
	}

	if (!session) {
		return redirect("/auth/login");
	}

	// DEF-ORG-005（B3）× CROSS-07 调用侧对齐：组织设置守卫只认组织成员
	// 角色（owner/admin），平台 admin/super_admin 旁路移除（helper 本体
	// 修复归 CROSS-07 票）；只收紧不放宽，组织 owner/admin 判定结果不变。
	const userIsOrganizationAdmin = isOrganizationAdminByMembership(
		organization,
		session?.user?.id,
	);

	if (!userIsOrganizationAdmin) {
		redirect(`/orgs/${slug}`);
	}

	// Prefetch organization data for client components
	const queryClient = getServerQueryClient();
	await queryClient.prefetchQuery({
		queryKey: activeOrganizationQueryKey(slug),
		queryFn: () => organization,
	});

	return (
		// 值表 §1.1 画布 #FAFAF8 + §3 `.main/.page` 版心 1040px（B12 settings 壳层同族语言）；
		// DARK-R1 D-ORG-01：本页版心常量桌面档放宽 lg:max-w-[1280px]（huahuo-org-settings.ts
		// HH_PAGE_SHELL），settings/members 九列宽表格在 1440×900 下「角色」列不再被
		// 220px 侧栏挤压裁剪；移动档（<901px）1040/16px 侧距不变。
		<div className={HH_CANVAS}>
			<MobilePageHeader title={`${organization.name} · 设置`} />
			<div className={HH_PAGE_SHELL}>
				{/* Back link（值表 §2.2 `.crumb`：13px muted、hover ink） */}
				<Link
					href={`/orgs/${slug}`}
					className="mb-4 hidden items-center gap-1.5 text-[13px] font-semibold text-hh-muted transition-colors hover:text-hh-ink md:inline-flex"
				>
					<ArrowLeft className="h-3.5 w-3.5" />
					返回 {organization.name}
				</Link>

				{/* Page Header（值表 §2.2 `.page-head`：.h1 30/800 + 副文 14px muted、下距 24px） */}
				<div className="mb-6 flex flex-col items-start justify-between gap-3 md:flex-row md:items-end">
					<div>
						<h1 className={HH_PAGE_TITLE}>
							{organization.name} · 设置
						</h1>
						<p className={HH_PAGE_SUB}>管理组织设置和配置</p>
					</div>
				</div>

				{/* Mobile Navigation */}
				<div className="lg:hidden">
					<OrgSettingsMobileNav slug={slug} />
				</div>

				{/* Desktop: Sidebar + Content（布局容器为共享件，仅经 props 注入花火壳） */}
				<SidebarContentLayout
					sidebar={<OrgSettingsNav slug={slug} />}
					sidebarPosition="left"
					sidebarWidth={220}
					gap="md"
					wrapSidebar={true}
					hideSidebarOnMobile={true}
					sidebarInnerClassName="rounded-[24px] border border-hh-line bg-hh-surface p-2 shadow-none backdrop-blur-none"
				>
					{children}
				</SidebarContentLayout>
			</div>
		</div>
	);
}
