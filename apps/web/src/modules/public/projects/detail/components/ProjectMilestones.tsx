import { getMilestoneLabel } from "@community/config/milestones";
import { cn } from "@community/lib-shared/utils";
import { HH_SEC_TITLE, HH_TAG_MUTED } from "../../components/huahuo-projects";

interface ProjectMilestonesProps {
	milestones: string[];
}

/**
 * P102 里程碑区块：§2.2 `.sec-title` 区块头 + §10.5 `.tag` 默认（fill 底
 * muted 字）。里程碑彩色分类（CATEGORY_COLORS 旧彩虹含红）不进花火——只保留
 * `getMilestoneLabel` 文案（数据零改动），视觉统一走标签语言。
 */
export function ProjectMilestones({ milestones }: ProjectMilestonesProps) {
	if (!milestones || milestones.length === 0) {
		return null;
	}

	return (
		<div>
			{/* Section Divider */}
			<div className="mb-4 flex items-center gap-3">
				<h3 className={cn(HH_SEC_TITLE, "text-[17px]")}>里程碑</h3>
				<div className="h-px flex-1 bg-hh-line" />
			</div>
			<div className="flex flex-wrap gap-2">
				{milestones.map((milestone, index) => (
					<span key={index} className={HH_TAG_MUTED}>
						{getMilestoneLabel(milestone)}
					</span>
				))}
			</div>
		</div>
	);
}
