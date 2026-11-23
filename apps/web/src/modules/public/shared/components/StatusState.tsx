"use client";

import { cn } from "@community/lib-shared/utils";
import NextLink from "next/link";
import type { ReactNode } from "react";

/**
 * 全站统一状态组件 · 工单 IMPL-S-02 任务 4（P111–P114 四个边界文件共用）
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（下称「值表」）
 * - 画布：bg-hh-bg（§1.1 --bg 页面底），替换 P111/P112 旧硬编码 bg-slate-50。
 * - 容器：.card 语言（§10.2）——surface 底、1px --line 边、圆角 24px、内距 24px、
 *   --shadow；390 宽度下 max-w-md 不撑宽（F5 横向溢出约束）。
 * - 眉题：.kicker 语言（§2.2）12px/700/.14em/uppercase/orange，下距 8px。
 * - 标题：.h1 语言（§2.2）30px/800/-.01em/ink；说明字 14px muted。
 * - 图标位：badge 图标圆语言（§10.5）orange-soft 底 + orange-d 字。
 * - 按钮动作（§10.1）：.btn 40px 高、padding 0 18px、圆角 999px、14px/600；
 *   primary = orange 底白字 + --shadow-primary（hover 加深 .38，投影 token
 *   --hh-shadow-primary-hover）；ghost = surface 底 ink 字 + --shadow（hover
 *   升 --shadow-lg）；:active 压按 spring-press。名称含动作（CTL-01）。
 * - 键盘焦点（RWD-04）：3px 橙环；花火无按钮焦点规范，环强度取输入 focus 环
 *   token（--hh-focus-ring，rgba(217,119,87,.15)）的可见化推导 40%，
 *   无源参考·推导值。
 * - 语言口径（登记）：四页正文统一中文（站点 locale zh-CN；P111/P112 现状
 *   即中文，P113/P114 由英文改中文）；眉题用「错误」/「404」，不引入英文词。
 * - 测试标识（登记）：404 终态在真实可见卡片上挂 data-testid="community-not-found"
 *   （docs/design-system/qa/README.md 标识合同，不建专供测试替身）。
 * - 边界语义不变（SPC-05）：P111/P112 仍为 error boundary（console.error 记录、
 *   reset()/reload() 控制流不变），P113/P114 仍接收 notFound() 且恢复入口指向 `/`。
 */

export interface StatusStateAction {
	/** 动作名称（含动作语义，CTL-01） */
	label: string;
	/** 链接动作（not-found 恢复入口；可从 server 组件序列化传入） */
	href?: string;
	/** 页面动作（error 重试/刷新；仅 client 调用方传入） */
	onClick?: () => void;
	variant?: "primary" | "ghost";
}

interface StatusStateProps {
	/** 眉题：错误态「错误」、未找到态「404」 */
	kicker?: string;
	title: string;
	description?: string;
	/** 可选状态图标（P114 语义保留 UserX） */
	icon?: ReactNode;
	/** 原因清单（P114 三条原因） */
	reasons?: string[];
	actions?: StatusStateAction[];
	/** qa 标识合同：仅 404 终态挂 community-not-found */
	testId?: string;
	className?: string;
}

const ACTION_BASE_CLASS = cn(
	"spring-press inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-[18px] text-sm font-semibold",
	"transition-all duration-200 ease-hh outline-none",
	"focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
);

const ACTION_VARIANT_CLASS = {
	primary:
		"bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
	ghost: "bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
} as const;

export function StatusState({
	kicker,
	title,
	description,
	icon,
	reasons,
	actions,
	testId,
	className,
}: StatusStateProps) {
	return (
		<div
			className={cn(
				"flex min-h-screen w-full items-center justify-center bg-hh-bg px-4 py-12",
				className,
			)}
		>
			<div
				data-testid={testId}
				className="flex w-full max-w-md flex-col items-center rounded-[24px] border border-hh-line bg-hh-surface p-6 text-center shadow-hh"
			>
				{icon ? (
					<div className="mb-4 flex size-14 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange-d">
						{icon}
					</div>
				) : null}

				{kicker ? (
					<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
						{kicker}
					</p>
				) : null}

				<h1
					className={cn(
						"text-3xl leading-tight font-extrabold tracking-[-0.01em] text-hh-ink",
						kicker && "mt-2",
					)}
				>
					{title}
				</h1>

				{description ? (
					<p className="mt-2 text-sm text-hh-muted">{description}</p>
				) : null}

				{reasons?.length ? (
					<ul className="mt-4 space-y-1 text-left text-sm text-hh-muted">
						{reasons.map((reason) => (
							<li key={reason}>· {reason}</li>
						))}
					</ul>
				) : null}

				{actions?.length ? (
					<div className="mt-6 flex flex-wrap items-center justify-center gap-3">
						{actions.map((action) => {
							const actionClass = cn(
								ACTION_BASE_CLASS,
								ACTION_VARIANT_CLASS[
									action.variant ?? "primary"
								],
							);

							if (action.href) {
								return (
									<NextLink
										key={action.label}
										href={action.href}
										className={actionClass}
									>
										{action.label}
									</NextLink>
								);
							}

							return (
								<button
									key={action.label}
									type="button"
									onClick={action.onClick}
									className={actionClass}
								>
									{action.label}
								</button>
							);
						})}
					</div>
				) : null}
			</div>
		</div>
	);
}
