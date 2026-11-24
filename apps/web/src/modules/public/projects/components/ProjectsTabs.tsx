"use client";

import { MyProjectsListContent } from "@/modules/public/projects/components/MyProjectsListContent";
import { ProjectListWithFilters } from "@/modules/public/projects/components/ProjectListWithFilters";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { HH_PAGE_SUB, HH_PAGE_TITLE, HH_TAB_TRIGGER } from "./huahuo-projects";

/**
 * P103 项目发现 · 页签与页头（工单 IMPL-R1-11）
 *
 * 视觉真值：值表 §2.2 `.page-head`（.h1 30px/800 + 14px muted 副文）、§10.4
 * 分段器 `.seg`（容器 surface 圆角 999 p-1 + --shadow；触发项 28px、13px/600
 * muted；选中底 ink 字白 —— d-conflicts C-05：内容区页签选中 ≠ orange）。
 * 断点：lg=901px（C-03）；移动端页签不再隐藏，同一 `.seg` 语言全端可用，
 * 取消原「我的作品」替代条（信息重复，B01 EventsTabs 同口径先例）。
 *
 * 行为保持：游客不渲染页签，仅标题 + 全部列表；tab=my 经 `?tab=` 同步 URL
 * （resolveTab/handleTabChange/useEffect 同步逻辑零改动）。
 * 「创建作品」主 CTA 用橙胶囊（§10.1 .btn-primary，主行动=primary 橙）。
 */

interface ProjectsTabsProps {
	isAuthenticated: boolean;
}

export function ProjectsTabs({ isAuthenticated }: ProjectsTabsProps) {
	const t = useTranslations();
	const searchParams = useSearchParams();
	const router = useRouter();
	const pathname = usePathname();

	const resolveTab = (tabValue?: string | null) =>
		tabValue === "my" ? "my" : "all";

	const [activeTab, setActiveTab] = useState(
		resolveTab(searchParams?.get("tab")),
	);

	const handleTabChange = (value: string) => {
		setActiveTab(value);
		const params = new URLSearchParams(searchParams?.toString() || "");
		if (value === "all") {
			params.delete("tab");
		} else {
			params.set("tab", value);
		}
		const newURL = params.toString()
			? `${pathname}?${params.toString()}`
			: pathname;
		router.push(newURL);
	};

	useEffect(() => {
		setActiveTab(resolveTab(searchParams?.get("tab")));
	}, [searchParams]);

	if (!isAuthenticated) {
		return (
			<div className="w-full">
				<div className="mb-5">
					<h1 className={HH_PAGE_TITLE}>{t("projects.title")}</h1>
					<p className={HH_PAGE_SUB}>{t("projects.description")}</p>
				</div>
				<ProjectListWithFilters />
			</div>
		);
	}

	return (
		<Tabs
			value={activeTab}
			onValueChange={handleTabChange}
			className="w-full"
		>
			<div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
				<div className="flex items-center gap-3">
					<div>
						<h1 className={HH_PAGE_TITLE}>{t("projects.title")}</h1>
						<p className={HH_PAGE_SUB}>
							{t("projects.description")}
						</p>
					</div>
				</div>
				<div className="flex flex-col gap-3 md:flex-row md:items-center">
					<Button
						asChild
						size="sm"
						variant="pill"
						className={cn(
							"h-10 rounded-full bg-none bg-hh-primary px-[18px] text-sm font-semibold text-hh-white",
							"shadow-hh-primary transition-shadow duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)]",
							/*
							 * DEF-CROSS-05（B2）：移动端露出创建入口——原 `hidden md:inline-flex`
							 * 使 ≤md 视口无任何创建作品入口。改全视口可见：移动端随页头 flex-col
							 * 拉满为全宽胶囊（同下方分段器 w-full 口径，390px 不溢出、页面顶部
							 * 不与 TabBar 重叠），≥md 恢复内容宽（md:w-auto），桌面几何零回退。
							 */
							"w-full md:w-auto",
						)}
					>
						<Link href="/projects/create">
							<PlusIcon className="mr-1 h-3.5 w-3.5" />
							{t("projects.addProject")}
						</Link>
					</Button>
					{/* 分段器（.seg 语言，选中 ink；移动/桌面同一控件） */}
					<TabsList className="grid w-full grid-cols-2 rounded-full border border-hh-line bg-hh-surface p-1 shadow-hh md:w-auto">
						<TabsTrigger value="all" className={HH_TAB_TRIGGER}>
							{t("projects.filters.allProjects")}
						</TabsTrigger>
						<TabsTrigger value="my" className={HH_TAB_TRIGGER}>
							{t("projects.myProjects.title")}
						</TabsTrigger>
					</TabsList>
				</div>
			</div>

			<TabsContent value="all" className="mt-0">
				<ProjectListWithFilters />
			</TabsContent>

			<TabsContent value="my" className="mt-0">
				<MyProjectsListContent />
			</TabsContent>
		</Tabs>
	);
}
