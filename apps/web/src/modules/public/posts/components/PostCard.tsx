"use client";

import { GradientImage } from "@/modules/public/shared/components/GradientCover";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { cn } from "@community/lib-shared/utils";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { POST_CHANNELS, type PostChannelKey } from "../lib/post-channels";
import { PostInteractions } from "./PostInteractions";
import {
	HH_CARD,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_INLINE_ROW,
	HH_META,
	HH_TAG_INK,
	HH_TAG_MUTED,
} from "./huahuo-posts";

interface PostCardProps {
	post: {
		id: string;
		title?: string | null;
		content: string;
		images: string[];
		channel: string;
		likeCount: number;
		commentCount: number;
		viewCount: number;
		pinned: boolean;
		createdAt: string;
		user: {
			id: string;
			name: string;
			username?: string | null;
			image?: string | null;
		};
		linkedProject?: {
			id: string;
			title: string;
			shortId?: string | null;
		} | null;
		linkedEvent?: {
			id: string;
			title: string;
			shortId?: string | null;
		} | null;
		likes?: { id: string }[];
		bookmarks?: { id: string }[];
	};
}

export function PostCard({ post }: PostCardProps) {
	const channel = POST_CHANNELS[post.channel as PostChannelKey];
	const ChannelIcon = channel?.icon;
	const timeAgo = getRelativeTime(post.createdAt);
	const router = useRouter();

	return (
		// 值表 §10.2 `.card`（HH_CARD）+ `a.card` hover（HH_CARD_INTERACTIVE）；
		// 原 glass-panel-hover/spotlight-panel 旧玻璃类退出（S-07：基类不在 live 链，页内消费点直换花火卡族）
		<div
			data-slot="post-card"
			className={cn(
				HH_CARD,
				HH_CARD_INTERACTIVE,
				"flex flex-col gap-3 overflow-hidden",
			)}
		>
			{/* Header: avatar + name + channel + time */}
			<div className="mb-3 flex items-center gap-2">
				<Link
					href={post.user.username ? `/u/${post.user.username}` : "#"}
				>
					<UserAvatar
						name={post.user.name}
						avatarUrl={post.user.image}
						userId={post.user.id}
						className="h-8 w-8"
					/>
				</Link>
				<div className="flex flex-1 flex-col">
					<div className="flex items-center gap-2">
						<span className="text-sm font-medium text-hh-ink">
							{post.user.name}
						</span>
						{channel && (
							<span className={HH_TAG_MUTED}>
								{ChannelIcon && (
									<ChannelIcon
										className={`h-3 w-3 ${channel.color}`}
									/>
								)}
								{channel.label}
							</span>
						)}
						{post.pinned && (
							// 置顶 = §10.5 `.tag.ink`（featured 语言）；原 Badge destructive 红退出（D-7 零红）
							<span className={HH_TAG_INK}>置顶</span>
						)}
					</div>
					<span className={cn(HH_META, "font-brand tabular-nums")}>
						{timeAgo}
					</span>
				</div>
			</div>

			{/* Content */}
			<Link href={`/posts/${post.id}`} className="block">
				{post.title && (
					<h3 className={cn(HH_H3, "mb-1")}>{post.title}</h3>
				)}
				<p className="line-clamp-4 text-sm leading-[1.6] whitespace-pre-wrap text-hh-ink/90">
					{post.content}
				</p>

				{/* Images（PB-1：加载失败/空地址渐变占位，seed=id+i 稳定配色） */}
				{post.images.length > 0 && (
					<div
						className={`mt-3 grid gap-2 ${post.images.length === 1 ? "grid-cols-1" : post.images.length === 2 ? "grid-cols-2" : "grid-cols-2 sm:grid-cols-3"}`}
					>
						{post.images.slice(0, 3).map((img, i) => (
							<div
								key={i}
								className="relative aspect-square overflow-hidden rounded-[12px] border border-hh-line bg-hh-fill"
							>
								<GradientImage
									src={img}
									seedId={`${post.id}#${i}`}
									title={post.title || post.content}
									className="absolute inset-0"
									imgClassName="object-cover"
									textClassName="text-3xl font-semibold"
								/>
								{i === 2 && post.images.length > 3 && (
									<div className="absolute inset-0 z-[1] flex items-center justify-center bg-black/40 text-lg font-bold text-white">
										+{post.images.length - 3}
									</div>
								)}
							</div>
						))}
					</div>
				)}

				{/* Linked project/event（§10.5 .sp-item 行卡语言） */}
				{post.linkedProject && (
					<div className={cn(HH_INLINE_ROW, "mt-2")}>
						关联项目: {post.linkedProject.title}
					</div>
				)}
				{post.linkedEvent && (
					<div className={cn(HH_INLINE_ROW, "mt-2")}>
						关联活动: {post.linkedEvent.title}
					</div>
				)}
			</Link>

			{/* Interactions */}
			<div className="mt-3 border-t border-hh-line pt-2">
				<PostInteractions
					postId={post.id}
					likeCount={post.likeCount}
					commentCount={post.commentCount}
					isLiked={post.likes && post.likes.length > 0}
					isBookmarked={post.bookmarks && post.bookmarks.length > 0}
					onCommentClick={() => router.push(`/posts/${post.id}`)}
				/>
			</div>
		</div>
	);
}

function getRelativeTime(dateStr: string): string {
	const now = Date.now();
	const date = new Date(dateStr).getTime();
	const diff = now - date;
	const minutes = Math.floor(diff / 60000);
	if (minutes < 1) return "刚刚";
	if (minutes < 60) return `${minutes}分钟前`;
	const hours = Math.floor(minutes / 60);
	if (hours < 24) return `${hours}小时前`;
	const days = Math.floor(hours / 24);
	if (days < 30) return `${days}天前`;
	return new Date(dateStr).toLocaleDateString("zh-CN");
}
