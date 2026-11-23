"use client";

import { useSession } from "@/modules/account/auth/hooks/use-session";
import { Button } from "@community/ui/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { BookmarkIcon, HeartIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

interface ProjectInteractionsProps {
	projectId: string;
	initialLikeCount: number;
	initialIsLiked: boolean;
	initialIsBookmarked: boolean;
	variant?: "default" | "overlay";
}

export function ProjectInteractions({
	projectId,
	initialLikeCount,
	initialIsLiked,
	initialIsBookmarked,
	variant = "default",
}: ProjectInteractionsProps) {
	const { user } = useSession();
	const router = useRouter();
	const queryClient = useQueryClient();
	const [likeCount, setLikeCount] = useState(initialLikeCount);
	const [isLiked, setIsLiked] = useState(initialIsLiked);
	const [isBookmarked, setIsBookmarked] = useState(initialIsBookmarked);
	const [isPending, startTransition] = useTransition();

	// W2：互动后失效列表缓存（useProjects staleTime 5min）——否则返回列表回退
	// 旧的点赞/收藏值；本地状态已同步，重取只为让卡片 footer 计数对齐真值
	const invalidateProjectLists = () => {
		queryClient.invalidateQueries({ queryKey: ["projects"] });
	};

	const handleLike = () => {
		if (!user) {
			toast.error("请先登录");
			router.push("/auth/login");
			return;
		}

		startTransition(async () => {
			try {
				const response = await fetch(
					`/api/projects/${projectId}/like`,
					{
						method: isLiked ? "DELETE" : "POST",
						headers: {
							"Content-Type": "application/json",
						},
					},
				);

				// 服务器已存在点赞（他端已赞/多窗口）：本地状态对齐真值；
				// 服务器 likeCount 已含本次赞，本地再 +1 会翻倍（W2），重取对齐计数
				if (response.status === 409) {
					setIsLiked(true);
					invalidateProjectLists();
					return;
				}

				// 本地已赞但服务器无此赞：校正为未赞，并重取真实计数
				if (response.status === 404) {
					if (isLiked) {
						setIsLiked(false);
						invalidateProjectLists();
					} else {
						toast.error("项目不存在或已下架");
					}
					return;
				}

				// 会话过期：回登录页
				if (response.status === 401) {
					toast.error("登录已过期，请重新登录");
					router.push("/auth/login");
					return;
				}

				if (!response.ok) {
					throw new Error("操作失败");
				}

				setIsLiked(!isLiked);
				setLikeCount((prev) => (isLiked ? prev - 1 : prev + 1));
				invalidateProjectLists();
			} catch (error) {
				toast.error("操作失败，请重试");
				console.error("Like error:", error);
			}
		});
	};

	const handleBookmark = () => {
		if (!user) {
			toast.error("请先登录");
			return;
		}

		startTransition(async () => {
			try {
				const response = await fetch(
					`/api/projects/${projectId}/bookmark`,
					{
						method: isBookmarked ? "DELETE" : "POST",
						headers: {
							"Content-Type": "application/json",
						},
					},
				);

				// W2：400=收藏自己的作品（服务端明确拒绝，不再笼统报「操作失败」）
				if (response.status === 400) {
					toast.error("不能收藏自己的作品");
					return;
				}

				// 服务器已存在收藏（他端已藏/多窗口）：本地状态对齐真值
				if (response.status === 409) {
					setIsBookmarked(true);
					toast.info("该项目已在收藏中");
					invalidateProjectLists();
					return;
				}

				// 本地已收藏但服务器无此收藏：校正为未收藏
				if (response.status === 404) {
					if (isBookmarked) {
						setIsBookmarked(false);
						invalidateProjectLists();
					} else {
						toast.error("项目不存在或已下架");
					}
					return;
				}

				// 会话过期：回登录页
				if (response.status === 401) {
					toast.error("登录已过期，请重新登录");
					router.push("/auth/login");
					return;
				}

				if (!response.ok) {
					throw new Error("操作失败");
				}

				setIsBookmarked(!isBookmarked);
				toast.success(isBookmarked ? "已取消收藏" : "已收藏");
				invalidateProjectLists();
			} catch (error) {
				toast.error("操作失败，请重试");
				console.error("Bookmark error:", error);
			}
		});
	};

	return (
		<div
			className={`flex gap-2 ${variant === "overlay" ? "flex-col" : ""}`}
		>
			<Button
				variant={variant === "overlay" ? "secondary" : "ghost"}
				size="sm"
				onClick={handleLike}
				disabled={isPending}
				className={`flex items-center gap-1 ${
					variant === "overlay"
						? "rounded-full bg-hh-surface/90 text-hh-muted shadow-hh backdrop-blur-sm hover:bg-hh-fill hover:text-hh-ink"
						: "rounded-full p-1 text-hh-muted hover:bg-hh-fill"
				}`}
			>
				{/* GAP-14：点赞 pop 弹跳（animate-pop utility ← @theme --animate-pop，
					MAJOR 返工后产物才有该 keyframes；key 换值重放） */}
				<HeartIcon
					key={`${isLiked}-${likeCount}`}
					className={`h-4 w-4 ${
						isLiked
							? "fill-hh-primary text-hh-primary animate-pop"
							: "text-hh-muted"
					}`}
				/>
				{variant === "default" && (
					<span className="text-xs text-hh-muted">{likeCount}</span>
				)}
			</Button>

			<Button
				variant={variant === "overlay" ? "secondary" : "ghost"}
				size="sm"
				onClick={handleBookmark}
				disabled={isPending}
				className={`${
					variant === "overlay"
						? "rounded-full bg-hh-surface/90 text-hh-muted shadow-hh backdrop-blur-sm hover:bg-hh-fill hover:text-hh-ink"
						: "rounded-full p-1 text-hh-muted hover:bg-hh-fill"
				}`}
			>
				<BookmarkIcon
					className={`h-4 w-4 ${
						isBookmarked
							? "fill-hh-primary text-hh-primary"
							: "text-hh-muted"
					}`}
				/>
			</Button>
		</div>
	);
}
