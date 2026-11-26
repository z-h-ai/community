import { cn } from "@community/lib-shared/utils";

interface CardSkeletonProps {
	count?: number;
	className?: string;
}

/**
 * SHELL-S6（旧视觉重写）：loading 骨架对齐 EventCard 值表卡形态——
 * rounded-[24px] + border-hh-line + bg-hh-surface + shadow-hh（EventCard.tsx
 * 卡壳同款），内部模拟「aspect-[4/3] 封面 + tag 行 + 标题 + meta + 底行」，
 * 消除 loading→loaded 的布局跳变。骨架条用花火原型 .lz shimmer 扫光
 * （reference style.css:290-292：fill 30%/白 50%/fill 70%、300% 带、1.4s），
 * 替换旧 pulse 灰块。props 接口零改动（向后兼容）。
 */

/** shimmer 扫光条（.lz 语言；bg-[length:300%] 配合 animate-shimmer 位移动画） */
function Bar({ className }: { className?: string }) {
	return (
		<div
			aria-hidden="true"
			className={cn(
				"animate-shimmer rounded-full bg-[linear-gradient(100deg,var(--hh-fill)_30%,var(--hh-shimmer-high)_50%,var(--hh-fill)_70%)] bg-[length:300%_100%]",
				className,
			)}
		/>
	);
}

export function CardSkeleton({ count = 6, className }: CardSkeletonProps) {
	return (
		<div
			aria-hidden="true"
			className={
				className ??
				"grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
			}
		>
			{Array.from({ length: count }).map((_, index) => (
				<div
					key={index}
					className="flex flex-col overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh"
				>
					{/* 封面占位（EventCard aspect-[4/3] .gcard） */}
					<Bar className="aspect-[4/3] w-full shrink-0 rounded-none" />
					<div className="flex flex-1 flex-col gap-2 p-4">
						{/* tag 行 */}
						<div className="flex items-center gap-1.5">
							<Bar className="h-5 w-12" />
							<Bar className="h-5 w-16" />
						</div>
						{/* 标题 + meta */}
						<Bar className="h-5 w-3/4" />
						<Bar className="h-4 w-1/2" />
						{/* 底行：作者 + 票数 */}
						<div className="mt-auto flex items-center justify-between pt-1.5">
							<Bar className="h-4 w-20" />
							<Bar className="h-8 w-[52px]" />
						</div>
					</div>
				</div>
			))}
		</div>
	);
}
