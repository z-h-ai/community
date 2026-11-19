import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "../lib/utils";

const buttonVariants = cva(
	"spring-press inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-transparent text-sm font-semibold transition-all disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg:not([class*=size-])]:size-4 shrink-0 [&_svg]:shrink-0 outline-none focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px] aria-invalid:ring-hh-orange/15 dark:aria-invalid:ring-hh-orange/40 aria-invalid:border-hh-orange",
	{
		variants: {
			variant: {
				/*
				 * IMPL-S-08（QA-10 D-8 + R1-15 根因闭环）：default/pill 档渐变底图收敛为
				 * 花火主 CTA 纯色橙（--primary → --brand-main #D97757，值表 §10.1
				 * .btn-primary）。只动色值层，几何/变体结构零改动；消费方已交付页的
				 * bg-none 叠加退化为无害冗余（background-image 已无来源）。
				 */
				default:
					"bg-primary text-primary-foreground shadow-subtle hover:shadow-lift",
				pill: "rounded-full bg-primary px-5 text-primary-foreground shadow-subtle hover:shadow-lift",
				destructive:
					"bg-destructive text-destructive-foreground shadow-subtle hover:bg-destructive/90 focus-visible:ring-destructive/20 dark:focus-visible:ring-destructive/40",
				outline:
					"glass-panel bg-card/70 text-foreground shadow-subtle hover:border-[var(--border-hover)] hover:bg-[var(--bg-card-strong)]",
				secondary:
					"bg-secondary/90 text-secondary-foreground shadow-subtle hover:bg-secondary",
				ghost: "text-foreground hover:bg-accent/80 hover:text-accent-foreground",
				link: "text-primary underline-offset-4 hover:underline",
			},
			size: {
				default: "h-10 px-4 py-2 has-[>svg]:px-3",
				sm: "h-8 gap-1.5 rounded-full px-3 text-xs has-[>svg]:px-2.5",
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
