interface ProjectScreenshotsProps {
	screenshots: string[];
	projectTitle: string;
}

/** P102 项目截图墙：24px 圆角裁切 + 1px line（值表 §10.2 `.gcard` 语言） */
export function ProjectScreenshots({
	screenshots,
	projectTitle,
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
						className="overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh"
					>
						<img
							src={screenshot}
							alt={`${projectTitle} 截图 ${index + 1}`}
							className="aspect-video w-full object-cover transition-transform duration-300 hover:scale-105"
						/>
					</div>
				))}
			</div>
		</div>
	);
}
