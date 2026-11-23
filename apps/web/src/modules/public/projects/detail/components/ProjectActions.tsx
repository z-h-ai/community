import { cn } from "@community/lib-shared/utils";
import { ProjectBookmarkButton } from "@community/ui/ui/project-bookmark-button";
import { EditIcon, ExternalLinkIcon, Trash2Icon } from "lucide-react";
import Link from "next/link";
import { useProjectDelete } from "../hooks/useProjectDelete";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
} from "../../components/huahuo-projects";
import { ProjectInteractions } from "../ProjectInteractions";

interface ProjectActionsProps {
	projectId: string;
	projectUrl?: string | null;
	isOwner: boolean;
	currentUserId?: string;
	userLike: boolean;
	likeCount: number;
	userBookmark: boolean;
}

/** P102 桌面动作列：编辑 `.btn-ghost`、访问作品 `.btn-primary`（§10.1，缩至 btn-sm 档）；
 * W7（P1）owner 增补「删除」入口：确认弹窗 → DELETE → 跳列表页 */
export function ProjectActions({
	projectId,
	projectUrl,
	isOwner,
	currentUserId,
	userLike,
	likeCount,
	userBookmark,
}: ProjectActionsProps) {
	const { confirmDelete, isDeleting } = useProjectDelete(projectId);

	return (
		<div className="hidden flex-col gap-3 md:flex lg:ml-6 lg:w-auto">
			{isOwner && (
				<>
					<Link
						href={`/projects/${projectId}/edit`}
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
					>
						<EditIcon className="h-3.5 w-3.5" />
						编辑
					</Link>
					<button
						type="button"
						onClick={confirmDelete}
						disabled={isDeleting}
						className={cn(
							HH_BTN_GHOST,
							HH_BTN_SM,
							"text-hh-orange-d hover:text-hh-orange-d",
						)}
					>
						<Trash2Icon className="h-3.5 w-3.5" />
						删除
					</button>
				</>
			)}
			<div className="flex flex-col gap-2">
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
			</div>
			{projectUrl && (
				<a
					href={projectUrl}
					target="_blank"
					rel="noopener noreferrer"
					className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
				>
					访问作品
					<ExternalLinkIcon className="h-3.5 w-3.5" />
				</a>
			)}
		</div>
	);
}
