"use client";

import { GradientImage } from "@/modules/public/shared/components/GradientCover";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import type { ProjectStage } from "@community/lib-shared/prisma-enums";
import {
	getProjectStageLabel,
	projectStageColors,
	projectStageDescriptions,
	projectStageLabels,
} from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import { Card } from "@community/ui/ui/card";
import { EyeIcon, HeartIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ProjectInteractions } from "./ProjectInteractions";

export { projectStageLabels, projectStageColors, projectStageDescriptions };

interface Project {
	id: string;
	shortId?: string | null;
	title: string;
	description: string | null;
	subtitle?: string | null;
	stage: ProjectStage;
	featured: boolean;
	projectTags: string[];
	url?: string | null;
	screenshots?: string[];
	viewCount: number;
	likeCount: number;
	commentCount: number;
	likes?: Array<{ id: string }>;
	bookmarks?: Array<{ id: string }>;
	isRecruiting?: boolean;
	recruitmentTags?: string[];
	recruitmentStatus?: string | null;
	user: {
		id: string;
		name: string;
		username: string | null;
		image?: string | null;
		userRole?: string | null;
		customRole?: string | null;
		primarySkills?: string[] | null;
		availabilityStatus?: string | null;
		members?: Array<{
			organization: {
				id: string;
				name: string;
				slug: string;
				logo?: string | null;
			};
		}> | null;
	};
}

interface ProjectCardProps {
	project: Project;
	/**
	 * W2：是否渲染点赞/收藏浮层。「我的作品」列表含未完成项目，公开互动
	 * 接口对未完成项目返回 404「项目不存在或已下架」，作者在自己卡片上
	 * 点赞只会得到误导错误，故自己的列表传 false 抑制浮层。
	 */
	showInteractions?: boolean;
}

/**
 * P103 项目卡（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉（值表）：对齐 B01 P088 活动卡族——卡片语言 `.gcard`（padding 0、
 * overflow hidden、圆角 20px、封面 4:3、body `16px 18px 18px` gap 8px）；
 * hover 升 --shadow-lg 并 -3px（§10.2 可点卡；GAP-03 校准）；精选标签用实底橙
 * （primary=orange 只用于主行动/高亮）、招募标签用 `.tag hot`；阶段标签是
 * 项目自身的口径信息（`.tag` 默认 fill/muted，12px/600）。
 * 整卡唯一主链接（.stretch 语言）→ `/projects/{shortId||id}`；
 * 页脚计数是项目自身的 likeCount/viewCount——项目口径，非投稿（submission）
 * 口径（B17 红线：不把项目总数当投稿数，本卡不引入任何投稿计数）。
 */
const TAG_BASE =
	"inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

export function ProjectCard({
	project,
	showInteractions = true,
}: ProjectCardProps) {
	const t = useTranslations();
	const router = useRouter();
	const mainImage = project.screenshots?.[0];
	const projectHref = `/projects/${project.shortId || project.id}`;

	const stageLabel = project.stage
		? getProjectStageLabel(project.stage, t)
		: null;

	const metaLine =
		project.projectTags.slice(0, 3).join(" · ") ||
		project.subtitle ||
		project.description ||
		null;

	return (
		<Card
			className={cn(
				"group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-[20px] border border-hh-line bg-hh-surface p-0 shadow-hh",
				"transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[3px] hover:shadow-hh-lg",
				"focus-within:ring-[3px] focus-within:ring-hh-primary/40",
			)}
			tabIndex={0}
			role="article"
			aria-label={project.title}
			onClick={() => router.push(projectHref)}
		>
			{/* 封面（4:3，值表 .gcard 海报语言；PB-1 渐变占位：无图/加载失败露 hash 渐变+标题首字） */}
			<div className="relative aspect-[4/3] overflow-hidden bg-hh-fill">
				<GradientImage
					src={mainImage}
					seedId={project.id}
					title={project.title}
					className="absolute inset-0"
					imgClassName="object-cover transition-transform duration-500 ease-hh group-hover:scale-[1.04]"
					alt={project.title}
				/>
				{/* 精选标签（实底橙 = 主推高亮） */}
				{project.featured ? (
					<span
						className={cn(
							TAG_BASE,
							"absolute top-2 left-2 z-[2] bg-hh-primary text-hh-white shadow-[var(--hh-shadow-poster-feat)]",
						)}
					>
						精选
					</span>
				) : null}
				{/* 招募标签（.tag hot） */}
				{project.isRecruiting ? (
					<span
						className={cn(
							TAG_BASE,
							"absolute bottom-2 left-2 z-[2] bg-hh-orange-soft text-hh-orange-d",
						)}
					>
						<UsersIcon className="h-3 w-3" />
						招募中
					</span>
				) : null}
			</div>

			{/* 内容（body 16px 18px 18px） */}
			<div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
				<div className="flex items-start justify-between gap-2">
					<h3 className="line-clamp-1 text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
						{project.title}
					</h3>
					{stageLabel ? (
						<span
							className={cn(TAG_BASE, "bg-hh-fill text-hh-muted")}
						>
							{stageLabel}
						</span>
					) : null}
				</div>

				{/* GAP-03：说明两行截断（原单行 truncate 退出） */}
				{metaLine ? (
					<p className="line-clamp-2 text-[13px] leading-[1.5] text-hh-muted">
						{metaLine}
					</p>
				) : null}

				{/* Footer：作者 + 项目自身计数（项目口径，非投稿口径；GAP-03 去上边线） */}
				<div className="mt-auto flex items-center justify-between gap-2 pt-2">
					<div
						onClick={(e) => {
							e.preventDefault();
							e.stopPropagation();
						}}
						className="min-w-0"
					>
						<Link
							href={
								project.user.username
									? `/u/${project.user.username}`
									: "#"
							}
							className="flex items-center gap-1.5 truncate text-[13px] font-medium text-hh-muted transition-colors hover:text-hh-ink"
						>
							<UserAvatar
								name={project.user.name}
								avatarUrl={project.user.image}
								userId={project.user.id}
								className="h-5 w-5"
							/>
							<span className="truncate">
								{project.user.name}
							</span>
						</Link>
					</div>
					<div className="flex shrink-0 items-center gap-2 text-[13px] font-semibold text-hh-muted">
						<span className="flex items-center gap-1">
							<HeartIcon className="h-3.5 w-3.5" />
							{project.likeCount}
						</span>
						<span className="flex items-center gap-1">
							<EyeIcon className="h-3.5 w-3.5" />
							{project.viewCount}
						</span>
					</div>
				</div>
			</div>

			{/* 点赞/收藏（hover 浮层；z-2 压过整卡点击区）；own 列表抑制渲染（W2） */}
			{showInteractions ? (
				<div
					className="absolute top-2 right-2 z-[2] opacity-0 transition-opacity duration-200 group-hover:opacity-100 focus-within:opacity-100"
					onClick={(e) => {
						e.preventDefault();
						e.stopPropagation();
					}}
				>
					<ProjectInteractions
						projectId={project.id}
						initialLikeCount={project.likeCount}
						initialIsLiked={
							project.likes ? project.likes.length > 0 : false
						}
						initialIsBookmarked={
							project.bookmarks
								? project.bookmarks.length > 0
								: false
						}
						variant="overlay"
					/>
				</div>
			) : null}
		</Card>
	);
}
