import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "../lib/utils";

const buttonVariants = cva(
	/*
	 * T-SHARED-01 SH-01（AC-05，值表 §10.1 .btn）：基类 rounded-xl → rounded-full
	 * （花火按钮胶囊 999px）；disabled opacity .5 → .4 + shadow-none（值表 §10.1
	 * .btn[disabled] opacity .4 / 去投影）。props/导出签名零改动。
	 */
	"spring-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full border border-transparent text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none [&_svg]:pointer-events-none [&_svg:not([class*=size-])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-hh-orange/15 dark:aria-invalid:ring-hh-orange/40 aria-invalid:border-hh-orange",
	{
		variants: {
			variant: {
				/*
				 * IMPL-S-08（QA-10 D-8 + R1-15 根因闭环）：default/pill 档渐变底图收敛为
				 * 花火主 CTA 纯色橙（--primary → --brand-main #D97757，值表 §10.1
				 * .btn-primary）。
				 * T-SHARED-01 SH-01：投影对齐值表 §6/§10.1 —— 静止
				 * 0 6px 16px rgba(217,119,87,.28)（shadow-hh-primary），hover 只加深
				 * 0 8px 22px rgba(217,119,87,.38)（--hh-shadow-primary-hover），底色不变
				 * （原 glass shadow-subtle/lift 退场）。几何/变体结构零改动。
				 */
				default:
					"bg-primary text-primary-foreground shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
				pill: "rounded-full bg-primary px-5 text-primary-foreground shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
				destructive:
					"bg-destructive text-destructive-foreground shadow-subtle hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
				outline:
					"glass-panel bg-card/70 text-foreground shadow-subtle hover:border-[var(--border-hover)] hover:bg-[var(--bg-card-strong)]",
				/*
				 * T-SHARED-01 SH-01：secondary 档对齐值表 §10.1 .btn-ink ——
				 * ink 底白字，hover 底 --ink-2（唯一允许换底色的按钮档）。
				 * 原 glass 白底 elevated 退场。
				 */
				secondary: "bg-hh-ink text-hh-white hover:bg-hh-ink-2",
				/*
				 * T-SHARED-01 SH-01：ghost 档对齐值表 §10.1 .btn-ghost（与
				 * huahuo-admin.ts HH_BTN_GHOST 同口径）—— surface 底 ink 字 +
				 * --shadow，hover 只升 --shadow-lg、底色不变（值表 §1.3 次按钮 hover）。
				 */
				ghost: "bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
				link: "text-primary underline-offset-4 hover:underline",
			},
			size: {
				/*
				 * T-SHARED-01 SH-01：default 档横距 16px → 18px（值表 §10.1 .btn
				 * padding 0 18px）；sm 档对齐 .btn-sm —— h 32px / 横 14px / 13px。
				 */
				default: "h-10 px-[18px] py-2 has-[>svg]:px-3",
				sm: "h-8 gap-1.5 rounded-full px-3.5 text-[13px] has-[>svg]:px-2.5",
				lg: "h-11 px-6 text-sm has-[>svg]:px-4",
				icon: "size-10 rounded-full",
			},
		},
		defaultVariants: {
			variant: "default",
			size: "default",
		},
	},
);

function Button({
	className,
	variant,
	size,
	asChild = false,
	...props
}: React.ComponentProps<"button"> &
	VariantProps<typeof buttonVariants> & {
		asChild?: boolean;
	}) {
	const Comp = asChild ? Slot : "button";

	return (
		<Comp
			data-slot="button"
			className={cn(buttonVariants({ variant, size, className }))}
			{...props}
		/>
	);
}

export { Button, buttonVariants };
