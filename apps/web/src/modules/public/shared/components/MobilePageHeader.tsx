"use client";

import type { ReactNode } from "react";
import { ArrowLeftIcon } from "@heroicons/react/24/outline";
import { useRouter } from "next/navigation";
import { Button } from "@community/ui/ui/button";

/**
 * 移动端页头（花火形态）· 工单 IMPL-S-06
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（下称「值表」）
 * - 吸顶层（§6 遮罩 / §9.4）：页内吸顶面 = .tabs 语言 rgba(250,250,248,.94)
 *   （--hh-glass-tabs，globals.css:66）+ backdrop-blur 10px；下边 1px --line
 *   （§5，style.css:339/389 .tabs 下边线）；不再挂 dark:* 变体（FND-05：
 *   花火无暗色规范，浅色为直接基准）。
 * - 返回钮（§9.2 顶栏项语言）：圆角 10px、字 muted、hover 底 --fill + 字 ink、
 *   过渡 .18s（style.css:41-43）；focus 橙边 + 橙 15% 环（§10.3 focus 语言）。
 *   几何（h-8 w-8 / 图标 h-4 w-4）不变。
 * - 标题：ink 层级（值表 §1.1 --ink），14px/700 保持原字号字重。
 *
 * 行为零改动：sticky top-0 z-40 h-12、lg:hidden（lg=901px，C-03）、DOM 结构、
 * onBack/router.back 返回语义、rightAction 插槽全部原样。
 */

interface MobilePageHeaderProps {
	title: string;
	onBack?: () => void;
	rightAction?: ReactNode;
}

export function MobilePageHeader({
	title,
	onBack,
	rightAction,
}: MobilePageHeaderProps) {
	const router = useRouter();

	return (
		<header className="sticky top-0 z-40 h-12 border-b border-hh-line bg-hh-glass-tabs px-4 backdrop-blur-[10px] lg:hidden">
			<div className="flex h-full items-center justify-between gap-1">
				<Button
					type="button"
					variant="ghost"
					size="icon"
					className="h-8 w-8 rounded-[10px] text-hh-muted transition-colors duration-[180ms] ease-hh hover:bg-hh-fill hover:text-hh-ink focus-visible:border-hh-orange focus-visible:ring-hh-orange/15"
					onClick={() => {
						if (onBack) {
							onBack();
							return;
						}
						router.back();
					}}
					aria-label="Back"
				>
					<ArrowLeftIcon className="h-4 w-4" />
				</Button>
				<h1 className="line-clamp-1 flex-1 text-center font-brand text-sm font-bold tracking-tight text-hh-ink">
					{title}
				</h1>
				<div className="flex h-8 min-w-[32px] items-center justify-end">
					{rightAction}
				</div>
			</div>
		</header>
	);
}
