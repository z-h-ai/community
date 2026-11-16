import * as React from "react";

import { cn } from "../lib/utils";

/**
 * Huahuo field wrapper: 13px/700 label (+ orange required mark), 12px muted hint
 * (style.css .field). Pass `error` to render the error hint and mark inputs invalid.
 */
function HhField({
	label,
	required = false,
	hint,
	error,
	className,
	children,
	...props
}: Omit<React.ComponentProps<"label">, "htmlFor"> & {
	label: string;
	required?: boolean;
	hint?: string;
	error?: string;
	children: React.ReactNode;
}) {
	return (
		<label
			data-slot="hh-field"
			className={cn("block", className)}
			{...props}
		>
			<span className="mb-2 block text-[13px] font-bold text-hh-ink">
				{label}
				{required ? (
					<em className="ml-1 not-italic text-hh-orange">*</em>
				) : null}
			</span>
			{children}
			{error ? (
				<small className="mt-1.5 block text-xs text-hh-orange-d">
					{error}
				</small>
			) : hint ? (
				<small className="mt-1.5 block text-xs text-hh-muted">
					{hint}
				</small>
			) : null}
		</label>
	);
}

const hhInputBase =
	// 44px height, 14px radius; focus = orange border + 3px orange ring + white bg;
	// error = orange border + orange-soft bg (style.css .input/.textarea, aria-invalid maps .err)
	"w-full h-11 px-3.5 rounded-hh-field border border-hh-line bg-hh-bg text-sm text-hh-ink outline-none transition-[border-color,box-shadow,background-color] duration-150 ease-hh placeholder:text-hh-muted focus:border-hh-orange focus:bg-white focus:shadow-[0_0_0_3px_rgba(217,119,87,.15)] aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft disabled:cursor-not-allowed disabled:opacity-40";

function HhInput({ className, ...props }: React.ComponentProps<"input">) {
	return (
		<input
			data-slot="hh-input"
			className={cn(hhInputBase, className)}
			{...props}
		/>
	);
}

function HhTextarea({ className, ...props }: React.ComponentProps<"textarea">) {
	return (
		<textarea
			data-slot="hh-textarea"
			className={cn(hhInputBase, "h-auto min-h-24 py-2.5", className)}
			{...props}
		/>
	);
}

export { HhField, HhInput, HhTextarea };
