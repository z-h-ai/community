"use client";

import { cn } from "@community/lib-shared/utils";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import {
	HH_STICKY_TABS_SURFACE,
	HH_TAB_ITEM_SELECTED,
	HH_TAB_ITEM_UNSELECTED,
} from "./huahuo-organizations";
import {
	type OrganizationTabKey,
	isOrganizationTabKey,
} from "./organization-tabs-shared";

export type { OrganizationTabKey } from "./organization-tabs-shared";

interface OrganizationTabsProps {
	slug: string;
	defaultTab: OrganizationTabKey;
}

/**
 * P098 顶层 tabs（overview/events/members，?tab= URL 状态）· IMPL-R1-09。
 *
 * 视觉：值表 §10.4 页内 tab 选中语言——未选中 muted / hover 底 fill，选中 =
 * ink 底白字（C-05：selected≠primary，页签选中禁橙）；项高 36px（.tabs a，
 * style.css:340）。移动吸顶底 = §9.4/§6 style.css:389 后置覆盖值
 * （rgba(250,250,248,.94)+blur10+tabs 投影），吸顶几何（top-0/z-30/pt-3）
 * 与断点（hidden lg:block / lg:hidden，lg=901px）保持原实现。
 * 行为零变化：handleTabChange 的 router.push 路径与 scroll:false 原样保留，
 * 刷新保留 ?tab= 由此实现。
 */
export function OrganizationTabs({ slug, defaultTab }: OrganizationTabsProps) {
	const t = useTranslations("organizations.tabs");
	const router = useRouter();
	const searchParams = useSearchParams();
	const rawTab = searchParams.get("tab");
	const activeTab = isOrganizationTabKey(rawTab) ? rawTab : defaultTab;

	const tabs: Array<{ key: OrganizationTabKey; label: string }> = [
		{ key: "overview", label: t("overview") },
		{ key: "events", label: t("events") },
		{ key: "members", label: t("members") },
	];

	const handleTabChange = (nextTab: OrganizationTabKey) => {
		if (nextTab === activeTab) return;
		const params = new URLSearchParams(searchParams.toString());
		params.set("tab", nextTab);
		router.push(`/orgs/${slug}?${params.toString()}`, { scroll: false });
	};

	const tabClass = (isActive: boolean) =>
		cn(
			"inline-flex h-9 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full px-4 text-sm font-semibold whitespace-nowrap transition-colors duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
			isActive ? HH_TAB_ITEM_SELECTED : HH_TAB_ITEM_UNSELECTED,
		);

	return (
		<>
			<div className="hidden lg:block">
				<div className="inline-flex gap-1">
					{tabs.map((tab) => (
						<button
							key={tab.key}
							type="button"
							onClick={() => handleTabChange(tab.key)}
							className={tabClass(activeTab === tab.key)}
						>
							{tab.label}
						</button>
					))}
				</div>
			</div>

			<div className="sticky top-0 z-30 pt-3 lg:hidden">
				<div
					className={cn(
						HH_STICKY_TABS_SURFACE,
						"flex gap-1 rounded-[20px] p-1.5",
					)}
				>
					{tabs.map((tab) => (
						<button
							key={tab.key}
							type="button"
							onClick={() => handleTabChange(tab.key)}
							className={cn(
								tabClass(activeTab === tab.key),
								"flex-1 px-3",
							)}
						>
							{tab.label}
						</button>
					))}
				</div>
			</div>
		</>
	);
}
