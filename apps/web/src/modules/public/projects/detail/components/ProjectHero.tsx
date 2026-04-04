import {
	projectStageColors,
	projectStageLabels,
} from "@community/lib-shared/project-stage";
import type { ProjectStage } from "@prisma/client";
import {
	CalendarIcon,
	EditIcon,
	EyeIcon,
	MessageCircleIcon,
} from "lucide-react";
import Link from "next/link";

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

export function ProjectHero({ project, isOwner }: ProjectHeroProps) {
	return (
		<div className="glass-panel mb-8 overflow-hidden rounded-[2rem] p-5 sm:p-6 lg:p-8">
			{isOwner ? (
				<Link
					href={`/projects/${project.shortId || project.id}/edit`}
					className="glass-panel spring-press mb-4 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-bold text-muted-foreground hover:text-foreground md:hidden"
				>
					<EditIcon className="h-3.5 w-3.5" />
					编辑
				</Link>
			) : null}

			<div className="flex flex-wrap items-center gap-2">
				{project.featured ? (
					<span className="rounded-full bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-white shadow-subtle">
						Featured
					</span>
				) : null}
				{project.stage ? (
					<span
						className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] border ${projectStageColors[project.stage as ProjectStage] || "bg-gray-100 text-gray-800 border-gray-200"}`}
					>
						{projectStageLabels[project.stage as ProjectStage] ||
							project.stage}
					</span>
				) : null}
				{project.pricingType &&
				["FREE", "PAID", "FREEMIUM"].includes(project.pricingType) ? (
					<span
						className={`rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] border ${
							project.pricingType === "PAID"
								? "bg-orange-50 text-orange-600 border-orange-100"
								: project.pricingType === "FREEMIUM"
									? "bg-purple-50 text-purple-600 border-purple-100"
									: "bg-green-50 text-green-700 border-green-100"
						}`}
					>
						{project.pricingType === "FREE"
							? "免费"
							: project.pricingType === "PAID"
								? "付费"
								: "免费增值"}
					</span>
				) : null}
			</div>

			<h1 className="mt-5 font-brand text-3xl font-bold leading-[0.95] tracking-[-0.04em] text-foreground break-words lg:text-6xl">
				{project.title}
			</h1>

			{project.subtitle ? (
				<p className="mt-5 max-w-3xl text-base leading-7 text-muted-foreground lg:text-lg">
					{project.subtitle}
				</p>
			) : null}

			<div className="mt-6 flex flex-wrap items-center gap-3 font-mono text-[11px] text-muted-foreground">
				<span className="flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-3 py-1.5">
					<CalendarIcon className="h-3.5 w-3.5" />
					{new Date(project.createdAt).toLocaleDateString("zh-CN")}
				</span>
				<span className="flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-3 py-1.5">
					<EyeIcon className="h-3.5 w-3.5" />
					{project.viewCount} 浏览
				</span>
				<span className="flex items-center gap-1.5 rounded-full bg-[var(--bg-elevated)] px-3 py-1.5">
					<MessageCircleIcon className="h-3.5 w-3.5" />
					{project._count.comments} 评论
				</span>
			</div>

			{project.projectTags.length > 0 ? (
				<div className="mt-6 flex flex-wrap gap-2">
					{project.projectTags
						.slice(0, 5)
						.map((tag: string, index: number) => (
							<span
								key={index}
								className="rounded-full border border-border bg-[var(--bg-elevated)] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.24em] text-muted-foreground truncate max-w-[140px]"
							>
								{tag}
							</span>
						))}
					{project.projectTags.length > 5 ? (
						<span className="rounded-full border border-border bg-[var(--bg-elevated)] px-3 py-1 text-[10px] font-bold text-muted-foreground">
							+{project.projectTags.length - 5}
						</span>
					) : null}
				</div>
			) : null}
		</div>
	);
}
