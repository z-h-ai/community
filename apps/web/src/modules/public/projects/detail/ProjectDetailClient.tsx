"use client";

import { EmptyState } from "@/modules/public/shared/components/EmptyState";
import { config } from "@community/config";
import { CommentSection } from "@community/ui/ui/comments";
import { Skeleton } from "@community/ui/ui/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ExternalLinkIcon, VideoIcon } from "lucide-react";
import Link from "next/link";
import { useCallback } from "react";
import { CreationExperience } from "./components/CreationExperience";
import { MobileBottomToolbar } from "./components/MobileBottomToolbar";
import { ProjectActions } from "./components/ProjectActions";
import { ProjectDescription } from "./components/ProjectDescription";
import { ProjectHero } from "./components/ProjectHero";
import { ProjectMilestones } from "./components/ProjectMilestones";
import { ProjectScreenshots } from "./components/ProjectScreenshots";
import { ProjectSidebar } from "./components/ProjectSidebar";
import { TeamRecruitment } from "./components/TeamRecruitment";
import {
	useProjectDetail,
	useRelatedProjects,
} from "./hooks/useProjectDetailQueries";

/**
 * P102 项目详情（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉真值：值表 §1.1 画布 bg #FAFAF8；§3 版心 1040px（.page）；页内吸顶返回条
 * 用 `.tabs` 玻璃语言（rgba(250,250,248,.94)+blur10，§9.4）；详情栅格沿用
 * 内容 8 栏 + 侧栏 4 栏（值表 `.wd` 详情版型推导，lg=901px）。
 *
 * 语义分离红线（B17/P102 业务断言）：本页所有区块都是「项目」自身口径——
 * 介绍/里程碑/招募/经验来自 project 字段，侧栏「更多作品」是同作者的其他
 * project（链接 /projects/:id），页脚计数是 project 的 likeCount/commentCount。
 * 不引入任何投稿（submission）语义：无投稿状态、无投稿计数、无活动投稿卡
 * （B01 WorksSection 的 submission 卡语义不进本页）。
 *
 * 行为基线：useProjectDetail/useRelatedProjects 数据流、isOwner 判定、
 * ProjectScreenshots/Actions/Sidebar/MobileBottomToolbar 的 props、
 * CommentSection entityType="PROJECT" 不变。
 * W7 增改：CommentSection 补 onCountChange 回写详情缓存（ProjectHero 评论计数
 * 发评论后即时更新）；isOwner 判定结果驱动 Actions/MobileBottomToolbar 的
 * owner「删除」入口（useProjectDelete）。
 */

// 处理图片URL，确保有正确的协议前缀
const getImageUrl = (imageUrl: string | null) => {
	if (!imageUrl) {
		return null;
	}
	if (imageUrl.startsWith("http://") || imageUrl.startsWith("https://")) {
		return imageUrl;
	}
	if (imageUrl.startsWith("/")) {
		return imageUrl;
	}
	const s3Endpoint = config.storage.endpoints.public;
	return `${s3Endpoint}/${imageUrl}`;
};

interface ProjectDetailClientProps {
	projectId: string;
	currentUserId?: string;
	initialData?: any;
}

export function ProjectDetailClient({
	projectId,
	currentUserId,
	initialData,
}: ProjectDetailClientProps) {
	const {
		data: project,
		isLoading,
		error,
		isFetching,
	} = useProjectDetail(projectId, initialData);
	const {
		data: relatedProjects,
		isLoading: isLoadingRelated,
		error: relatedError,
	} = useRelatedProjects(projectId);
	const queryClient = useQueryClient();

	// W7（P2）：评论计数回写详情缓存——ProjectHero 的「N 评论」读 project._count.comments
	// （详情 staleTime 5min），照 posts 域 PostDetail 的 onCountChange 写法同步，
	// 发/删评论后评论计数即时更新（先例 PostDetail.handleCountChange）
	const handleCommentCountChange = useCallback(
		(count: number) => {
			queryClient.setQueriesData(
				{ queryKey: ["project", projectId] },
				(oldData: any) =>
					oldData
						? {
								...oldData,
								_count: { ...oldData._count, comments: count },
							}
						: oldData,
			);
		},
		[projectId, queryClient],
	);

	if (isLoading) {
		return <ProjectDetailSkeleton />;
	}

	if (error) {
		return (
			<div className="min-h-screen bg-hh-bg pb-24 lg:pb-0">
				<ProjectPageHeader title="项目详情" />
				<div className="mx-auto w-full max-w-[1040px] px-4 py-6 lg:px-8 lg:py-8">
					<EmptyState
						title="加载项目失败"
						description="请检查网络后重试。"
						action={
							<button
								onClick={() => window.location.reload()}
								className="inline-flex h-8 items-center justify-center rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-shadow duration-200 ease-hh hover:shadow-hh-lg"
							>
								重新加载
							</button>
						}
					/>
				</div>
			</div>
		);
	}

	if (!project) {
		return (
			<div className="min-h-screen bg-hh-bg pb-24 lg:pb-0">
				<ProjectPageHeader title="项目详情" />
				<div className="mx-auto w-full max-w-[1040px] px-4 py-6 lg:px-8 lg:py-8">
					<EmptyState
						title="项目不存在"
						description="该项目可能已被删除，或链接已失效。"
						action={
							<Link
								href="/projects"
								className="inline-flex h-8 items-center justify-center rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-shadow duration-200 ease-hh hover:shadow-hh-lg"
							>
								返回作品列表
							</Link>
						}
					/>
				</div>
			</div>
		);
	}

	const isOwner = currentUserId === project.userId;

	return (
		<div className="min-h-screen bg-hh-bg pb-24 lg:pb-0">
			<ProjectPageHeader title={project.title} />
			<div className="mx-auto w-full max-w-[1040px] px-4 pt-3 pb-20 lg:px-8 lg:pt-9 lg:pb-16">
				{/* 值表 §2.2 `.crumb`（GAP-10）：13px muted、gap 8px、下距 14px、hover ink */}
				<nav
					aria-label="面包屑"
					className="mb-3.5 flex items-center gap-2 text-[13px] text-hh-muted"
				>
					<Link
						href="/"
						className="shrink-0 transition-colors duration-[180ms] ease-hh hover:text-hh-ink"
					>
						首页
					</Link>
					<span aria-hidden="true">/</span>
					<Link
						href="/projects"
						className="shrink-0 transition-colors duration-[180ms] ease-hh hover:text-hh-ink"
					>
						作品
					</Link>
					<span aria-hidden="true">/</span>
					<span className="min-w-0 truncate">{project.title}</span>
				</nav>

				{/* Fetching indicator */}
				{isFetching && project && (
					<div className="mb-4 rounded-[14px] border border-hh-line bg-hh-fill px-4 py-3">
						<div className="flex items-center gap-3">
							<div className="h-4 w-4 animate-spin rounded-full border-2 border-hh-muted border-t-transparent" />
							<span className="font-brand text-[11px] text-hh-muted">
								正在更新项目信息...
							</span>
						</div>
					</div>
				)}

				{/* 12-col grid: content 8 + sidebar 4 */}
				<div className="relative grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
					{/* Left: Content (8 cols) */}
					<div className="lg:col-span-8">
						{/* Hero with Desktop Actions */}
						<div className="flex items-start justify-between gap-4">
							<div className="flex-1">
								<ProjectHero
									project={project}
									isOwner={isOwner}
								/>
							</div>
							<ProjectActions
								projectId={project.id}
								projectUrl={project.url}
								isOwner={isOwner}
								currentUserId={currentUserId}
								userLike={project.userLike}
								likeCount={project.likeCount}
								userBookmark={project.userBookmark}
							/>
						</div>

						{/* Banner Image / Screenshots */}
						<div className="mb-8">
							<ProjectScreenshots
								screenshots={project.screenshots || []}
								projectTitle={project.title}
								seedId={project.id}
							/>
						</div>

						{/* Demo Video */}
						{project.demoVideoUrl && (
							<div className="mb-8">
								<a
									href={project.demoVideoUrl}
									target="_blank"
									rel="noopener noreferrer"
									className="inline-flex h-10 items-center gap-1.5 rounded-full bg-none bg-hh-primary px-[18px] text-sm font-semibold text-hh-white shadow-hh-primary transition-shadow duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)]"
								>
									<VideoIcon className="h-3.5 w-3.5" />
									观看演示视频
									<ExternalLinkIcon className="h-3.5 w-3.5" />
								</a>
							</div>
						)}

						{/* Content sections */}
						<div className="space-y-8">
							<ProjectDescription
								description={project.description}
							/>
							<ProjectMilestones
								milestones={project.milestones || []}
							/>
							<TeamRecruitment
								isRecruiting={project.isRecruiting}
								teamDescription={project.teamDescription}
								teamSkills={project.teamSkills || []}
								teamSize={
									project.teamSize
										? Number(project.teamSize)
										: null
								}
								contactInfo={project.contactInfo}
							/>
							<CreationExperience
								creationExperience={project.creationExperience}
							/>
						</div>
					</div>

					{/* Right: Sticky Sidebar (4 cols, desktop only) */}
					<ProjectSidebar
						project={project}
						relatedProjects={relatedProjects}
						isLoadingRelated={isLoadingRelated}
						relatedError={relatedError}
						getImageUrl={getImageUrl}
					/>
				</div>

				{/* Comments */}
				<div className="mt-12">
					<CommentSection
						entityType="PROJECT"
						entityId={project.id}
						currentUserId={currentUserId}
						placeholder="分享你对这个作品的想法..."
						showStats={true}
						allowReplies={true}
						onCountChange={handleCommentCountChange}
					/>
				</div>
			</div>

			{/* Mobile Bottom Toolbar */}
			<MobileBottomToolbar
				projectId={project.id}
				projectUrl={project.url}
				isOwner={isOwner}
				currentUserId={currentUserId}
				userLike={project.userLike}
				likeCount={project.likeCount}
				userBookmark={project.userBookmark}
			/>
		</div>
	);
}

/**
 * 页内吸顶返回条（值表 §9.4 `.tabs` 玻璃面 + §10.3 focus 语言）：
 * sticky top-0 h-12、glass-tabs 底、blur 10px、下边 1px line；返回钮与
 * MobilePageHeader 同语言（36px 项、圆角 10px、muted → hover fill/ink）。
 * 本组件是 P102 页内私有头（页面域文件，非共享 MobilePageHeader）。
 */
function ProjectPageHeader({ title }: { title: string }) {
	return (
		<nav className="sticky top-0 z-30 flex h-12 items-center justify-between border-b border-hh-line bg-hh-glass-tabs px-4 backdrop-blur-[10px] lg:px-8">
			<div className="flex items-center gap-3">
				<Link
					href="/projects"
					className="flex h-8 w-8 items-center justify-center rounded-[10px] text-hh-muted transition-colors duration-[180ms] ease-hh hover:bg-hh-fill hover:text-hh-ink focus-visible:border-hh-orange focus-visible:ring-hh-orange/15"
					aria-label="返回作品列表"
				>
					<ArrowLeft className="h-4 w-4" />
				</Link>
				<span className="line-clamp-1 max-w-[180px] truncate text-sm font-semibold text-hh-ink sm:max-w-xs">
					{title}
				</span>
			</div>
		</nav>
	);
}

function ProjectDetailSkeleton() {
	return (
		<div className="min-h-screen bg-hh-bg pb-24 lg:pb-0">
			<div className="mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
				<Skeleton className="mb-5 h-3 w-24 bg-hh-fill" />

				<div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:gap-8">
					<div className="lg:col-span-8">
						{/* Hero skeleton */}
						<div className="mb-6 rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh">
							<div className="mb-3 flex gap-2">
								<Skeleton className="h-6 w-16 rounded-full bg-hh-fill" />
								<Skeleton className="h-6 w-12 rounded-full bg-hh-fill" />
							</div>
							<Skeleton className="mb-3 h-9 w-3/4 bg-hh-fill" />
							<Skeleton className="mb-4 h-5 w-1/2 bg-hh-fill" />
							<div className="flex gap-3">
								<Skeleton className="h-6 w-20 rounded-full bg-hh-fill" />
								<Skeleton className="h-6 w-16 rounded-full bg-hh-fill" />
								<Skeleton className="h-6 w-16 rounded-full bg-hh-fill" />
							</div>
						</div>
						{/* Screenshots skeleton */}
						<div className="mb-8 grid grid-cols-1 gap-4 md:grid-cols-2">
							<Skeleton className="aspect-video w-full rounded-[24px] bg-hh-fill" />
							<Skeleton className="aspect-video w-full rounded-[24px] bg-hh-fill" />
						</div>
						{/* Content skeleton */}
						<div className="space-y-3">
							<Skeleton className="h-4 w-full bg-hh-fill" />
							<Skeleton className="h-4 w-full bg-hh-fill" />
							<Skeleton className="h-4 w-3/4 bg-hh-fill" />
						</div>
					</div>

					{/* Sidebar skeleton */}
					<div className="hidden lg:col-span-4 lg:block">
						<div className="space-y-4 rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh">
							<Skeleton className="h-10 w-full rounded-full bg-hh-fill" />
							<div className="flex items-center gap-3">
								<Skeleton className="h-10 w-10 rounded-full bg-hh-fill" />
								<div className="space-y-1.5">
									<Skeleton className="h-3 w-20 bg-hh-fill" />
									<Skeleton className="h-2.5 w-14 bg-hh-fill" />
								</div>
							</div>
							<Skeleton className="h-3 w-full bg-hh-fill" />
							<Skeleton className="h-3 w-full bg-hh-fill" />
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
