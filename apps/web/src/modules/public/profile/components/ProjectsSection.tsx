import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_SEC_TITLE,
	HH_STACK,
	HH_STACK_AVATAR,
	HH_STAT_LABEL,
	HH_TAG_INK,
	HH_TAG_MUTED,
} from "@/modules/public/profile/components/huahuo-profile";
import { projectStageLabels } from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { ProjectStage } from "@prisma/client";
import {
	ExternalLinkIcon,
	EyeIcon,
	FolderOpen,
	HeartIcon,
	MessageCircleIcon,
} from "lucide-react";
import Link from "next/link";
import type { UserProfile } from "../types";

interface ProjectsSectionProps {
	user: UserProfile;
	currentUserId?: string;
	t: any;
}

function getSafeProjectStage(stage: any): ProjectStage {
	const validStages = [
		"IDEA_VALIDATION",
		"DEVELOPMENT",
		"LAUNCH",
		"GROWTH",
		"MONETIZATION",
		"FUNDING",
		"COMPLETED",
	];
	if (!stage || !validStages.includes(stage)) {
		return ProjectStage.IDEA_VALIDATION;
	}
	return stage as ProjectStage;
}

function getSafeProjectTags(tags: any): string[] {
	if (!tags || !Array.isArray(tags)) return [];
	return tags.filter((tag) => typeof tag === "string");
}

/**
 * V31-02 AC-1：项目卡描述展示前剥离 Markdown 标记为纯文本再截断——
 * 花火原型卡片描述为纯文本语言（展示层剥，不动数据）。
 */
function stripMarkdown(text: string): string {
	return text
		.replace(/^#{1,6}\s+/gm, "") // 行首标题 #
		.replace(/\*\*([^*]*)\*\*/g, "$1") // 粗体 **
		.replace(/__([^_]*)__/g, "$1") // 粗体 __
		.replace(/`+/g, "") // 行内/围栏代码反引号
		.replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1") // 链接 [text](url) → text
		.replace(/^[-*+]\s+/gm, "") // 行首列表标记
		.replace(/\s+/g, " ") // 换行与多空白折叠为单空格
		.trim();
}

/**
 * AC-12：项目卡协作者叠头像（值表 §10.2 `.stack`，原型 app.js:262 口径——
 * 排除页主本人后取成员首字/头像，无队友不渲染容器）。
 */
function getCollaborators(project: any, ownerId: string) {
	const rows = Array.isArray(project.members) ? project.members : [];
	return rows
		.map((row: any) => row?.user)
		.filter((member: any) => member?.id && member.id !== ownerId)
		.slice(0, 4);
}

export function ProjectsSection({
	user,
	currentUserId,
	t,
}: ProjectsSectionProps) {
	const isSelf = currentUserId === user.id;

	// Non-self with no projects: hide
	if (user.projects.length === 0 && !isSelf) {
		return null;
	}

	return (
		<div>
			{/* Section divider */}
			<div className="mb-4 flex items-center gap-4">
				<h3 className={HH_SEC_TITLE}>
					{t("userProfile.projects")} ({user.projects.length})
				</h3>
				<span aria-hidden className="h-px flex-1 bg-hh-line" />
			</div>

			{user.projects.length > 0 ? (
				<>
					<div className="grid gap-4 grid-cols-1 lg:grid-cols-2">
						{user.projects.slice(0, 6).map((project: any) => {
							const safeStage = getSafeProjectStage(
								project.stage,
							);
							const safeTags = getSafeProjectTags(
								project.projectTags,
							);
							const collaborators = getCollaborators(
								project,
								user.id,
							);

							return (
								<div
									key={project.id}
									className={cn(
										HH_CARD,
										HH_CARD_INTERACTIVE,
										"group p-6",
									)}
								>
									<Link
										href={`/projects/${project.shortId || project.id}`}
										className="block"
									>
										<div className="flex items-start justify-between mb-1">
											<h3
												className={cn(
													HH_H3,
													"line-clamp-1 transition-colors duration-200 ease-hh group-hover:text-hh-orange-d",
												)}
											>
												{project.title}
											</h3>
											<div className="flex gap-1.5 shrink-0 ml-2">
												{project.featured && (
													<span
														className={HH_TAG_INK}
													>
														{t(
															"userProfile.featured",
														)}
													</span>
												)}
												<span className={HH_TAG_MUTED}>
													{t(
														`userProfile.projectStages.${safeStage}`,
													) ||
														projectStageLabels[
															safeStage
														]}
												</span>
											</div>
										</div>
										{project.description && (
											<p className="mb-2 line-clamp-2 text-sm leading-[1.6] text-hh-muted">
												{stripMarkdown(
													project.description,
												)}
											</p>
										)}
										{safeTags.length > 0 && (
											<div className="flex flex-wrap gap-1 mb-2">
												{safeTags
													.slice(0, 3)
													.map(
														(
															tag: string,
															index: number,
														) => (
															<span
																key={index}
																className={
																	HH_TAG_MUTED
																}
															>
																{tag}
															</span>
														),
													)}
												{safeTags.length > 3 && (
													<span
														className={HH_TAG_MUTED}
													>
														+{safeTags.length - 3}
													</span>
												)}
											</div>
										)}
										<div
											className={cn(
												"flex items-center justify-between gap-4 tabular-nums",
												HH_STAT_LABEL,
											)}
										>
											<div className="flex items-center gap-4">
												<span className="flex items-center gap-1">
													<EyeIcon className="h-3 w-3" />
													{project.viewCount}
												</span>
												<span className="flex items-center gap-1">
													<HeartIcon className="h-3 w-3" />
													{project.likeCount}
												</span>
												<span className="flex items-center gap-1">
													<MessageCircleIcon className="h-3 w-3" />
													{project.commentCount}
												</span>
											</div>
											{collaborators.length > 0 && (
												<div className={HH_STACK}>
													{collaborators.map(
														(member: any) => (
															<span
																key={member.id}
																title={
																	member.name ||
																	undefined
																}
																className={
																	HH_STACK_AVATAR
																}
															>
																{member.image ? (
																	<img
																		src={
																			member.image
																		}
																		alt={
																			member.name ||
																			""
																		}
																		className="size-full rounded-full object-cover"
																	/>
																) : (
																	(
																		member.name ||
																		"?"
																	)
																		.trim()
																		.charAt(
																			0,
																		)
																		.toUpperCase()
																)}
															</span>
														),
													)}
												</div>
											)}
										</div>
									</Link>
									{project.url && (
										<a
											href={project.url}
											target="_blank"
											rel="noopener noreferrer"
											className="relative z-10 mt-2 inline-flex items-center text-sm text-hh-orange-d hover:underline"
										>
											{t("userProfile.viewProject")}
											<ExternalLinkIcon className="h-3 w-3 ml-1" />
										</a>
									)}
								</div>
							);
						})}
					</div>
					{user.projects.length > 6 && (
						<div className="mt-4 text-center">
							<Button
								variant="outline"
								size="sm"
								asChild
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							>
								<Link href={isSelf ? "/projects?tab=my" : "#"}>
									查看全部 {user.projects.length} 个作品
								</Link>
							</Button>
						</div>
					)}
				</>
			) : (
				<div className={HH_CARD_DASHED}>
					<div className="mx-auto mb-4 flex size-10 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
						<FolderOpen className="size-[18px]" />
					</div>
					<p className="mb-4 text-sm leading-[1.6] text-hh-muted">
						你还没有发布任何作品
					</p>
					<Button
						variant="outline"
						size="sm"
						asChild
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
					>
						<Link href="/projects/create">创建第一个作品</Link>
					</Button>
				</div>
			)}
		</div>
	);
}
