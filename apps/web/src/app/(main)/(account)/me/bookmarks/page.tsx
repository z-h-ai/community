"use client";

import { Button } from "@community/ui/ui/button";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { Eye, Heart, MessageCircle, ExternalLink } from "lucide-react";
import Link from "next/link";
import { ProjectBookmarkButton } from "@community/ui/ui/project-bookmark-button";
import { projectStageLabels } from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import {
	HH_CANVAS,
	HH_CARD,
	HH_CARD_DASHED,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@account/events/components/huahuo-events";
import { EventBookmarksTab } from "@/modules/public/events/components/event-bookmarks-tab";
import { useTranslations } from "next-intl";
import {
	useProjectBookmarksQuery,
	useEventBookmarksQuery,
} from "@community/lib-client/api/api-hooks";
import { useAuthStatus } from "@/hooks/useAuthStatus";
import { redirect } from "next/navigation";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

/**
 * P040 我的收藏 · 花火化（工单 IMPL-R1-08，取值 docs/design-system/rules/huahuo-derived-v1.md）
 *
 * - 页头 `.page-head`：.h1 30px/800 + 14px muted 副文（HH_PAGE_TITLE/HH_PAGE_SUB）；
 *   画布 HH_CANVAS（bg-hh-bg #FAFAF8）+ 版心 HH_PAGE_SHELL（1040px）；移动保留
 *   pb-20 让位 TabBar（布局行为零变化）。
 * - 标签页：§10.4 `.seg` 语言（surface 底 + --shadow 胶囊容器、选中 ink 底白字）。
 * - 收藏卡：§10.2 `.card`（surface/1px line/24px 圆角）+ 可点卡 hover 抬升（§10.2 a.card）；
 *   阶段标签走 §10.5 `.tag` 三色（花火无红色系，零红替换旧 projectStageColors 调色板，
 *   shared project-stage.ts 禁碰不改，映射在页内完成）。
 * - 空集合/无记录反馈：§10.2 `.card.dashed` 空态 + 主 CTA 橙胶囊（§10.1 .btn-primary）。
 * - 行为零变化：取数 hooks、tab URL 状态、`redirect("/auth/signin")` 守卫（既有目标
 *   路由缺失属既有现象，工单边界外不改）、MobilePageHeader 消费（本体属 S-06 禁碰）、
 *   EventBookmarksTab/ProjectBookmarkButton 只消费不改。
 */

/** 值表 §10.4 `.seg button.on`：选中 ink 底白字（页内标签页触发器） */
const HH_TABS_TRIGGER =
	"h-8 flex-1 rounded-full border-transparent px-3.5 text-[13px] font-semibold text-hh-muted shadow-none transition-[background,color,box-shadow] duration-200 data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none data-[state=active]:hover:bg-hh-selected hover:bg-hh-fill hover:text-hh-ink md:flex-none";

/** 值表 §10.4 `.seg` 容器：inline-flex、surface 底、--shadow、圆角 999px、padding 3px */
const HH_TABS_LIST =
	"grid w-full grid-cols-2 gap-1 rounded-full border-0 bg-hh-surface p-1 shadow-hh md:w-fit md:grid-cols-none md:flex";

/**
 * 项目阶段 → 花火三色标签（值表 §10.5；沿用 B06 hhStatusTagClass 三色口径：
 * hot=活跃、warn=早期/待验证、muted=收尾，花火无红色系）。
 * shared `projectStageColors`（旧 tailwind 调色板）禁碰，故在页内映射。
 */
const HH_STAGE_TAG: Record<string, string> = {
	IDEA_VALIDATION: HH_TAG_WARN,
	DEVELOPMENT: HH_TAG_WARN,
	LAUNCH: HH_TAG_HOT,
	GROWTH: HH_TAG_HOT,
	MONETIZATION: HH_TAG_MUTED,
	FUNDING: HH_TAG_MUTED,
	COMPLETED: HH_TAG_MUTED,
};

/** 值表 §10.1 `.btn-ghost .btn-sm`：32px ghost 胶囊（行内「查看项目」） */
const HH_BTN_GHOST_SM =
	"gap-1.5 rounded-full border-transparent bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg";

/** 值表 §10.1 `.btn-primary`：40px 橙胶囊（空态主 CTA「去发现项目」） */
const HH_BTN_PRIMARY =
	"mt-4 rounded-full border-transparent bg-none bg-hh-orange px-[18px] text-sm font-semibold text-hh-white shadow-hh-primary hover:bg-hh-orange-d hover:text-hh-white hover:shadow-[var(--hh-shadow-primary-hover)]";

/** 值表 §2.2 13px muted（卡内说明行） */
const HH_CARD_META = "text-[13px] leading-[1.6] text-hh-muted";

function BookmarksPageContent() {
	const t = useTranslations("bookmarks");
	const { user, isLoading: authLoading } = useAuthStatus();
	const searchParams = useSearchParams();
	const [activeTab, setActiveTab] = useState("projects");

	// 使用 TanStack Query hooks 获取数据
	const {
		data: projectBookmarks = [],
		isLoading: projectsLoading,
		error: projectsError,
	} = useProjectBookmarksQuery();

	const {
		data: eventBookmarks = [],
		isLoading: eventsLoading,
		error: eventsError,
	} = useEventBookmarksQuery();

	useEffect(() => {
		const tab = searchParams.get("tab");
		if (tab && ["projects", "events"].includes(tab)) {
			setActiveTab(tab);
		}
	}, [searchParams]);

	// 如果用户未登录，重定向
	if (authLoading) {
		return (
			<>
				<MobilePageHeader title={t("title")} />
				<div className={HH_CANVAS}>
					<div className={cn(HH_PAGE_SHELL, "pb-20 lg:pb-8")}>
						<div className="space-y-4">
							<Skeleton className="h-8 w-64 bg-hh-fill" />
							<Skeleton className="h-4 w-96 bg-hh-fill" />
							<div className="space-y-2">
								{[...Array(3)].map((_, i) => (
									<Skeleton
										key={i}
										className="h-32 w-full bg-hh-fill"
									/>
								))}
							</div>
						</div>
					</div>
				</div>
			</>
		);
	}

	if (!user) {
		redirect("/auth/signin");
		return null;
	}

	return (
		<>
			<MobilePageHeader title={t("title")} />
			<div className={HH_CANVAS}>
				<div className={cn(HH_PAGE_SHELL, "pb-20 lg:pb-8")}>
					<div className="mb-6">
						<h1 className={HH_PAGE_TITLE}>{t("title")}</h1>
						<p className={HH_PAGE_SUB}>{t("description")}</p>
					</div>

					<Tabs
						value={activeTab}
						onValueChange={setActiveTab}
						className="w-full"
					>
						<TabsList className={HH_TABS_LIST}>
							<TabsTrigger
								value="projects"
								className={HH_TABS_TRIGGER}
							>
								{t("projectBookmarks")} (
								{projectBookmarks.length})
							</TabsTrigger>
							<TabsTrigger
								value="events"
								className={HH_TABS_TRIGGER}
							>
								{t("eventBookmarks")} ({eventBookmarks.length})
							</TabsTrigger>
						</TabsList>

						<TabsContent value="projects" className="mt-6">
							{projectsLoading ? (
								<div className="space-y-4">
									{[...Array(3)].map((_, i) => (
										<div key={i} className={HH_CARD}>
											<div className="space-y-4">
												<Skeleton className="h-6 w-2/3 bg-hh-fill" />
												<Skeleton className="h-4 w-full bg-hh-fill" />
												<Skeleton className="h-4 w-3/4 bg-hh-fill" />
											</div>
										</div>
									))}
								</div>
							) : projectBookmarks.length === 0 ? (
								<div className={HH_CARD_DASHED}>
									<p className={HH_CARD_META}>
										{t("noProjectBookmarks")}
									</p>
									<Button asChild className={HH_BTN_PRIMARY}>
										<Link href="/projects">
											{t("discoverProjects")}
										</Link>
									</Button>
								</div>
							) : (
								<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
									{projectBookmarks.map((project: any) => (
										<div
											key={project.id}
											className={cn(
												HH_CARD,
												"flex flex-col gap-3 transition-[box-shadow] duration-[250ms] ease-hh hover:shadow-hh-lg",
											)}
										>
											<div>
												<h2 className="text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
													{project.title}
												</h2>
												<p className="mt-1 line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
													{project.subtitle}
												</p>
											</div>

											<div className="flex-1 space-y-3">
												<div className="flex items-center gap-2 text-sm">
													<span className="text-[13px] font-bold text-hh-ink">
														{t("stage")}:
													</span>
													{project.stage &&
														projectStageLabels[
															project.stage as keyof typeof projectStageLabels
														] && (
															<span
																className={
																	HH_STAGE_TAG[
																		project.stage as keyof typeof HH_STAGE_TAG
																	] ||
																	HH_TAG_MUTED
																}
															>
																{
																	projectStageLabels[
																		project.stage as keyof typeof projectStageLabels
																	]
																}
															</span>
														)}
												</div>

												<div
													className={cn(
														HH_CARD_META,
														"flex items-center gap-4",
													)}
												>
													<span className="inline-flex items-center gap-1">
														<Eye className="size-3.5" />
														{project.viewCount}
													</span>
													<span className="inline-flex items-center gap-1">
														<Heart className="size-3.5" />
														{project.likeCount}
													</span>
													<span className="inline-flex items-center gap-1">
														<MessageCircle className="size-3.5" />
														{project.commentCount}
													</span>
												</div>

												<div className={HH_CARD_META}>
													{t("createdAt")}:{" "}
													{new Date(
														project.createdAt,
													).toLocaleDateString()}
												</div>
											</div>

											<div className="mt-auto flex items-center justify-between border-t border-hh-line pt-3">
												<Button
													asChild
													size="sm"
													variant="outline"
													className={HH_BTN_GHOST_SM}
												>
													<Link
														href={`/projects/${project.shortId || project.id}`}
													>
														<ExternalLink className="size-3.5" />
														{t("viewProject")}
													</Link>
												</Button>

												<ProjectBookmarkButton
													projectId={project.id}
													initialBookmarked={true}
													isLoggedIn={true}
												/>
											</div>
										</div>
									))}
								</div>
							)}
						</TabsContent>

						<TabsContent value="events" className="mt-6">
							<EventBookmarksTab />
						</TabsContent>
					</Tabs>
				</div>
			</div>
		</>
	);
}

function BookmarksPageWithSuspense() {
	return (
		<Suspense
			fallback={
				<div className={HH_CANVAS}>
					<div className={cn(HH_PAGE_SHELL, "pb-20 lg:pb-8")}>
						<div className="space-y-4">
							<Skeleton className="h-8 w-64 bg-hh-fill" />
							<Skeleton className="h-4 w-96 bg-hh-fill" />
							<div className="space-y-2">
								{[...Array(3)].map((_, i) => (
									<Skeleton
										key={i}
										className="h-32 w-full bg-hh-fill"
									/>
								))}
							</div>
						</div>
					</div>
				</div>
			}
		>
			<BookmarksPageContent />
		</Suspense>
	);
}

export default function BookmarksPage() {
	return <BookmarksPageWithSuspense />;
}
