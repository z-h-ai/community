"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import * as React from "react";

import { cn } from "../lib/utils";

function Dialog({
	...props
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
	return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}

function DialogTrigger({
	...props
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
	return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}

function DialogPortal({
	...props
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
	return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}

function DialogClose({
	...props
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
	return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}

function DialogOverlay({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Overlay>) {
	return (
		<DialogPrimitive.Overlay
			data-slot="dialog-overlay"
			className={cn(
				/*
				 * T-SHARED-01 SH-02（值表 §10.6 .modal）：遮罩 rgba(20,20,19,.35) +
				 * blur(4px)，替换旧 bg-black/45。
				 */
				"fixed inset-0 z-50 bg-hh-scrim backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
				className,
			)}
			{...props}
		/>
	);
}

function DialogContent({
	className,
	children,
	showCloseButton = true,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & {
	showCloseButton?: boolean;
}) {
	return (
		<DialogPortal data-slot="dialog-portal">
			<DialogOverlay />
			<DialogPrimitive.Content
				data-slot="dialog-content"
				className={cn(
					/*
					 * T-SHARED-01 SH-02（值表 §10.6 .box）：rounded-[24px] +
					 * border-hh-line + bg-hh-surface + shadow-hh-lg + 内距 24px，
					 * 清除 bg-background/border-border 旧灰系。
					 *
					 * 弹窗档位【四档制】（FORM-SOLO-R1 统筹方案三.1，覆盖
					 * MODAL-FIT-R1 旧三档制「3xl 上限不更大」口径——该限制已被
					 * 用户推翻，勿再引用）：
					 * ① 确认/提示类  sm:max-w-md  （448）
					 * ② 小表单类（≤4 字段/纯选择）sm:max-w-2xl（672，默认档）
					 * ③ 大表单/报名申请类 sm:max-w-4xl（896）——新增，报名弹窗
					 *    首个落地；实例覆盖须带同断点 sm: 前缀
					 * ④ sm:max-w-3xl（768）保留为存量豁免档，不再新增使用
					 * 组件默认值 sm:max-w-2xl 不动；移动端底部 sheet 形态由调用方
					 * 按 EventRegistrationModal HH_MODAL_BOX 模式追加
					 * （max-lg:top-auto max-lg:bottom-0 max-lg:max-w-none
					 * max-lg:translate-y-0 rounded-b-none rounded-t-[24px]）。
					 *
					 * twMerge 前缀铁律（MODAL-FIT-R1-E，X-ACCT-2/X-PUB-1 收口，
					 * 持续有效）：实例覆盖宽度必须带同断点 sm: 前缀。两形态坑：
					 * ① 实例写无前缀 max-w-* 会挤掉下方移动端兜底
					 *    max-w-[calc(100%-2rem)]，390 视口贴边溢出；
					 * ② 本基类 sm:max-w-* 是变体类，会覆盖实例写的无前缀
					 *    max-w 类——覆盖从未生效（桌面恒吃基线默认）。
					 *
					 * 表单字段栅格【单列制】（FORM-SOLO-R1 统筹方案三.2，覆盖
					 * MODAL-FIT-R1-D 旧「grid-cols-1 sm:grid-cols-2 两列封顶」
					 * 口径——已被用户推翻勿再引用）：输入字段一律 grid-cols-1，
					 * 任何断点不做多列（sm:/md:/lg: 前缀的 grid-cols-2/3/4 都
					 * 不做）。豁免：只读展示字段（label:value 对）、卡片墙/画廊/
					 * 标签墙/选项卡墙、Switch 设置卡。行距 space-y-4~6 不压缩。
					 */
					"fixed top-[50%] left-[50%] z-50 grid w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-3 rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 sm:max-w-2xl",
					className,
				)}
				{...props}
			>
				{children}
				{showCloseButton ? (
					<DialogPrimitive.Close
						data-slot="dialog-close"
						className="absolute right-[18px] top-[14px] z-10 rounded-full border border-transparent p-1 text-hh-muted transition-colors hover:bg-hh-fill hover:text-hh-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 disabled:pointer-events-none"
					>
						<XIcon className="size-4" />
						<span className="sr-only">Close</span>
					</DialogPrimitive.Close>
				) : null}
			</DialogPrimitive.Content>
		</DialogPortal>
	);
}

function DialogHeader({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="dialog-header"
			className={cn("flex flex-col gap-1.5 text-left", className)}
			{...props}
		/>
	);
}

function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
	return (
		<div
			data-slot="dialog-footer"
			className={cn(
				"flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
				className,
			)}
			{...props}
		/>
	);
}

function DialogTitle({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
	return (
		<DialogPrimitive.Title
			data-slot="dialog-title"
			className={cn(
				/* T-SHARED-01 SH-02：标题 ink 700（值表 §10.6 弹窗文案结构 .h2）。 */
				"font-brand text-lg font-bold tracking-tight text-hh-ink",
				className,
			)}
			{...props}
		/>
	);
}

function DialogDescription({
	className,
	...props
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
	return (
		<DialogPrimitive.Description
			data-slot="dialog-description"
			className={cn(
				/* T-SHARED-01 SH-02：描述 muted 14px（值表 §10.6 .muted 说明）。 */
				"text-sm text-hh-muted",
				className,
			)}
			{...props}
		/>
	);
}

export {
	Dialog,
	DialogClose,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogOverlay,
	DialogPortal,
	DialogTitle,
	DialogTrigger,
};
