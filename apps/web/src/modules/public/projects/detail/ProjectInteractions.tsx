"use client";

import { useToast } from "@/hooks/use-toast";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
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

			// 服务器已存在点赞（他端已赞/多窗口）：本地状态对齐真值
			if (response.status === 409) {
				setLiked(true);
				setLikeCount((prev) => prev + 1);
				return;
			}

			// 本地已赞但服务器无此赞：校正为未赞
			if (response.status === 404) {
				if (liked) {
					setLiked(false);
					setLikeCount((prev) => prev - 1);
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
