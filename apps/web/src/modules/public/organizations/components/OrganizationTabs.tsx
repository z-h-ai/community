"use client";

import { cn } from "@community/lib-shared/utils";
import { useTranslations } from "next-intl";
import { useRouter, useSearchParams } from "next/navigation";
import {
	type OrganizationTabKey,
	isOrganizationTabKey,
} from "./organization-tabs-shared";

export type { OrganizationTabKey } from "./organization-tabs-shared";

interface OrganizationTabsProps {
	slug: string;
	defaultTab: OrganizationTabKey;
}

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

	return (
		<>
			<div className="hidden lg:block">
				<div className="glass-panel inline-flex gap-2 rounded-full p-2">
					{tabs.map((tab) => (
						<button
							key={tab.key}
							type="button"
							onClick={() => handleTabChange(tab.key)}
							className={cn(
								"spring-press rounded-full px-4 py-2 text-sm font-medium transition-all",
								activeTab === tab.key
									? "bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] text-white shadow-subtle"
									: "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
							)}
						>
							{tab.label}
						</button>
					))}
				</div>
			</div>

			<div className="sticky top-0 z-30 pt-3 lg:hidden">
				<div className="glass-panel flex gap-2 rounded-[1.5rem] p-2">
					{tabs.map((tab) => (
						<button
							key={tab.key}
							type="button"
							onClick={() => handleTabChange(tab.key)}
							className={cn(
								"spring-press flex-1 rounded-full px-3 py-2 text-sm font-medium transition-all",
								activeTab === tab.key
									? "bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] text-white shadow-subtle"
									: "text-muted-foreground hover:bg-accent/70 hover:text-foreground",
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
