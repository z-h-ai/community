import * as React from "react";

import { cn } from "../lib/utils";

/**
 * Huahuo avatar: round, orange default with white initials (style.css .avatar).
 * Sizes: default 36px, sm 26px, lg 72px.
 */
function HhAvatar({
	size = "default",
	className,
	children,
	...props
}: React.ComponentProps<"span"> & {
	size?: "sm" | "default" | "lg";
}) {
	return (
		<span
			data-slot="hh-avatar"
			className={cn(
				"grid flex-none place-items-center rounded-full bg-hh-orange font-bold text-white",
				size === "sm" && "size-[26px] text-xs",
				size === "default" && "size-9 text-[15px]",
				size === "lg" && "size-18 text-[28px]",
				className,
			)}
			{...props}
		>
			{children}
		</span>
	);
}

/**
 * Huahuo avatar stack: -8px overlap with 2px surface border (style.css .stack).
 */
function HhAvatarStack({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="hh-avatar-stack"
			className={cn(
				"flex items-center [&>*]:-me-2 [&>*]:border-2 [&>*]:border-hh-surface [&>*]:last:me-0",
				className,
			)}
			{...props}
		/>
	);
}

export { HhAvatar, HhAvatarStack };
