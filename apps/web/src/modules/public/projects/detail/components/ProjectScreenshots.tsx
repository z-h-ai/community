import { GradientImage } from "@/modules/public/shared/components/GradientCover";

interface ProjectScreenshotsProps {
	screenshots: string[];
	projectTitle: string;
	/** 稳定配色种子（PB-1：按实体 id hash；缺省退化用标题） */
	seedId?: string;
}

/** P102 项目截图墙：24px 圆角裁切 + 1px line（值表 §10.2 `.gcard` 语言） */
export function ProjectScreenshots({
	screenshots,
	projectTitle,
	seedId,
}: ProjectScreenshotsProps) {
	if (!screenshots || screenshots.length === 0) {
		return null;
	}

	return (
		<div>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
				{screenshots.map((screenshot, index) => (
					<div
						key={index}
						className="relative overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh"
					>
						{/* PB-1：加载失败/空地址渐变占位（seed=id#i 稳定配色+标题首字） */}
						<GradientImage
							src={screenshot}
							seedId={`${seedId || projectTitle}#${index}`}
							title={projectTitle}
							className="aspect-video w-full"
							imgClassName="object-cover transition-transform duration-300 hover:scale-105"
							alt={`${projectTitle} 截图 ${index + 1}`}
						/>
					</div>
				))}
			</div>
		</div>
	);
}
