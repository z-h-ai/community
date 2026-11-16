import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "../lib/utils";

const hhTagVariants = cva(
	// huahuo tag: 24px pill (style.css .tag)
	"inline-flex w-fit shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-hh-pill text-xs font-semibold leading-none",
	{
		variants: {
			variant: {
				default: "bg-hh-fill text-hh-muted",
				hot: "bg-hh-orange-soft text-hh-orange-d",
				ink: "bg-hh-ink font-hh-display tracking-[.02em] text-white",
				// warn yellow is the only exception hue in the single-accent system (D-005)
				warn: "bg-[#FFF4D6] text-[#8A6400]",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

function HhTag({
	className,
	variant,
	...props
}: React.ComponentProps<"span"> & VariantProps<typeof hhTagVariants>) {
	return (
		<span
			data-slot="hh-tag"
			className={cn(hhTagVariants({ variant }), className)}
			{...props}
		/>
	);
}

export { HhTag, hhTagVariants };
