import { type VariantProps, cva } from "class-variance-authority";
import * as React from "react";

import { cn } from "../lib/utils";

const hhCardVariants = cva(
	// huahuo card: white surface + 1px hairline + 24px radius + 24px padding (style.css .card)
	"rounded-hh-card border bg-hh-surface border-hh-line p-6",
	{
		variants: {
			variant: {
				default: "",
				soft: "border-transparent bg-hh-fill",
				dashed: "border-dashed p-10 text-center",
			},
		},
		defaultVariants: {
			variant: "default",
		},
	},
);

function HhCard({
	className,
	variant,
	...props
}: React.ComponentProps<"div"> & VariantProps<typeof hhCardVariants>) {
	return (
		<div
			data-slot="hh-card"
			className={cn(hhCardVariants({ variant }), className)}
			{...props}
		/>
	);
}

export { HhCard, hhCardVariants };
