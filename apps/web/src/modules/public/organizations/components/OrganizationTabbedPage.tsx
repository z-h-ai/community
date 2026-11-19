"use client";

import { useOrganizationBySlug } from "@/modules/public/organizations/hooks/useOrganizationBySlug";
import { OrganizationLogo } from "@/modules/shared/organizations/components/OrganizationLogo";
import { OrganizationSwitcher } from "@account/organizations/components/OrganizationSwitcher";
import { cn } from "@community/lib-shared/utils";
import { Loader2, Settings } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { OrganizationEvents } from "./OrganizationEvents";
import { OrganizationMembersTab } from "./OrganizationMembersTab";
import { OrganizationOverview } from "./OrganizationOverview";
import { type OrganizationTabKey, OrganizationTabs } from "./OrganizationTabs";
import { SparkWatermark } from "./SparkWatermark";
import {
	HH_BTN_ICON_SM,
	HH_CARD,
	HH_KICKER,
	HH_MUTED_TEXT,
	HH_NOTICE,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
	HH_PILL,
} from "./huahuo-organizations";
import { isOrganizationTabKey } from "./organization-tabs-shared";

interface OrganizationTabbedPageProps {
	slug: string;
	defaultTab: OrganizationTabKey;
	isMember: boolean;
	isMemberAdmin: boolean;
}

/**
 * P098 组织公共详情（tab 容器）· 工单 IMPL-R1-09（花火形态）
 *
 * 视觉：§10.2 `.card`（24px 圆角 / 1px line / surface / shadow-hh）作为详情
 * 头部容器；组织名 `.h1` 30/800/-.01em；眉题 `.kicker` 12/700/.14em orange；
 * 「发现组织」回发现入口用 `.pill` 胶囊、组织设置入口用 32px 圆形 ghost。
 * 行为零变化红线：?tab= URL 状态、localStorage preferred-org-slug 写入、
 * 多组织切换（OrganizationSwitcher，跨模块文件不在本批白名单，只读）、
 * 三 tab 渲染条件与去向全部保持原实现。
 */
export function OrganizationTabbedPage({
	slug,
	defaultTab,
	isMember,
	isMemberAdmin,
}: OrganizationTabbedPageProps) {
	const {
		data: organization,
		isLoading,
		error,
	} = useOrganizationBySlug(slug);
	const searchParams = useSearchParams();
	const currentTab = searchParams.get("tab");
	const activeTab = isOrganizationTabKey(currentTab)
		? currentTab
		: defaultTab;

	useEffect(() => {
		localStorage.setItem("preferred-org-slug", slug);
	}, [slug]);

	if (isLoading) {
		return (
			<div className={HH_PAGE_SHELL}>
				<div className="flex items-center justify-center py-16">
					<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
				</div>
			</div>
		);
	}

	if (error || !organization) {
		return (
			<div className={HH_PAGE_SHELL}>
				<div className={HH_NOTICE}>组织信息加载失败，请稍后重试。</div>
			</div>
		);
	}

	return (
		<div className={HH_PAGE_SHELL}>
			{/* GAP-43：头部卡加 .spark-bg 花火水印（relative 只挂定位，
			不用 overflow-hidden——内部 sticky 移动端 tabs 依赖外层可滚动定位） */}
			<div className={cn(HH_CARD, "relative mb-5 p-5 lg:p-6")}>
				{/* 裁切层独立承担 overflow，水印不外溢也不影响 sticky */}
				<div
					aria-hidden
					className="pointer-events-none absolute inset-0 overflow-hidden"
				>
					<SparkWatermark className="absolute -right-[90px] -top-[90px] w-[220px] opacity-[0.18] lg:-right-[110px] lg:-top-[120px] lg:w-[440px]" />
				</div>
				<div className="mb-4 flex items-center justify-between gap-3">
					<div className="min-w-0">
						{isMember ? (
							<OrganizationSwitcher
								currentSlug={organization.slug}
								currentName={organization.name}
								currentLogo={organization.logo}
								linkSuffix={`?tab=${activeTab}`}
							/>
						) : (
							<div className="flex items-center gap-3">
								<OrganizationLogo
									name={organization.name}
									logoUrl={organization.logo}
									className="size-12 shrink-0 rounded-[16px] border border-hh-line"
								/>
								<div className="min-w-0">
									<p className={HH_KICKER}>
										Organization Hub
									</p>
									<h1
										className={cn(
											HH_PAGE_TITLE,
											"mt-1.5 truncate",
										)}
									>
										{organization.name}
									</h1>
								</div>
							</div>
						)}
					</div>

					<div className="flex shrink-0 items-center gap-2">
						<Link href="/orgs" className={HH_PILL}>
							发现组织
						</Link>
						{isMemberAdmin ? (
							<Link
								href={`/orgs/${slug}/settings/general`}
								className={cn(
									HH_PILL,
									HH_BTN_ICON_SM,
									"text-hh-muted hover:text-hh-ink",
								)}
								aria-label="组织设置"
							>
								<Settings className="h-4 w-4" />
							</Link>
						) : null}
					</div>
				</div>

				<div className="mb-5">
					{isMember ? (
						<h1 className="sr-only">{organization.name}</h1>
					) : null}
					<p className={cn(HH_MUTED_TEXT, "max-w-3xl")}>
						{organization.summary || "组织主页"}
					</p>
				</div>

				<OrganizationTabs slug={slug} defaultTab={defaultTab} />
			</div>

			<div className="pt-1">
				{activeTab === "overview" ? (
					<OrganizationOverview organization={organization} />
				) : null}
				{activeTab === "events" ? (
					<OrganizationEvents
						organizationId={organization.id}
						organizationSlug={organization.slug}
					/>
				) : null}
				{activeTab === "members" ? (
					<OrganizationMembersTab
						slug={slug}
						isMember={isMember}
						isMemberAdmin={isMemberAdmin}
					/>
				) : null}
			</div>
		</div>
	);
}
