"use client";

import { cn } from "@community/lib-shared/utils";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Textarea } from "@community/ui/ui/textarea";
import type { PostChannel } from "@prisma/client";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
	postMutationErrorMessage,
	useCreatePost,
	useUpdatePost,
} from "../hooks/use-posts";
import { POST_CHANNELS, type PostChannelKey } from "../lib/post-channels";
import {
	HH_BTN_GHOST,
	HH_DIALOG_ACTION,
	HH_DIALOG_CONTENT,
	HH_DIALOG_TITLE,
	HH_INPUT,
	HH_SELECT_TRIGGER,
	HH_TEXTAREA,
} from "./huahuo-posts";

/** 编辑模式回填值（来自帖子详情；不含 images——PUT 不带该字段，服务端保留原配图） */
export interface PostFormInitialValue {
	title: string;
	content: string;
	channel: PostChannel;
}

interface PostCreateFormProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	/** 传入即为编辑模式：提交 PUT /api/posts/:id */
	postId?: string;
	initialValue?: PostFormInitialValue;
}

export function PostCreateForm({
	open,
	onOpenChange,
	postId,
	initialValue,
}: PostCreateFormProps) {
	const isEdit = !!postId;
	const [title, setTitle] = useState("");
	const [content, setContent] = useState("");
	const [channel, setChannel] = useState<PostChannel>("CHAT");
	const createPost = useCreatePost();
	const updatePost = useUpdatePost();
	const isPending = createPost.isPending || updatePost.isPending;

	// Dialog 关闭不卸载 state，只在 open 的 false→true 沿回填/重置；父组件重渲染带来的
	// initialValue 新引用（inline 对象）不重置，避免打字中被清稿
	const wasOpenRef = useRef(false);
	useEffect(() => {
		if (!open) {
			wasOpenRef.current = false;
			return;
		}
		if (wasOpenRef.current) return;
		wasOpenRef.current = true;
		setTitle(initialValue?.title ?? "");
		setContent(initialValue?.content ?? "");
		setChannel(initialValue?.channel ?? "CHAT");
	}, [open, initialValue]);

	const handleSubmit = async () => {
		if (!content.trim()) return;

		try {
			if (isEdit && postId) {
				// title 传 null 显式清空（服务端 title||null 落库）；images/link 不传保持原值
				await updatePost.mutateAsync({
					postId,
					data: {
						title: title.trim() || null,
						content: content.trim(),
						channel,
					},
				});
				toast.success("帖子已更新");
			} else {
				await createPost.mutateAsync({
					title: title.trim() || undefined,
					content: content.trim(),
					channel,
				});
				setTitle("");
				setContent("");
				setChannel("CHAT");
				toast.success("发布成功");
			}
			onOpenChange(false);
		} catch (error) {
			// 失败不再静默（原 await 无 catch，401/500 成为 unhandled rejection 无任何反馈）
			toast.error(
				postMutationErrorMessage(
					error,
					isEdit ? "更新失败，请重试" : "发布失败，请重试",
				),
			);
		}
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* 值表 §10.6 `.box`：surface/圆角 24/padding 30/--shadow-lg（HH_DIALOG_CONTENT 作用域覆盖，原 bg-background 玻璃盒退出）；MODAL-FIT-R1 表单类 → sm:max-w-2xl */}
			<DialogContent className={cn(HH_DIALOG_CONTENT, "sm:max-w-2xl")}>
				<DialogHeader>
					<DialogTitle className={HH_DIALOG_TITLE}>
						{isEdit ? "编辑帖子" : "发布帖子"}
					</DialogTitle>
					{/* DEF-PUB-026 伴生：Radix Dialog 缺 Description 会 console 警告且
					    读屏缺上下文——补视觉隐藏描述 */}
					<DialogDescription className="sr-only">
						{isEdit
							? "修改帖子内容后保存。"
							: "选择频道并填写内容，发布到社区动态。"}
					</DialogDescription>
				</DialogHeader>

				<div className="space-y-4">
					{/* FORM-SOLO-R1 字段栅格：频道/标题单列（输入字段任何断点不多列，字段顺序不变） */}
					<div className="grid grid-cols-1 gap-4">
						<Select
							value={channel}
							onValueChange={(v) => setChannel(v as PostChannel)}
						>
							{/* 值表 §10.3 `.select` token 档：44px/圆角 14/带边/底 bg */}
							<SelectTrigger className={HH_SELECT_TRIGGER}>
								<SelectValue placeholder="选择频道" />
							</SelectTrigger>
							<SelectContent>
								{(
									Object.keys(
										POST_CHANNELS,
									) as PostChannelKey[]
								).map((key) => {
									const ch = POST_CHANNELS[key];
									const Icon = ch.icon;
									return (
										<SelectItem key={key} value={key}>
											<span className="flex items-center gap-2">
												<Icon
													className={`h-4 w-4 ${ch.color}`}
												/>
												{ch.label}
											</span>
										</SelectItem>
									);
								})}
							</SelectContent>
						</Select>

						<Input
							placeholder="标题（可选）"
							value={title}
							onChange={(e) => setTitle(e.target.value)}
							maxLength={200}
							className={HH_INPUT}
						/>
					</div>

					<Textarea
						placeholder="分享你的想法..."
						value={content}
						onChange={(e) => setContent(e.target.value)}
						rows={6}
						maxLength={10000}
						className={HH_TEXTAREA}
					/>

					{/* FORM-SOLO-R1 弹窗 footer：DialogFooter 规整（原直排裸 div）+ 上边
					    line 分隔（idiom 同 EventRegistrationModal HH_MODAL_FOOT 的
					    border-t + pt-4）；flex-row justify-end 保持原右对齐单行排布
					    （覆盖基类移动端 flex-col-reverse，交互不变）。取消 = HH_BTN_GHOST
					    与发布 = HH_DIALOG_ACTION 同为 HH_BTN 40px 档（HH_DIALOG_ACTION
					    即 HH_BTN_PRIMARY），同高同族。 */}
					<DialogFooter className="flex-row justify-end gap-2 border-t border-hh-line pt-4">
						<button
							type="button"
							onClick={() => onOpenChange(false)}
							className={HH_BTN_GHOST}
						>
							取消
						</button>
						<button
							type="button"
							onClick={handleSubmit}
							disabled={!content.trim() || isPending}
							className={HH_DIALOG_ACTION}
						>
							{isPending
								? isEdit
									? "保存中..."
									: "发布中..."
								: isEdit
									? "保存"
									: "发布"}
						</button>
					</DialogFooter>
				</div>
			</DialogContent>
		</Dialog>
	);
}
