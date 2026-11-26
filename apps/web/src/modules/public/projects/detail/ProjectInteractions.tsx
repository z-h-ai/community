"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { useQueryClient } from "@tanstack/react-query";
import { HeartIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

interface ProjectInteractionsProps {
	projectId: string;
	initialLiked: boolean;
	initialLikeCount: number;
	isLoggedIn: boolean;
}

export function ProjectInteractions({
	projectId,
	initialLiked,
	initialLikeCount,
	isLoggedIn,
}: ProjectInteractionsProps) {
	const [liked, setLiked] = useState(initialLiked);
	const [likeCount, setLikeCount] = useState(initialLikeCount);
	const [isLoading, setIsLoading] = useState(false);
	const { toast } = useToast();
	const router = useRouter();
	const queryClient = useQueryClient();

	// W2：互动后失效列表缓存（useProjects staleTime 5min），返回列表不回退旧点赞值
	// W7：补失效详情缓存（["project", projectId] staleTime 5min，写法同
	// useProjectDetailQueries 的详情 query key），返回详情页不回退旧 likeCount
	const invalidateProjectLists = () => {
		queryClient.invalidateQueries({ queryKey: ["projects"] });
		queryClient.invalidateQueries({ queryKey: ["project", projectId] });
	};

	const handleLike = async () => {
		if (!isLoggedIn) {
			toast({
				title: "Sign in required",
				description: "You need to sign in to like projects",
				variant: "destructive",
			});
			router.push("/auth/login");
			return;
		}

		setIsLoading(true);
		try {
			const response = await fetch(`/api/projects/${projectId}/like`, {
				method: liked ? "DELETE" : "POST",
			});

			// 服务器已存在点赞（他端已赞/多窗口）：本地状态对齐真值；
			// 服务器 likeCount 已含本次赞，本地再 +1 会翻倍（W2），重取对齐计数
			if (response.status === 409) {
				setLiked(true);
				invalidateProjectLists();
				return;
			}

			// 本地已赞但服务器无此赞：校正为未赞，并重取真实计数
			if (response.status === 404) {
				if (liked) {
					setLiked(false);
					invalidateProjectLists();
				} else {
					toast({
						title: "Error",
						description:
							"This project does not exist or is unavailable.",
						variant: "destructive",
					});
				}
				return;
			}

			// 会话过期：回登录页
			if (response.status === 401) {
				toast({
					title: "Sign in required",
					description:
						"Your session has expired. Please sign in again.",
					variant: "destructive",
				});
				router.push("/auth/login");
				return;
			}

			if (!response.ok) {
				throw new Error("Failed to update like");
			}

			setLiked(!liked);
			setLikeCount((prev) => (liked ? prev - 1 : prev + 1));
			invalidateProjectLists();
		} catch (error) {
			console.error("Error updating like:", error);
			toast({
				title: "Error",
				description: "Failed to update like. Please try again.",
				variant: "destructive",
			});
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<Button
			variant={liked ? "default" : "outline"}
			size="sm"
			// DEF-PUB-026：视觉文本仅计数，可访问名按状态给全（MWG accessibility 4.1.2）
			aria-label={liked ? "取消点赞" : "点赞"}
			onClick={handleLike}
			disabled={isLoading}
			className={cn(
				"flex min-w-[72px] items-center justify-center gap-2",
				liked
					? "bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
					: "border-hh-line bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-none",
			)}
		>
			<HeartIcon className={`h-4 w-4 ${liked ? "fill-current" : ""}`} />
			{likeCount}
		</Button>
	);
}
