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
						className="relative overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh"
					>
						{/* 渐变兜底层：截图加载失败时露出（花火海报语言：paper 底 + 橙浅装饰形） */}
						<div className="absolute inset-0 bg-hh-paper">
							<span
								aria-hidden="true"
								className="absolute top-[-26%] right-[-14%] aspect-square w-[64%] rounded-full bg-hh-orange-soft"
							/>
						</div>
						<img
							src={screenshot}
							alt={`${projectTitle} 截图 ${index + 1}`}
							onError={(e) => {
								e.currentTarget.style.display = "none";
							}}
							className="relative aspect-video w-full object-cover transition-transform duration-300 hover:scale-105"
						/>
					</div>
				))}
			</div>
		</div>
	);
}
