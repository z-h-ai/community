import { SidebarContentLayout } from "@/modules/account/shared/components/SidebarContentLayout";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import {
	COMMUNITY_FEEDBACK_FORM_LABEL,
	COMMUNITY_FEEDBACK_FORM_URL,
} from "@/modules/shared/lib/community-feedback";
import {
	HH_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@account/settings/components/huahuo-settings";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import type { PropsWithChildren } from "react";
import { SettingsMobileNav, SettingsNav } from "./SettingsNav";

// SEOP-7（SEO-12）：设置整组 noindex（与 robots.txt Disallow: /settings 双保险，
// 页面组仍可被直链访问，仅不入索引）
export const metadata: Metadata = {
	robots: { index: false, follow: false },
};

export default async function SettingsLayout({ children }: PropsWithChildren) {
	const t = await getTranslations();
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	return (
		<div className={HH_CANVAS}>
			{/* MobilePageHeader 本体属 S-06 白名单（工单禁碰），本批只传 title */}
			<MobilePageHeader title={t("settings.account.title")} />
			<div className={HH_PAGE_SHELL}>
				{/* 桌面页头（值表 §2.2 `.page-head`：h1 30/800 + 副文 14px muted、下距 24px） */}
				<div className="mb-6 flex flex-col items-start gap-3">
					<div>
						<h1 className={HH_PAGE_TITLE}>
							{t("settings.account.title")}
						</h1>
						<p className={HH_PAGE_SUB}>
							{t("settings.account.subtitle")}
						</p>
					</div>
				</div>

				{/* Mobile Navigation */}
				<div className="lg:hidden">
					<SettingsMobileNav />
				</div>

				{/* Desktop: Sidebar + Content（布局容器为共享件，仅经 props 注入花火壳） */}
				<SidebarContentLayout
					sidebar={<SettingsNav />}
					sidebarPosition="left"
					sidebarWidth={220}
					gap="md"
					wrapSidebar={true}
					hideSidebarOnMobile={true}
					sidebarInnerClassName="rounded-[24px] border border-hh-line bg-hh-surface p-2 shadow-none backdrop-blur-none"
				>
					{children}
				</SidebarContentLayout>
				<div className="mt-5 text-xs text-hh-muted">
					<a
						href={COMMUNITY_FEEDBACK_FORM_URL}
						target="_blank"
						rel="noreferrer"
						className="transition-colors hover:text-hh-ink"
					>
						{COMMUNITY_FEEDBACK_FORM_LABEL}
					</a>
				</div>
			</div>
		</div>
	);
}
