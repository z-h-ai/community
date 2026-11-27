"use client";

import * as AlertDialogPrimitive from "@radix-ui/react-alert-dialog";
import * as React from "react";

import { buttonVariants } from "@community/ui/ui/button";
import { cn } from "../lib/utils";

function AlertDialog({
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Root>) {
	return <AlertDialogPrimitive.Root data-slot="alert-dialog" {...props} />;
}

function AlertDialogTrigger({
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Trigger>) {
	return (
		<AlertDialogPrimitive.Trigger
			data-slot="alert-dialog-trigger"
			{...props}
		/>
	);
}

function AlertDialogPortal({
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Portal>) {
	return (
		<AlertDialogPrimitive.Portal
			data-slot="alert-dialog-portal"
			{...props}
		/>
	);
}

function AlertDialogOverlay({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Overlay>) {
	return (
		<AlertDialogPrimitive.Overlay
			data-slot="alert-dialog-overlay"
			className={cn(
				/*
				 * T-SHARED-01 SH-02（值表 §10.6 .modal，与 dialog.tsx 同口径）：
				 * 遮罩 rgba(20,20,19,.35) + blur(4px)，替换旧 bg-black/50。
				 */
				"data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-hh-scrim backdrop-blur-sm",
				className,
			)}
			{...props}
		/>
	);
}

function AlertDialogContent({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Content>) {
	return (
		<AlertDialogPortal>
			<AlertDialogOverlay />
			<AlertDialogPrimitive.Content
				data-slot="alert-dialog-content"
				className={cn(
					/*
					 * T-SHARED-01 SH-02（值表 §10.6 .box，与 dialog.tsx 同口径）：
					 * rounded-[24px] + border-hh-line + bg-hh-surface + shadow-hh-lg，
					 * 清除 bg-background/shadow-lg 旧灰系。
					 *
					 * 弹窗档位【四档制】（FORM-SOLO-R1 统筹方案三.1，覆盖
					 * MODAL-FIT-R1 旧三档制「3xl 上限不更大」口径——已被用户推翻
					 * 勿再引用）：alert 多为确认/提示类，默认档 sm:max-w-md（448）；
					 * 较长确认内容可覆盖 sm:max-w-2xl（672，小表单档）；大表单/
					 * 报名申请类用 sm:max-w-4xl（896）但一般不走 alert；
					 * sm:max-w-3xl（768）为存量豁免档不再新增。移动端统一底部
					 * sheet 形态（对齐 EventRegistrationModal HH_MODAL_BOX 模式）：
					 * max-lg 贴底全宽、上圆角 24px，桌面 ≥lg 保持居中弹窗。
					 *
					 * twMerge 前缀铁律（MODAL-FIT-R1-E，X-ACCT-2/X-PUB-1 收口，
					 * 持续有效）：实例覆盖宽度必须带同断点 sm: 前缀——无前缀
					 * max-w-* 既会挤掉下方移动端兜底 max-w-[calc(100%-2rem)]
					 * （390 贴边），又会被本基类变体类 sm:max-w-md 覆盖
					 * （覆盖从未生效）。
					 */
					"bg-hh-surface data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4 rounded-[24px] border border-hh-line p-6 shadow-hh-lg duration-200 max-lg:top-auto max-lg:bottom-0 max-lg:max-w-none max-lg:translate-y-0 max-lg:rounded-b-none max-lg:rounded-t-[24px] sm:max-w-md",
					className,
				)}
				{...props}
			/>
		</AlertDialogPortal>
	);
}

function AlertDialogHeader({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-dialog-header"
			className={cn(
				"flex flex-col gap-2 text-center sm:text-left",
				className,
			)}
			{...props}
		/>
	);
}

function AlertDialogFooter({
	className,
	...props
}: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="alert-dialog-footer"
			className={cn(
				"flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
				className,
			)}
			{...props}
		/>
	);
}

function AlertDialogTitle({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Title>) {
	return (
		<AlertDialogPrimitive.Title
			data-slot="alert-dialog-title"
			className={cn(
				/* T-SHARED-01 SH-02：标题 ink 700（值表 §10.6 弹窗文案结构）。 */
				"text-lg font-bold text-hh-ink",
				className,
			)}
			{...props}
		/>
	);
}

function AlertDialogDescription({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Description>) {
	return (
		<AlertDialogPrimitive.Description
			data-slot="alert-dialog-description"
			className={cn(
				/* T-SHARED-01 SH-02：描述 muted 14px（值表 §10.6 .muted 说明）。 */
				"text-hh-muted text-sm",
				className,
			)}
			{...props}
		/>
	);
}

function AlertDialogAction({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Action>) {
	return (
		<AlertDialogPrimitive.Action
			className={cn(buttonVariants(), className)}
			{...props}
		/>
	);
}

function AlertDialogCancel({
	className,
	...props
}: React.ComponentProps<typeof AlertDialogPrimitive.Cancel>) {
	return (
		<AlertDialogPrimitive.Cancel
			className={cn(buttonVariants({ variant: "outline" }), className)}
			{...props}
		/>
	);
}

export {
	AlertDialog,
	AlertDialogPortal,
	AlertDialogOverlay,
	AlertDialogTrigger,
	AlertDialogContent,
	AlertDialogHeader,
	AlertDialogFooter,
	AlertDialogTitle,
	AlertDialogDescription,
	AlertDialogAction,
	AlertDialogCancel,
};
