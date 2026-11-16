import { Slot } from "@radix-ui/react-slot";
import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "../lib/utils";

const hhButtonVariants = cva(
	// huahuo button: 40px pill, pressed scale(.97), disabled kills the shadow (style.css .btn)
	"inline-flex shrink-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-hh-pill border border-transparent font-hh-display text-sm font-semibold outline-none transition-[transform,box-shadow,opacity,background-color] duration-150 ease-hh active:scale-[.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none",
	{
		variants: {
			variant: {
				primary:
					"bg-hh-orange text-white shadow-hh-primary hover:shadow-[0_8px_22px_rgba(217,119,87,.38)]",
				ghost: "bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
				ink: "bg-hh-ink text-white hover:bg-hh-ink-2",
			},
			size: {
				default: "h-10 px-[18px]",
				sm: "h-8 px-[14px] text-[13px]",
			},
		},
		defaultVariants: {
			variant: "primary",
			size: "default",
		},
	},
);

function HhButton({
	className,
	variant,
	size,
	asChild = false,
	...props
}: React.ComponentProps<"button"> &
	VariantProps<typeof hhButtonVariants> & { asChild?: boolean }) {
	const Comp = asChild ? Slot : "button";

	return (
		<Comp
			data-slot="hh-button"
			className={cn(hhButtonVariants({ variant, size }), className)}
			{...props}
		/>
	);
}

export { HhButton, hhButtonVariants };
