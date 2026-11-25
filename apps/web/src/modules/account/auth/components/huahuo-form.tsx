"use client";

import { cn } from "@community/lib-shared/utils";
import type { ReactNode } from "react";

/**
 * B03 auth 手机域四页（P005/P006/P007/P001）共用的花火表单样式常量 ·
 * 工单 IMPL-R1-02 任务 3–5。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §10.1 按钮：40px 胶囊 14px/600；disabled opacity .4 + cursor（§12 补
 *   opacity 过渡）；active scale .97；primary=orange 投影两档。
 * - §10.3 表单：字段 label 13px/700；说明 small 12px；焦点橙边 +
 *   0 0 0 3px rgba(217,119,87,.15)；错误橙系（.input.err / .notice），
 *   不引入红色（§11.3 长表单推导）。
 * - §11.3 auth 主操作推导：高 46px、宽 100%（源 event.js:51/171 内联用法）；
 *   次操作 .btn-ghost。
 * - 手机号字段：PhoneInput（packages/ui，禁改）内部 Input/触发按钮通过
 *   外层 data-slot 作用域选择器整体迁移到 44px/圆角 14/1px line 语言，
 *   并关闭其内建红色校验（showValidation=false），格式错误统一走
 *   zod + validateFullPhoneNumber 呈现橙系字段错误。
 */

/** 值表 §10.1 `.btn` 基类（含 §12 opacity 过渡修正与 disabled 语义） */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`（静止投影 .28 / hover .38，底色不变）。
 * `bg-none` 压掉 Button 原生 default 变体的品牌渐变（background-image
 * 会盖住 background-color），确保主按钮为纯花火橙。 */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`（白底 + shadow，hover 升 shadow-lg） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
);

/** 值表 §11.3 推导大号主操作：46px 高、宽 100% */
export const HH_BTN_LG = "h-[46px] w-full";

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作，AC-13） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §10.3 `.field label`：13px/700（错误态随 FormLabel data-error 换橙深） */
export const HH_FIELD_LABEL = cn(
	"text-[13px] font-bold text-hh-ink",
	"data-[error=true]:text-hh-orange-d",
);

/** 值表 §10.3 `.field small`：12px muted 说明 */
export const HH_FIELD_HELP = "mt-1.5 text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3 字段错误：橙系文字（覆盖 FormMessage 默认 destructive） */
export const HH_FIELD_ERROR = "text-xs font-medium text-hh-orange-d";

/**
 * 值表 §10.3 `.input`（AC-19 单源）：44px / 圆角 14 / 1px line / 底 bg；
 * focus 橙边 + 橙环（0 0 0 3px rgba(217,119,87,.15)）+ 底 #fff；
 * `.input.err`（D-7）：错误橙边 + orange-soft 底（同边色，仅底色区分）。
 * settings/profile 域由此收敛引用（AC-19），auth 页内 4 个本地 HH_INPUT
 * 保留页内值不动（已验收视觉）。
 */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none aria-invalid:ring-hh-orange/15";

/** 值表 §10.3 `.notice`：橙浅底提示条（整页错误/成功共用容器） */
export const HH_NOTICE =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/**
 * PhoneInput 作用域（值表 §10.3 `.input` 44px/圆角 14/1px line/focus 橙环）。
 * 通过 data-slot 作用域选择器整体覆盖内部 Input 与国别码触发按钮，
 * 避免改动共享 packages/ui 组件；特异性 (0,2,0)/(0,3,0) 高于原语基类。
 */
export const HH_PHONE_FIELD = cn(
	"[&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-[14px] [&_[data-slot=input]]:rounded-l-none [&_[data-slot=input]]:border-hh-line [&_[data-slot=input]]:bg-hh-bg [&_[data-slot=input]]:text-hh-ink [&_[data-slot=input]]:shadow-none [&_[data-slot=input]]:transition-[border-color,box-shadow] [&_[data-slot=input]]:duration-150",
	"[&_[data-slot=input]:focus-visible]:border-hh-orange [&_[data-slot=input]:focus-visible]:shadow-[var(--hh-focus-ring)] [&_[data-slot=input]:focus-visible]:ring-[3px] [&_[data-slot=input]:focus-visible]:ring-hh-orange/15 [&_[data-slot=input]:focus-visible]:ring-offset-0",
	"[&_[data-slot=input]:disabled]:cursor-not-allowed [&_[data-slot=input]:disabled]:bg-hh-fill [&_[data-slot=input]:disabled]:opacity-60",
	"[&_[data-slot=button]]:h-11 [&_[data-slot=button]]:rounded-l-[14px] [&_[data-slot=button]]:border-hh-line [&_[data-slot=button]]:bg-hh-bg [&_[data-slot=button]]:text-hh-ink [&_[data-slot=button]]:shadow-none [&_[data-slot=button]]:transition-[background-color,box-shadow] [&_[data-slot=button]]:duration-150 [&_[data-slot=button]:hover]:bg-hh-fill [&_[data-slot=button]:focus-visible]:border-hh-orange [&_[data-slot=button]:focus-visible]:shadow-[var(--hh-focus-ring)]",
	// 值表 §10.3 `.input.err`：错误态橙边 + orange-soft 底（特异性 (0,3,0)
	// 高于 Input 原生 aria-invalid:border-destructive，替换红系错误态）
	"[&_[data-slot=input][aria-invalid=true]]:border-hh-orange [&_[data-slot=input][aria-invalid=true]]:bg-hh-orange-soft [&_[data-slot=input][aria-invalid=true]]:shadow-none",
);

/**
 * 验证码槽位（值表 §10.3 `.input` 派生：44px、圆角 14、1px line、
 * focus 橙边 + 橙环；错误态橙边 + orange-soft 底，同 `.input.err`）。
 * hasError 由字段级校验驱动，仅作视觉，不改认证逻辑。
 */
export function hhOtpSlotClass(hasError: boolean): string {
	return cn(
		"min-w-0 rounded-[14px] first:rounded-l-[14px] last:rounded-r-[14px]",
		"h-11 w-11 border border-hh-line bg-hh-bg text-lg font-bold text-hh-ink shadow-none",
		"data-[active=true]:border-hh-orange data-[active=true]:ring-[3px] data-[active=true]:ring-hh-orange/15 data-[active=true]:shadow-none",
		"transition-[border-color,box-shadow] duration-150",
		hasError && "border-hh-orange bg-hh-orange-soft",
	);
}

/** `.notice` 提示条内容组件（错误/成功共用，图标由调用方传入） */
export function HhNotice({
	icon,
	children,
	className,
}: {
	icon?: ReactNode;
	children: ReactNode;
	className?: string;
}) {
	return (
		<div className={cn(HH_NOTICE, className)} role="alert">
			{icon ? <span className="mt-0.5 shrink-0">{icon}</span> : null}
			<div className="min-w-0 flex-1">{children}</div>
		</div>
	);
}

/**
 * 值表 §11.3 stagebar（AC-24）：已完成 ink、当前 orange、未到 fill，
 * 与 EnhancedCreateOrganizationForm:217 同语言（圆点 32px + 0.5 高轨道 +
 * 标签行两端分列）。仅视觉指示，不承载任何状态逻辑。
 */
export const HH_STEP_DONE = "bg-hh-ink text-hh-white";
export const HH_STEP_CURRENT = "bg-hh-primary text-hh-white shadow-hh-primary";
export const HH_STEP_TODO = "bg-hh-fill text-hh-muted";
export const HH_STEP_TRACK_DONE = "bg-hh-ink";
export const HH_STEP_TRACK_TODO = "bg-hh-fill";

export function HhStagebar({
	steps,
	current,
	className,
}: {
	steps: string[];
	/** 当前步骤（1 起）；小于 current 的步骤呈 ink 完成态 */
	current: number;
	className?: string;
}) {
	return (
		<div className={className}>
			<div className="mb-4 flex items-center justify-between">
				{steps.map((_, index) => {
					const step = index + 1;
					return (
						<div key={step} className="flex flex-1 items-center">
							<div
								className={cn(
									"flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-200",
									step < current
										? HH_STEP_DONE
										: step === current
											? HH_STEP_CURRENT
											: HH_STEP_TODO,
								)}
							>
								{step}
							</div>
							{index < steps.length - 1 && (
								<div
									className={cn(
										"mx-2 h-0.5 flex-1 rounded-full transition-colors duration-200",
										step < current
											? HH_STEP_TRACK_DONE
											: HH_STEP_TRACK_TODO,
									)}
								/>
							)}
						</div>
					);
				})}
			</div>
			<div className="flex justify-between text-xs text-hh-muted">
				{steps.map((label) => (
					<span key={label}>{label}</span>
				))}
			</div>
		</div>
	);
}
