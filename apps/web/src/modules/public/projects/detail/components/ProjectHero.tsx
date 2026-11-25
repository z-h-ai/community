import { projectStageLabels } from "@community/lib-shared/project-stage";
import { cn } from "@community/lib-shared/utils";
import type { ProjectStage } from "@prisma/client";
import {
	CalendarIcon,
	EditIcon,
	EyeIcon,
	MessageCircleIcon,
} from "lucide-react";
import Link from "next/link";
import {
	HH_CARD,
	HH_TAG,
	HH_TAG_MUTED,
} from "../../components/huahuo-projects";

interface ProjectHeroProps {
	project: {
		id: string;
		shortId?: string | null;
		title: string;
		subtitle?: string | null;
		featured: boolean;
		viewCount: number;
		createdAt: string;
		stage?: string | null;
		pricingType?: string | null;
		projectTags: string[];
		_count: {
			comments: number;
		};
	};
	isOwner: boolean;
}

/**
 * P102 详情头（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉：§10.2 `.card` 24px 圆角卡承载详情头；§2.2 `.h1` 30px/800/-.01em 标题；
 * 标签全部走 §10.5 `.tag` 24px 胶囊——featured → ink 底白字（.tag.ink），
 * stage → fill 底 muted 字（.tag 默认），定价 FREE → muted / PAID → hot
 * （orange-soft/orange-d）/ FREEMIUM → warn（#FFF4D6/#8A6400）。
 *
 * 语义：这里只描述「项目」自身（stage/定价/浏览/评论/项目标签），不出现任何
 * 投稿（submission）词汇或计数。数据口径零改动。
 */

const PRICING_LABELS: Record<string, string> = {
	FREE: "免费",
	PAID: "付费",
	FREEMIUM: "免费增值",
};

export function ProjectHero({ project, isOwner }: ProjectHeroProps) {
	return (
		<div className={cn(HH_CARD, "mb-8")}>
			{isOwner ? (
				<Link
					href={`/projects/${project.shortId || project.id}/edit`}
					className="mb-4 inline-flex h-8 items-center gap-1.5 rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-muted shadow-hh transition-colors duration-200 ease-hh hover:text-hh-ink md:hidden"
				>
					<EditIcon className="h-3.5 w-3.5" />
					编辑
				</Link>
			) : null}

			<div className="flex flex-wrap items-center gap-2">
				{project.featured ? (
					<span className={cn(HH_TAG, "bg-hh-ink text-hh-white")}>
						Featured
					</span>
				) : null}
				{project.stage ? (
					<span className={HH_TAG_MUTED}>
						{projectStageLabels[project.stage as ProjectStage] ||
							project.stage}
					</span>
				) : null}
				{project.pricingType &&
				["FREE", "PAID", "FREEMIUM"].includes(project.pricingType) ? (
					<span
						className={cn(
							HH_TAG,
							project.pricingType === "PAID"
								? "bg-hh-orange-soft text-hh-orange-d"
								: project.pricingType === "FREEMIUM"
									? "bg-hh-warn-bg text-hh-warn-text"
									: "bg-hh-fill text-hh-muted",
						)}
					>
						{PRICING_LABELS[project.pricingType] ??
							project.pricingType}
					</span>
				) : null}
			</div>

			<h1 className="mt-4 text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink break-words">
				{project.title}
			</h1>

			{project.subtitle ? (
				// GAP-11：副标题 16px ink/90 行高 1.6（原 15px muted 1.7 退出）
				<p className="mt-3 text-base leading-[1.6] text-hh-ink/90">
					{project.subtitle}
				</p>
			) : null}

			<div className="mt-5 flex flex-wrap items-center gap-2">
				<span
					className={cn(HH_TAG_MUTED, "font-normal tracking-normal")}
				>
					<CalendarIcon className="h-3.5 w-3.5" />
					{new Date(project.createdAt).toLocaleDateString("zh-CN")}
				</span>
				<span
					className={cn(HH_TAG_MUTED, "font-normal tracking-normal")}
				>
					<EyeIcon className="h-3.5 w-3.5" />
					{project.viewCount} 浏览
				</span>
				<span
					className={cn(HH_TAG_MUTED, "font-normal tracking-normal")}
				>
					<MessageCircleIcon className="h-3.5 w-3.5" />
					{project._count.comments} 评论
				</span>
			</div>

			{project.projectTags.length > 0 ? (
				<div className="mt-5 flex flex-wrap gap-2">
					{project.projectTags
						.slice(0, 5)
						.map((tag: string, index: number) => (
							<span
								key={index}
								className={cn(
									HH_TAG_MUTED,
									"max-w-[140px] truncate border border-hh-line font-normal tracking-normal",
								)}
							>
								{tag}
							</span>
						))}
					{project.projectTags.length > 5 ? (
						<span className={HH_TAG_MUTED}>
							+{project.projectTags.length - 5}
						</span>
					) : null}
				</div>
			) : null}
		</div>
	);
}
