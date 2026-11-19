import { projectStageLabels } from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import { Skeleton } from "@community/ui/ui/skeleton";
import type { ProjectStage } from "@prisma/client";
import {
	CalendarIcon,
	ExternalLinkIcon,
	HeartIcon,
	RefreshCwIcon,
	UserIcon,
} from "lucide-react";
import Link from "next/link";
import {
	HH_BTN_PRIMARY,
	HH_CARD,
	HH_MUTED_TEXT_EMPTY,
	HH_TAG_MUTED,
} from "../../components/huahuo-projects";

interface User {
	id: string;
	name: string;
	username: string;
	image?: string | null;
	userRoleString?: string | null;
}

interface RelatedProject {
	id: string;
	shortId?: string | null;
	title: string;
	subtitle?: string | null;
	description: string;
	stage?: string | null;
	_count: {
		likes: number;
	};
}

interface ProjectSidebarProps {
	project: {
		id: string;
		url?: string | null;
		createdAt: string;
		updatedAt: string;
		user: User;
	};
	relatedProjects?: RelatedProject[];
	isLoadingRelated: boolean;
	relatedError: Error | null;
	getImageUrl: (imageUrl: string | null) => string | null;
}

/**
 * P102 详情侧栏（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉：§10.2 `.card`（24px 圆角/1px line/--shadow）sticky 承载；「访问作品」
 * 走 §10.1 `.btn-primary`（橙 + 橙投影）；分区标题 §2.2 `.crumb` muted；
 * 行内 hover 用 fill（§10.4 hover 语言）；「更多作品」行内 stage tag 走
 * `.tag` 默认（fill 底 muted 字，弃旧彩虹 projectStageColors）。
 *
 * 语义分离：本侧栏只描述项目作者与其**其他项目**（链接 /projects/:id、
 * 计数是 project likeCount）——不是活动投稿（B01 WorksSection 语义不进本页）。
 * 数据面零改动：所有 Link href、日期、计数、props 全部原样。
 */
export function ProjectSidebar({
	project,
	relatedProjects,
	isLoadingRelated,
	relatedError,
	getImageUrl,
}: ProjectSidebarProps) {
	return (
		<div className="relative hidden lg:col-span-4 lg:block">
			<div
				className={cn(
					HH_CARD,
					"max-h-[calc(100vh-2.5rem)] space-y-5 overflow-y-auto p-5 lg:sticky lg:top-5", // GAP-10 sticky top-5
				)}
			>
				{/* Visit CTA */}
				{project.url && (
					<a
						href={project.url}
						target="_blank"
						rel="noopener noreferrer"
						className={cn(HH_BTN_PRIMARY, "w-full")}
					>
						访问作品
						<ExternalLinkIcon className="h-3.5 w-3.5" />
					</a>
				)}

				{/* Creator */}
				<div>
					<div className="mb-3 text-[13px] text-hh-muted">作者</div>
					<Link
						href={`/u/${project.user.username || project.user.id}`}
						className="flex items-center gap-3 rounded-[10px] p-2 transition-colors duration-200 ease-hh hover:bg-hh-fill"
					>
						{project.user.image ? (
							<img
								src={
									getImageUrl(project.user.image) || undefined
								}
								alt={project.user.name}
								className="h-10 w-10 rounded-full border border-hh-line"
							/>
						) : (
							<div className="flex h-10 w-10 items-center justify-center rounded-full border border-hh-line bg-hh-fill">
								<UserIcon className="h-5 w-5 text-hh-muted" />
							</div>
						)}
						<div>
							<div className="text-[13px] font-bold text-hh-ink">
								{project.user.name}
							</div>
							<div className="text-xs text-hh-muted">
								{project.user.userRoleString || "社区成员"}
							</div>
						</div>
					</Link>
				</div>

				{/* Info rows */}
				<div className="space-y-1 text-sm">
					<div className="flex items-start gap-3 rounded-[10px] p-2 transition-colors duration-200 ease-hh hover:bg-hh-fill">
						<div className="mt-0.5 w-5 text-center text-hh-muted">
							<CalendarIcon className="h-4 w-4" />
						</div>
						<div>
							<div className="text-[13px] font-bold text-hh-ink">
								创建时间
							</div>
							<div className="text-xs text-hh-muted">
								{new Date(project.createdAt).toLocaleDateString(
									"zh-CN",
								)}
							</div>
						</div>
					</div>
					<div className="flex items-start gap-3 rounded-[10px] p-2 transition-colors duration-200 ease-hh hover:bg-hh-fill">
						<div className="mt-0.5 w-5 text-center text-hh-muted">
							<RefreshCwIcon className="h-4 w-4" />
						</div>
						<div>
							<div className="text-[13px] font-bold text-hh-ink">
								最后更新
							</div>
							<div className="text-xs text-hh-muted">
								{new Date(project.updatedAt).toLocaleDateString(
									"zh-CN",
								)}
							</div>
						</div>
					</div>
				</div>

				{/* Related Projects */}
				{(isLoadingRelated ||
					relatedError ||
					(relatedProjects && relatedProjects.length > 0)) && (
					<div className="border-t border-hh-line pt-4">
						<div className="mb-3 text-[13px] text-hh-muted">
							更多作品
						</div>
						{isLoadingRelated ? (
							<div className="space-y-3">
								{Array.from({ length: 3 }).map((_, i) => (
									<div
										key={i}
										className="rounded-[14px] border border-hh-line p-2"
									>
										<Skeleton className="mb-1.5 h-3.5 w-full bg-hh-fill" />
										<Skeleton className="mb-1.5 h-3 w-2/3 bg-hh-fill" />
										<Skeleton className="h-3 w-1/3 bg-hh-fill" />
									</div>
								))}
							</div>
						) : relatedError ? (
							<p className={HH_MUTED_TEXT_EMPTY}>加载失败</p>
						) : (
							<div className="space-y-2">
								{relatedProjects?.map((otherProject) => (
									<Link
										key={otherProject.id}
										href={`/projects/${otherProject.shortId || otherProject.id}`}
										className="group block rounded-[14px] border border-hh-line p-2 transition-colors duration-200 ease-hh hover:bg-hh-fill"
									>
										<h4 className="mb-0.5 line-clamp-1 break-words text-[13px] font-bold text-hh-ink">
											{otherProject.title}
										</h4>
										<p className="mb-1.5 line-clamp-2 break-words text-xs leading-[1.6] text-hh-muted">
											{otherProject.subtitle ||
												otherProject.description}
										</p>
										<div className="flex items-center justify-between">
											{otherProject.stage ? (
												<span className={HH_TAG_MUTED}>
													{projectStageLabels[
														otherProject.stage as ProjectStage
													] || otherProject.stage}
												</span>
											) : (
												<div />
											)}
											<div className="flex items-center gap-1 text-xs font-semibold text-hh-ink">
												<HeartIcon className="h-3 w-3" />
												{otherProject._count.likes}
											</div>
										</div>
									</Link>
								))}
								<Link
									href={`/u/${project.user.username || project.user.id}`}
									className="block pt-1 text-xs font-semibold text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
								>
									查看所有作品 →
								</Link>
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
}
