"use client";

import { useCallback, useState } from "react";
import { Badge } from "@community/ui/ui/badge";
import { UserAvatar } from "@community/ui/shared/UserAvatar";
import { CommentSection } from "@community/ui/ui/comments";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { POST_CHANNELS, type PostChannelKey } from "../lib/post-channels";
import { PostInteractions } from "./PostInteractions";
import { usePostDetail } from "../hooks/use-posts";
import { useSession } from "@community/lib-client/auth/client";
import { Loader2 } from "lucide-react";

interface PostDetailProps {
	postId: string;
}

export function PostDetail({ postId }: PostDetailProps) {
	const { data: post, isLoading } = usePostDetail(postId);
	const { data: session } = useSession();
	const [commentCount, setCommentCount] = useState<number | null>(null);
	const queryClient = useQueryClient();

	const handleCountChange = useCallback(
		(count: number) => {
			setCommentCount(count);
			queryClient.setQueriesData(
				{ queryKey: ["posts", "feed"] },
				(oldData: any) => {
					if (!oldData?.pages) return oldData;
					return {
						...oldData,
						pages: oldData.pages.map((page: any) => ({
							...page,
							items: page.items?.map((p: any) =>
								p.id === postId
									? { ...p, commentCount: count }
									: p,
							),
						})),
					};
				},
			);
		},
		[postId, queryClient],
	);

	if (isLoading) {
		return (
			<div className="flex justify-center py-12">
				<Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
			</div>
		);
	}

	if (!post) {
		return (
			<div className="py-12 text-center text-muted-foreground">
				帖子不存在或已被删除
			</div>
		);
	}

	const channel = POST_CHANNELS[post.channel as PostChannelKey];
	const ChannelIcon = channel?.icon;

	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<div className="glass-panel rounded-[2rem] p-5 sm:p-6">
				<div className="flex items-start gap-3">
					<Link
						href={
							post.user.username
								? `/u/${post.user.username}`
								: "#"
						}
					>
						<UserAvatar
							name={post.user.name}
							avatarUrl={post.user.image}
							className="h-11 w-11"
						/>
					</Link>
					<div className="min-w-0 flex-1">
						<div className="flex flex-wrap items-center gap-2">
							<span className="font-semibold text-foreground">
								{post.user.name}
							</span>
							{channel ? (
								<Badge
									variant="secondary"
									className="gap-1 rounded-full px-2 py-0.5 text-[10px]"
								>
									{ChannelIcon ? (
										<ChannelIcon
											className={`h-3 w-3 ${channel.color}`}
										/>
									) : null}
									{channel.label}
								</Badge>
							) : null}
						</div>
						<p className="mt-1 font-mono text-[11px] text-muted-foreground">
							{new Date(post.createdAt).toLocaleString("zh-CN")}
						</p>
					</div>
				</div>

				{post.title ? (
					<h1 className="mt-5 font-brand text-3xl font-bold leading-tight text-foreground sm:text-4xl">
						{post.title}
					</h1>
				) : null}

				<div className="mt-5 whitespace-pre-wrap text-base leading-8 text-foreground/90">
					{post.content}
				</div>

				{post.images?.length > 0 ? (
					<div className="mt-6 grid gap-3">
						{post.images.map((img: string, i: number) => (
							<img
								key={i}
								src={img}
								alt=""
								className="glass-panel w-full rounded-[1.5rem]"
								loading="lazy"
							/>
						))}
					</div>
				) : null}

				{post.linkedProject ? (
					<Link
						href={`/projects/${post.linkedProject.shortId || post.linkedProject.id}`}
						className="glass-panel glass-panel-hover mt-6 block rounded-[1.5rem] px-4 py-4 text-sm text-muted-foreground"
					>
						<span className="section-kicker text-foreground/70">
							Linked project
						</span>
						<p className="mt-2 text-base font-semibold text-foreground">
							{post.linkedProject.title}
						</p>
					</Link>
				) : null}

				<div className="mt-6 border-t border-border/70 pt-4">
					<PostInteractions
						postId={post.id}
						likeCount={post.likeCount}
						commentCount={commentCount ?? post.commentCount}
						isLiked={post.likes?.length > 0}
						isBookmarked={post.bookmarks?.length > 0}
					/>
				</div>
			</div>

			<div className="glass-panel rounded-[2rem] p-5 sm:p-6">
				<CommentSection
					entityType="POST"
					entityId={post.id}
					currentUserId={session?.user?.id}
					placeholder="说说你的想法..."
					showStats={true}
					allowReplies={true}
					onCountChange={handleCountChange}
				/>
			</div>
		</div>
	);
}
