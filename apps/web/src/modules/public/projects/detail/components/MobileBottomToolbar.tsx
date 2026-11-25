"use client";

import { useKeyboardDetection } from "@community/lib-client/hooks/use-keyboard-detection";
import { cn } from "@community/lib-shared/utils";
import { ProjectBookmarkButton } from "@community/ui/ui/project-bookmark-button";
import { ExternalLinkIcon, Share2Icon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { useProjectDelete } from "../hooks/useProjectDelete";
import { ProjectInteractions } from "../ProjectInteractions";

interface MobileBottomToolbarProps {
	projectId: string;
	projectUrl?: string | null;
	isOwner: boolean;
	currentUserId?: string;
	userLike: boolean;
	likeCount: number;
	userBookmark: boolean;
}

export function MobileBottomToolbar({
	projectId,
	projectUrl,
	isOwner,
	currentUserId,
	userLike,
	likeCount,
	userBookmark,
}: MobileBottomToolbarProps) {
	const isKeyboardVisible = useKeyboardDetection();
	// W7（P1）：owner 删除入口（确认弹窗 → DELETE → 跳列表页）
	const { confirmDelete, isDeleting } = useProjectDelete(projectId);
	const handleShare = async () => {
		const shareUrl = window.location.href;

		if (navigator.share) {
			try {
				await navigator.share({
					title: "项目详情",
					text: "来看看这个作品",
					url: shareUrl,
				});
				return;
			} catch (error) {
				if (
					error instanceof DOMException &&
					error.name === "AbortError"
				) {
					return;
				}
			}
		}

		try {
			await navigator.clipboard.writeText(shareUrl);
			toast.success("链接已复制");
		} catch (error) {
			console.error("Error copying share link:", error);
			toast.error("分享失败，请稍后重试");
		}
	};

	return (
		<div
			className={cn(
				"fixed right-0 left-0 z-50 flex h-14 items-center justify-center border-t border-hh-line bg-hh-glass-tabs px-4 backdrop-blur-[10px] transition-transform duration-300 lg:hidden",
				isKeyboardVisible ? "translate-y-full" : "translate-y-0",
			)}
			style={{
				/* T-SHELL-V31-04 SH-M2：TabBar 全页常驻后本条抬升其上——值表
				   §9.4 同款公式（TabBar bottom 12 + h 68 + 6 间隙 = 86px），
				   与活动详情 MobileCTA 一致。 */
				bottom: "calc(86px + env(safe-area-inset-bottom, 0px))",
			}}
		>
			<div className="flex w-full max-w-sm items-center gap-3">
				<ProjectInteractions
					projectId={projectId}
					initialLiked={userLike}
					initialLikeCount={likeCount}
					isLoggedIn={!!currentUserId}
				/>
				{!isOwner && (
					<ProjectBookmarkButton
						projectId={projectId}
						initialBookmarked={userBookmark}
						isLoggedIn={!!currentUserId}
					/>
				)}
				<button
					type="button"
					onClick={handleShare}
					className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-hh-surface text-hh-ink shadow-hh transition-colors duration-200 ease-hh hover:bg-hh-fill"
					aria-label="分享作品"
				>
					<Share2Icon className="h-4 w-4" />
				</button>
				{isOwner && (
					<button
						type="button"
						onClick={confirmDelete}
						disabled={isDeleting}
						className="inline-flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-hh-surface text-hh-orange-d shadow-hh transition-colors duration-200 ease-hh hover:bg-hh-fill"
						aria-label="删除作品"
					>
						<Trash2Icon className="h-4 w-4" />
					</button>
				)}
				{projectUrl && (
					<a
						href={projectUrl}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex h-8 min-w-0 flex-1 items-center justify-center gap-2 truncate rounded-full bg-none bg-hh-primary px-3.5 text-[13px] font-semibold text-hh-white shadow-hh-primary transition-shadow duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)]"
					>
						访问作品
						<ExternalLinkIcon className="h-3.5 w-3.5 flex-shrink-0" />
					</a>
				)}
			</div>
		</div>
	);
}
