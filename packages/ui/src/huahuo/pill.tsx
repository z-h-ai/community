import * as React from "react";

import { cn } from "../lib/utils";

/**
 * Huahuo pill row (filter chips / segmented selector).
 * Contract: selected state = INK background + white text, never orange
 * (design-system.json "Pill / Segmented selector").
 */
function HhPills({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="hh-pills"
			className={cn("flex flex-wrap items-center gap-2", className)}
			{...props}
		/>
	);
}

function HhPill({
	on = false,
	className,
	...props
}: React.ComponentProps<"button"> & { on?: boolean }) {
	return (
		<button
			type="button"
			data-slot="hh-pill"
			data-on={on}
			className={cn(
				"inline-flex h-8 cursor-pointer items-center whitespace-nowrap rounded-hh-pill border-0 bg-hh-surface px-[14px] text-[13px] font-semibold shadow-hh transition-colors duration-200 ease-hh hover:bg-hh-fill data-[on=true]:bg-hh-ink data-[on=true]:text-white data-[on=true]:shadow-none",
				className,
			)}
			{...props}
		/>
	);
}

/** Hairline separator inside a pill row (style.css .pills .sep). */
function HhPillSep({ className, ...props }: React.ComponentProps<"span">) {
	return (
		<span
			aria-hidden
			data-slot="hh-pill-sep"
			className={cn("mx-1 h-[18px] w-px bg-hh-line", className)}
			{...props}
		/>
	);
}

export { HhPill, HhPills, HhPillSep };
