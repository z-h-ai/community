import * as React from "react";

import { cn } from "../lib/utils";

/**
 * Huahuo progress: 6px rounded track on fill, orange bar (style.css .progress).
 */
function HhProgress({
	value,
	className,
	barClassName,
	...props
}: React.ComponentProps<"div"> & {
	value: number;
	barClassName?: string;
}) {
	const clamped = Math.min(100, Math.max(0, value));
	return (
		<div
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={clamped}
			data-slot="hh-progress"
			className={cn(
				"h-1.5 overflow-hidden rounded-hh-pill bg-hh-fill",
				className,
			)}
			{...props}
		>
			<i
				className={cn(
					"block h-full rounded-hh-pill bg-hh-orange",
					barClassName,
				)}
				style={{ width: `${clamped}%` }}
			/>
		</div>
	);
}

/**
 * Huahuo rank number: top-3 in orange, others muted (design-system.json "Progress / Rank bar").
 */
function HhRank({
	className,
	top = 99,
	children,
	...props
}: React.ComponentProps<"span"> & { top?: number }) {
	return (
		<span
			data-slot="hh-rank"
			className={cn(
				"font-hh-display text-lg font-extrabold",
				top <= 3 ? "text-hh-orange" : "text-hh-muted",
				className,
			)}
			{...props}
		>
			{children}
		</span>
	);
}

/**
 * Huahuo stagebar: 5 segments, 6px bars above 13px labels; done = ink, active = orange,
 * upcoming = fill (style.css .stagebar).
 */
function HhStagebar({
	steps,
	current,
	className,
	...props
}: React.ComponentProps<"div"> & {
	steps: string[];
	current: number;
}) {
	return (
		<div
			data-slot="hh-stagebar"
			className={cn("grid gap-1.5", className)}
			style={{ gridTemplateColumns: `repeat(${steps.length}, 1fr)` }}
			{...props}
		>
			{steps.map((step, i) => (
				<div
					key={step}
					className={cn(
						"relative pt-[18px] text-[13px]",
						i <= current ? "text-hh-ink" : "text-hh-muted",
					)}
				>
					<i
						aria-hidden
						className={cn(
							"absolute inset-x-0 top-0 h-1.5 rounded-hh-pill",
							i < current
								? "bg-hh-ink"
								: i === current
									? "bg-hh-orange"
									: "bg-hh-fill",
						)}
					/>
					<span className="leading-snug">{step}</span>
				</div>
			))}
		</div>
	);
}

export { HhProgress, HhRank, HhStagebar };
