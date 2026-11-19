"use client";

import { CardSkeleton } from "@/modules/public/shared/components/CardSkeleton";
import { EmptyState } from "@/modules/public/shared/components/EmptyState";
import { ProjectStage } from "@community/lib-shared/prisma-enums";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { useProjects } from "../hooks/useProjectQueries";
import { buildProjectsUrl, mergeProjectUrlParams } from "../lib/url-utils";
import { ProjectCard } from "./ProjectCard";
import {
	HH_CARD_DASHED,
	HH_DANGER_TEXT,
	HH_FILTER_PILL,
	HH_FILTER_PILL_DEFAULT,
	HH_FILTER_PILL_SELECTED,
	HH_PILLS,
} from "./huahuo-projects";

/**
 * P103 项目列表 · 筛选 + 列表（工单 IMPL-R1-11）
 *
 * 视觉：值表 §10.4 筛选 pill（高 32px、横 14px、13px/600、surface 底 + --shadow、
 * 无边框；选中 `.on` 底 ink 字白 —— C-05）；筛选行 flex-wrap 换行（沿用 B01
 * QA-01 修复口径，390 视口不横向溢出）；空态/错误态用橙系（D-7，花火无红色）。
 *
 * 数据面零改动：useProjects 查询参数、filterOptions 计数口径（totalProjects /
 * early/mature 均为项目数——项目域统计，非投稿数）、URL 构造与跳转全部原样。
 */
export function ProjectListWithFilters() {
	const t = useTranslations("projects");
	const urlSearchParams = useSearchParams();

	const currentParams = useMemo(
		() => ({
			stage: urlSearchParams?.get("stage") || undefined,
			search: urlSearchParams?.get("search") || undefined,
			organization: urlSearchParams?.get("organization") || undefined,
			sort: urlSearchParams?.get("sort") || undefined,
			sortOrder:
				(urlSearchParams?.get("sortOrder") as "asc" | "desc") ||
				undefined,
		}),
		[urlSearchParams],
	);

	const {
		data: projectsData,
		isLoading,
		error,
		isFetching,
	} = useProjects(currentParams);

	const projects = projectsData?.projects ?? [];
	const stats = projectsData?.stats ?? { stats: [], totalProjects: 0 };

	const stageParam = currentParams.stage;

	const stageStats = useMemo(() => {
		if (!stats.stats) return [];
		const statsMap = new Map(
			stats.stats.map((s: any) => [s.stage, s._count.stage]),
		);
		return Object.values(ProjectStage).map((stageValue) => ({
			stage: stageValue,
			count: statsMap.get(stageValue) || 0,
		}));
	}, [stats.stats]);

	const { earlyProjectsCount, matureProjectsCount } = useMemo(() => {
		const earlyStages: ProjectStage[] = [
			ProjectStage.IDEA_VALIDATION,
			ProjectStage.DEVELOPMENT,
			ProjectStage.LAUNCH,
		];
		const matureStages: ProjectStage[] = [
			ProjectStage.GROWTH,
			ProjectStage.MONETIZATION,
			ProjectStage.FUNDING,
			ProjectStage.COMPLETED,
		];
		return {
			earlyProjectsCount: stageStats
				.filter((s) => earlyStages.includes(s.stage))
				.reduce((sum, s) => sum + s.count, 0),
			matureProjectsCount: stageStats
				.filter((s) => matureStages.includes(s.stage))
				.reduce((sum, s) => sum + s.count, 0),
		};
	}, [stageStats]);

	const { totalProjects } = stats;

	if (error) {
		return (
			<div className={HH_CARD_DASHED}>
				<p className={cn("mb-4", HH_DANGER_TEXT)}>加载项目时出错</p>
				<Button
					onClick={() => window.location.reload()}
					variant="outline"
					className="h-8 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh hover:shadow-hh-lg"
				>
					重新加载
				</Button>
			</div>
		);
	}

	const filterOptions = [
		{
			value: undefined,
			label: `${t("filters.allProjects")} (${totalProjects})`,
			active: !stageParam,
		},
		{
			value: "featured",
			label: t("filters.featured") || "精选作品",
			active: stageParam === "featured",
		},
		{
			value: "recruiting",
			label: t("filters.recruiting") || "寻找团队",
			active: stageParam === "recruiting",
		},
		{
			value: "early",
			label: `${t("filters.early") || "早期项目"} (${earlyProjectsCount})`,
			active: stageParam === "early",
		},
		{
			value: "mature",
			label: `${t("filters.mature") || "成熟项目"} (${matureProjectsCount})`,
			active: stageParam === "mature",
		},
	];

	return (
		<div className="w-full space-y-4">
			{/* 筛选 pills（.pills 语言，flex-wrap 换行 → 390 不溢出） */}
			<div className={HH_PILLS}>
				{filterOptions.map((option) => (
					<Link
						key={option.value ?? "all"}
						href={buildProjectsUrl(
							mergeProjectUrlParams(currentParams, {
								stage: option.value,
							}),
						)}
						className={cn(
							HH_FILTER_PILL,
							option.active
								? HH_FILTER_PILL_SELECTED
								: HH_FILTER_PILL_DEFAULT,
						)}
					>
						{option.label}
					</Link>
				))}
			</div>

			{isLoading && !projectsData ? (
				<CardSkeleton
					count={6}
					className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
				/>
			) : (
				<div className="relative">
					{isFetching && projectsData && (
						<div className="fixed top-0 right-0 left-0 z-50 h-0.5 bg-hh-primary/20">
							<div
								className="h-full bg-hh-primary"
								style={{
									animation:
										"loading 1s ease-in-out infinite",
									background:
										"linear-gradient(90deg, transparent, currentColor, transparent)",
									backgroundSize: "50% 100%",
								}}
							/>
						</div>
					)}

					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{projects.map((project: any) => (
							<ProjectCard
								key={project.id}
								project={{
									...project,
									user: {
										...project.user,
										members:
											project.user.members?.map(
												(member: any) => ({
													...member,
													organization: {
														...member.organization,
														slug:
															member.organization
																.slug ||
															member.organization
																.id,
													},
												}),
											) || null,
									},
								}}
							/>
						))}
					</div>
				</div>
			)}

			{!isLoading && projects.length === 0 && (
				<EmptyState
					title="没有找到相关项目"
					description={t("empty.message")}
					action={
						<div className="flex items-center justify-center gap-2">
							<Button
								asChild
								variant="outline"
								className="h-8 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh hover:shadow-hh-lg"
							>
								<Link href="/projects">
									{t("empty.viewAll")}
								</Link>
							</Button>
							<Button
								asChild
								className="h-8 rounded-full border-0 bg-none bg-hh-primary px-3.5 text-[13px] font-semibold text-hh-white shadow-hh-primary"
							>
								<Link href="/projects/create">创建项目</Link>
							</Button>
						</div>
					}
				/>
			)}
		</div>
	);
}
