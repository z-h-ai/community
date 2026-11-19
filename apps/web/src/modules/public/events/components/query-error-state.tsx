"use client";

import { cn } from "@community/lib-shared/utils";
import { ArrowPathIcon } from "@heroicons/react/24/outline";
import { useLocale } from "next-intl";

/**
 * 查询错误重试态（P088 专属组件 · 工单 IMPL-R1-01 任务 6，A 审计 F-06）
 *
 * 与共享 StatusState 同一花火语言（值表 §10.2 .card、§10.1 .btn、§2.2 .kicker），
 * 但不整屏居中（列表页内嵌）、标题降为 h2（页面已有 h1）。重试动作由调用方
 * 传入 React Query `refetch`，失败信息走 `console.error`（不向用户暴露原文）。
 */
export function QueryErrorState({
	onRetry,
	description,
	retryLabel,
	kicker = "错误",
	title,
	className,
}: {
	onRetry: () => void;
	description?: string;
	retryLabel: string;
	kicker?: string;
	title: string;
	className?: string;
}) {
	return (
		<div
			className={cn(
				"flex w-full flex-col items-center rounded-[24px] border border-hh-line bg-hh-surface p-6 text-center shadow-hh",
				className,
			)}
			role="alert"
		>
			<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
				{kicker}
			</p>
			<h2 className="mt-2 text-xl leading-tight font-extrabold tracking-[-0.01em] text-hh-ink">
				{title}
			</h2>
			{description ? (
				<p className="mt-2 text-sm text-hh-muted">{description}</p>
			) : null}
			<button
				type="button"
				onClick={onRetry}
				className={cn(
					"mt-5 inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-[18px] text-sm font-semibold",
					"bg-hh-primary text-hh-white shadow-hh-primary",
					"transition-[box-shadow,transform] duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 active:scale-[0.97]",
					"hover:shadow-[var(--hh-shadow-primary-hover)]",
				)}
			>
				<ArrowPathIcon className="size-4" />
				{retryLabel}
			</button>
		</div>
	);
}

/** 供列表页统一文案（避免各处散落硬编码；站点词表为共享文件，本单不改，已登记） */
export function useQueryErrorCopy() {
	const locale = useLocale();
	const isZh = locale.toLowerCase().startsWith("zh");

	return {
		kicker: isZh ? "错误" : "Error",
		title: isZh ? "活动列表加载失败" : "Couldn't load events",
		retry: isZh ? "重试" : "Retry",
	};
}
