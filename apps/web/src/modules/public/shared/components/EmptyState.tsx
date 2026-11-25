import type { ReactNode } from "react";

interface EmptyStateProps {
	icon?: ReactNode;
	title: string;
	description?: string;
	action?: ReactNode;
}

export function EmptyState({
	icon,
	title,
	description,
	action,
}: EmptyStateProps) {
	return (
		/*
		 * T-SHARED-01 SH-04（PUBLIC GAP-13，值表 §10.2 .card.dashed 空态标准容器，
		 * me.html 虚线卡形态）：rounded-[24px] + 1px dashed border-hh-line +
		 * bg-hh-surface + padding 40px 24px；图标 fill 底 muted 字；标题 ink 700
		 * 16px；说明 muted 14px。props 接口零改动（向后兼容）。
		 * SHELL-S6：role="status"（V08 可达性——空态作为 live region 播报）。
		 */
		<div
			role="status"
			className="rounded-[24px] border border-dashed border-hh-line bg-hh-surface px-6 py-10 text-center shadow-none"
		>
			{icon ? (
				<div className="mx-auto mb-3 flex h-9 w-9 items-center justify-center rounded-full bg-hh-fill text-hh-muted">
					{icon}
				</div>
			) : null}
			<h3 className="font-brand text-base font-bold tracking-tight text-hh-ink">
				{title}
			</h3>
			{description ? (
				<p className="mx-auto mt-2 max-w-xl text-sm text-hh-muted">
					{description}
				</p>
			) : null}
			{action ? <div className="mt-4">{action}</div> : null}
		</div>
	);
}
