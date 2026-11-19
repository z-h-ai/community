"use client";

import { cn } from "@community/lib-shared/utils";
import {
	Dialog,
	DialogContent,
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
import { useState } from "react";
import { useCreatePost } from "../hooks/use-posts";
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

interface PostCreateFormProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}

export function PostCreateForm({ open, onOpenChange }: PostCreateFormProps) {
	const [title, setTitle] = useState("");
	const [content, setContent] = useState("");
	const [channel, setChannel] = useState<PostChannel>("CHAT");
	const createPost = useCreatePost();

	const handleSubmit = async () => {
		if (!content.trim()) return;

		await createPost.mutateAsync({
			title: title.trim() || undefined,
			content: content.trim(),
			channel,
		});

		setTitle("");
		setContent("");
		setChannel("CHAT");
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* 值表 §10.6 `.box`：surface/圆角 24/padding 30/--shadow-lg（HH_DIALOG_CONTENT 作用域覆盖，原 bg-background 玻璃盒退出） */}
			<DialogContent className={cn(HH_DIALOG_CONTENT, "sm:max-w-lg")}>
				<DialogHeader>
					<DialogTitle className={HH_DIALOG_TITLE}>
						发布帖子
					</DialogTitle>
				</DialogHeader>

				<div className="space-y-4">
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
								Object.keys(POST_CHANNELS) as PostChannelKey[]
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

					<Textarea
						placeholder="分享你的想法..."
						value={content}
						onChange={(e) => setContent(e.target.value)}
						rows={6}
						maxLength={10000}
						className={HH_TEXTAREA}
					/>

					<div className="flex justify-end gap-2">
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
							disabled={!content.trim() || createPost.isPending}
							className={HH_DIALOG_ACTION}
						>
							{createPost.isPending ? "发布中..." : "发布"}
						</button>
					</div>
				</div>
			</DialogContent>
		</Dialog>
	);
}
