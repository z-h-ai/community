"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import * as React from "react";

import { cn } from "../lib/utils";

/**
 * Huahuo modal: 24px radius panel on a dimmed blurred backdrop.
 * Desktop: centered; mobile (<lg): bottom sheet with 24px top radius
 * (design-system.json "Modal (+ mobile bottom drawer)").
 */
const HhModal = DialogPrimitive.Root;
const HhModalTrigger = DialogPrimitive.Trigger;
const HhModalClose = DialogPrimitive.Close;

function HhModalContent({
	className,
	children,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Content>) {
	return (
		<DialogPrimitive.Portal>
			<DialogPrimitive.Overlay
				data-slot="hh-modal-overlay"
				className="fixed inset-0 z-50 bg-[rgba(20,20,19,.35)] backdrop-blur-[4px]"
			/>
			<DialogPrimitive.Content
				data-slot="hh-modal-content"
				className={cn(
					"fixed z-50 bg-hh-surface p-6 shadow-hh-lg outline-none",
					// mobile: bottom sheet
					"inset-x-0 bottom-0 rounded-t-hh-card animate-hh-fade-up",
					// desktop (>=lg): centered card
					"lg:top-1/2 lg:left-1/2 lg:bottom-auto lg:max-w-lg lg:w-full lg:-translate-x-1/2 lg:-translate-y-1/2 lg:rounded-hh-card",
					className,
				)}
				{...props}
			>
				{children}
			</DialogPrimitive.Content>
		</DialogPrimitive.Portal>
	);
}

function HhModalTitle({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
	return (
		<DialogPrimitive.Title
			data-slot="hh-modal-title"
			className={cn(
				"font-hh-display text-hh-h2 font-extrabold tracking-hh-tight text-hh-ink",
				className,
			)}
			{...props}
		/>
	);
}

function HhModalDescription({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
	return (
		<DialogPrimitive.Description
			data-slot="hh-modal-description"
			className={cn(
				"mt-2 text-sm leading-relaxed text-hh-muted",
				className,
			)}
			{...props}
		/>
	);
}

export {
	HhModal,
	HhModalTrigger,
	HhModalClose,
	HhModalContent,
	HhModalTitle,
	HhModalDescription,
};
