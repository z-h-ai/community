"use client";

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Skeleton } from "@community/ui/ui/skeleton";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { ProjectCard } from "./ProjectCard";
import {
	HH_CARD_DASHED,
	HH_DANGER_TEXT,
	HH_H3,
	HH_MUTED_TEXT_EMPTY,
} from "./huahuo-projects";

/**
 * P103 「我的作品」页签内容（工单 IMPL-R1-11）
 * 数据面零改动：/api/projects/my-projects 查询、错误重载、空态文案全部原样；
 * 仅把错误红（花火无红色系）与旧灰空态换成花火语言（D-7 / .card.dashed）。
 */
export function MyProjectsListContent() {
	const t = useTranslations("projects");

	// 获取用户的作品
	const { data, isLoading, error } = useQuery({
		queryKey: ["my-projects"],
		queryFn: async () => {
			const res = await fetch("/api/projects/my-projects");
			if (!res.ok) throw new Error("Failed to fetch my projects");
			return res.json();
		},
	});

	const projects = data?.projects || [];

	if (isLoading) {
		return (
			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
				{Array.from({ length: 6 }).map((_, i) => (
					<ProjectCardSkeleton key={i} />
				))}
			</div>
		);
	}

	if (error) {
		return (
			<div className={cn(HH_CARD_DASHED, "py-12")}>
				<p className={cn("mb-4", HH_DANGER_TEXT)}>
					{t("projects.myProjects.loadingError")}
				</p>
				<Button
					onClick={() => window.location.reload()}
					variant="outline"
					className="h-8 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh hover:shadow-hh-lg"
				>
					{t("projects.myProjects.reload")}
				</Button>
			</div>
		);
	}

	if (projects.length === 0) {
		return (
			<div className={HH_CARD_DASHED}>
				<svg
					className="mx-auto mb-4 h-10 w-10 text-hh-muted"
					fill="none"
					viewBox="0 0 24 24"
					stroke="currentColor"
					aria-hidden="true"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						strokeWidth={1.5}
						d="M20 13V6a2 2 0 00-2-2H6a2 2 0 00-2 2v7m16 0v5a2 2 0 01-2 2H6a2 2 0 01-2-2v-5m16 0h-2.586a1 1 0 00-.707.293l-2.414 2.414a1 1 0 01-.707.293h-3.172a1 1 0 01-.707-.293l-2.414-2.414A1 1 0 006.586 13H4"
					/>
				</svg>
				<h3 className={cn(HH_H3, "mb-2")}>
					{t("projects.myProjects.noProjects")}
				</h3>
				<p className={cn(HH_MUTED_TEXT_EMPTY, "mx-auto mb-1 max-w-md")}>
					{t("projects.myProjects.noProjectsDesc")}
				</p>
				<p className={HH_MUTED_TEXT_EMPTY}>
					前往项目管理页面创建您的第一个作品
				</p>
			</div>
		);
	}

	return (
		<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
			{projects.map((project: any) => (
				<ProjectCard
					key={project.id}
					// W2：自己的列表含未完成项目，公开互动接口会 404，抑制互动浮层
					showInteractions={false}
					project={{
						...project,
						user: {
							...project.user,
							members:
								project.user.members?.map((member: any) => ({
									...member,
									organization: {
										...member.organization,
										slug:
											member.organization.slug ||
											member.organization.id,
									},
								})) || null,
						},
					}}
				/>
			))}
		</div>
	);
}

// 项目卡片骨架屏组件（卡片语言：24px 圆角封面 + 标题 + 行）
function ProjectCardSkeleton() {
	return (
		<div className="animate-pulse rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh">
			<Skeleton className="aspect-[4/3] w-full rounded-none bg-hh-fill" />
			<div className="flex flex-col gap-2 px-[18px] pt-4 pb-[18px]">
				<Skeleton className="h-4 w-3/4 bg-hh-fill" />
				<Skeleton className="h-3 w-1/2 bg-hh-fill" />
				<div className="mt-1 flex items-center gap-2">
					<Skeleton className="h-5 w-5 rounded-full bg-hh-fill" />
					<Skeleton className="h-3 w-16 bg-hh-fill" />
				</div>
			</div>
		</div>
	);
}
