"use client";

import { useSession } from "@/modules/account/auth/hooks/use-session";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Bookmark, Heart, MessageCircle } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useTogglePostBookmark, useTogglePostLike } from "../hooks/use-posts";
import {
	HH_INTERACT_BASE,
	HH_INTERACT_LIKE,
	HH_INTERACT_SURFACE,
} from "./huahuo-posts";

interface PostInteractionsProps {
	postId: string;
	likeCount: number;
	commentCount: number;
	isLiked?: boolean;
	isBookmarked?: boolean;
	onCommentClick?: () => void;
}

export function PostInteractions({
	postId,
	likeCount,
	commentCount,
	isLiked,
	isBookmarked,
	onCommentClick,
}: PostInteractionsProps) {
	const { user } = useSession();
	const router = useRouter();
	const likeMutation = useTogglePostLike();
	const bookmarkMutation = useTogglePostBookmark();

	// 未登录点击（W1）：401 不再静默——toast 提示并跳登录（对齐 ProjectInteractions 现有模式）
	const requireLogin = () => {
		if (user) return true;
		toast.error("请先登录");
		router.push("/auth/login");
		return false;
	};

	return (
		// 互动行：ghost 壳 + muted 基线；已赞/收藏 = 花火橙系强调（D-7 零红，原 red-500/amber-500 退出；
		// hover:bg-hh-fill 压掉共享 ghost 变体的 accent 靛蓝浅底）
		<div className="flex items-center gap-1">
			<Button
				variant="ghost"
				size="sm"
				// DEF-PUB-026：视觉文本仅计数，可访问名按状态给全（MWG accessibility 4.1.2）
				aria-label={isLiked ? "取消点赞" : "点赞"}
				className={cn(
					"h-8 gap-1 px-2 text-xs",
					HH_INTERACT_BASE,
					HH_INTERACT_SURFACE,
					"hover:text-hh-orange-d",
				)}
				onClick={(e) => {
					e.preventDefault();
					e.stopPropagation();
					if (!requireLogin()) return;
					likeMutation.mutate(postId);
				}}
				disabled={likeMutation.isPending}
			>
				<Heart
					className={cn(
						"h-4 w-4",
						isLiked
							? "fill-hh-orange text-hh-orange"
							: "text-hh-muted",
					)}
				/>
				<span
					className={cn(
						"transition-colors",
						isLiked ? HH_INTERACT_LIKE : "",
					)}
				>
					{likeCount}
				</span>
			</Button>

			<Button
				variant="ghost"
				size="sm"
				className={cn(
					"h-8 gap-1 px-2 text-xs",
					HH_INTERACT_BASE,
					HH_INTERACT_SURFACE,
				)}
				onClick={(e) => {
					e.preventDefault();
					e.stopPropagation();
					onCommentClick?.();
				}}
			>
				<MessageCircle className="h-4 w-4" />
				<span>{commentCount}</span>
			</Button>

			<Button
				variant="ghost"
				size="sm"
				// DEF-PUB-026：icon-only 收藏钮补可访问名（MWG accessibility 4.1.2）
				aria-label={isBookmarked ? "取消收藏" : "收藏"}
				className={cn(
					"h-8 px-2 text-xs",
					HH_INTERACT_BASE,
					HH_INTERACT_SURFACE,
					"hover:text-hh-orange-d",
				)}
				onClick={(e) => {
					e.preventDefault();
					e.stopPropagation();
					if (!requireLogin()) return;
					bookmarkMutation.mutate(postId);
				}}
				disabled={bookmarkMutation.isPending}
			>
				<Bookmark
					className={cn(
						"h-4 w-4",
						isBookmarked
							? "fill-hh-orange-d text-hh-orange-d"
							: "text-hh-muted",
					)}
				/>
			</Button>
		</div>
	);
}
