"use client";

import { useOrganizationBySlug } from "@/modules/public/organizations/hooks/useOrganizationBySlug";
import { OrganizationLogo } from "@/modules/shared/organizations/components/OrganizationLogo";
import { OrganizationSwitcher } from "@account/organizations/components/OrganizationSwitcher";
import { cn } from "@community/lib-shared/utils";
import { Loader2, Settings, UserPlus } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { OrganizationEvents } from "./OrganizationEvents";
import { OrganizationMembersTab } from "./OrganizationMembersTab";
import { OrganizationOverview } from "./OrganizationOverview";
import { type OrganizationTabKey, OrganizationTabs } from "./OrganizationTabs";
import { SparkWatermark } from "./SparkWatermark";
import {
	HH_BTN_GHOST,
	HH_BTN_ICON_SM,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_KICKER,
	HH_MUTED_TEXT,
	HH_NOTICE,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
	HH_PILL,
	HH_TAG_MUTED,
} from "./huahuo-organizations";
import { isOrganizationTabKey } from "./organization-tabs-shared";

interface OrganizationTabbedPageProps {
	slug: string;
	defaultTab: OrganizationTabKey;
	isMember: boolean;
	isMemberAdmin: boolean;
	/**
	 * DEF-ORG-001（B2）：查看者登录态 + 本人 PENDING 申请态（服务端会话同源），
	 * 驱动头部「申请加入」入口状态机：
	 * 成员 → 「已是组织成员」；已申请 → 「已申请 · 等待组织审核」；
	 * 已登录非成员 → 「申请加入」直达 apply；未登录 → 先跳登录再回 apply。
	 */
	isSignedIn: boolean;
	hasPendingApplication: boolean;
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
 * DEF-ORG-001（B2）：新增头部「申请加入」入口状态机（见 props 注释），
 * 摘要行下渲染，桌面/移动共用一行 flex-wrap，不改动既有 tab 行为。
 * DEF-ORG-004（B3）：PENDING 分支补「撤回申请」动作（WITHDRAWN 首个
 * 生产者链路的 UI 侧），成功后 router.refresh() 同源刷新四态。
 */
export function OrganizationTabbedPage({
	slug,
	defaultTab,
	isMember,
	isMemberAdmin,
	isSignedIn,
	hasPendingApplication,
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
	const router = useRouter();

	// DEF-ORG-004（B3）：PENDING 申请撤回入口——WITHDRAWN 此前无任何生产者，
	// 申请人无法撤回。撤回成功后 router.refresh() 让服务端四态同源刷新
	//（hasPendingApplication → false → 回到「申请加入」）。
	const [withdrawState, setWithdrawState] = useState<
		"idle" | "loading" | "done" | "error"
	>("idle");

	const handleWithdrawApplication = async () => {
		if (!organization || withdrawState === "loading") {
			return;
		}
		setWithdrawState("loading");
		try {
			const response = await fetch(
				"/api/organizations/applications/withdraw",
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ organizationId: organization.id }),
				},
			);
			if (response.ok) {
				setWithdrawState("done");
				router.refresh();
			} else {
				setWithdrawState("error");
			}
		} catch {
			setWithdrawState("error");
		}
	};

	useEffect(() => {
		localStorage.setItem("preferred-org-slug", slug);
	}, [slug]);

	// DEF-ORG-001（B2）：apply 页对未登录用户自带 redirectTo 登录跳转，
	// 匿名入口直接落登录页并回跳 apply，登录态入口直达 apply 表单。
	const applyHref = isSignedIn
		? `/orgs/${slug}/apply`
		: `/auth/login?redirectTo=${encodeURIComponent(`/orgs/${slug}/apply`)}`;
	const joinStatusPillClass = cn(
		HH_TAG_MUTED,
		"h-8 rounded-full px-3.5 text-[13px] font-semibold",
	);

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
			{/* G13-D V02：头部卡与内容卡统一 p-6，移动端内文左缘 37→41 对齐（此前 p-5 lg:p-6 造成 4px 失配） */}
			<div className={cn(HH_CARD, "relative mb-5 p-6")}>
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
								fullWidth
							/>
						) : (
							<div className="flex items-center gap-3">
								<OrganizationLogo
									name={organization.name}
									logoUrl={organization.logo}
									className="size-12 shrink-0 rounded-[16px] border border-hh-line"
								/>
								<div className="min-w-0">
									<p className={HH_KICKER}>组织主页</p>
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
					{/* DEF-ORG-001（B2）：申请加入入口（全站此前 0 入站，死路）。
					状态机：成员=已是成员；PENDING=审核中（不可点）；
					登录非成员=直达 apply；匿名=登录后回 apply。 */}
					<div className="mt-4 flex flex-wrap items-center gap-2">
						{isMember ? (
							<span className={joinStatusPillClass}>
								已是组织成员
							</span>
						) : hasPendingApplication ? (
							<>
								<span
									className={joinStatusPillClass}
									aria-label="申请审核中"
								>
									已申请 · 等待组织审核
								</span>
								{withdrawState === "done" ? (
									<span
										className={cn(HH_MUTED_TEXT, "text-xs")}
									>
										申请已撤回 · 可重新申请
									</span>
								) : (
									<>
										<button
											type="button"
											onClick={handleWithdrawApplication}
											disabled={
												withdrawState === "loading"
											}
											className={cn(
												HH_BTN_GHOST,
												HH_BTN_SM,
												"gap-1",
											)}
										>
											{withdrawState === "loading"
												? "撤回中…"
												: "撤回申请"}
										</button>
										{withdrawState === "error" ? (
											<span
												className={cn(
													HH_MUTED_TEXT,
													"text-xs",
												)}
											>
												撤回失败，请稍后重试
											</span>
										) : null}
									</>
								)}
							</>
						) : (
							<>
								<Link
									href={applyHref}
									className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
								>
									<UserPlus className="h-4 w-4" />
									申请加入
								</Link>
								{isSignedIn ? null : (
									<span
										className={cn(HH_MUTED_TEXT, "text-xs")}
									>
										登录后可申请加入
									</span>
								)}
							</>
						)}
					</div>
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
