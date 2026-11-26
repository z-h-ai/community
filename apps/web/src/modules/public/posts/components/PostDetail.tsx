"use client";

import { GradientImage } from "@/modules/public/shared/components/GradientCover";
import { useConfirmationAlert } from "@/modules/shared/components/ConfirmationAlertProvider";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { useSession } from "@community/lib-client/auth/client";
import { cn } from "@community/lib-shared/utils";
import { CommentSection } from "@community/ui/ui/comments";
import { useQueryClient } from "@tanstack/react-query";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import {
	postMutationErrorMessage,
	useDeletePost,
	usePostDetail,
} from "../hooks/use-posts";
import { POST_CHANNELS, type PostChannelKey } from "../lib/post-channels";
import { PostCreateForm } from "./PostCreateForm";
import { PostInteractions } from "./PostInteractions";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_INTERACTIVE,
	HH_CARD_LABEL,
	HH_CARD_SOFT,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_TITLE,
	HH_TAG_MUTED,
} from "./huahuo-posts";

interface PostDetailProps {
	postId: string;
}

export function PostDetail({ postId }: PostDetailProps) {
	const { data: post, isLoading } = usePostDetail(postId);
	const { data: session } = useSession();
	const router = useRouter();
	const [commentCount, setCommentCount] = useState<number | null>(null);
	const [showEdit, setShowEdit] = useState(false);
	const queryClient = useQueryClient();
	const deletePost = useDeletePost();
	const { confirm } = useConfirmationAlert();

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
				<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
			</div>
		);
	}

	if (!post) {
		// 未知 ID 空态：行为与基线一致（页内兜底文案，无路由变更）
		return (
			<div className={cn(HH_MUTED_TEXT, "py-12 text-center")}>
				帖子不存在或已被删除
			</div>
		);
	}

	const channel = POST_CHANNELS[post.channel as PostChannelKey];
	const ChannelIcon = channel?.icon;
	const isAuthor = !!session?.user?.id && post.userId === session.user.id;

	// 删除走全局确认链（(main) layout 已挂 ConfirmationAlertProvider）；destructive 按仓库先例（DeleteOrganizationForm）
	const handleDelete = () => {
		confirm({
			title: "删除帖子",
			message: "删除后无法恢复，确定要删除这条帖子吗？",
			confirmLabel: "删除",
			destructive: true,
			onConfirm: async () => {
				try {
					await deletePost.mutateAsync(post.id);
					toast.success("帖子已删除");
					router.push("/posts");
				} catch (error) {
					toast.error(
						postMutationErrorMessage(error, "删除失败，请重试"),
					);
				}
			},
		});
	};

	return (
		// DARK-R1-PUB-D1：桌面双栏（主列 minmax(0,1fr) + 320px 侧栏），移动 <lg 单列堆叠与原顺序一致
		<div className="mx-auto w-full max-w-[1040px] space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8 lg:space-y-0">
			{/* 主列：正文卡 + 评论卡 */}
			<div className="flex flex-col gap-6">
				{/* 正文卡：值表 §10.2 `.card`（HH_CARD，原 glass-panel rounded-[2rem] p-5 sm:p-6 退出） */}
				<div className={HH_CARD}>
					<div className="flex items-start gap-3">
						<Link href={`/u/${post.user.username || post.user.id}`}>
							<UserAvatar
								name={post.user.name}
								avatarUrl={post.user.image}
								userId={post.user.id}
								className="h-11 w-11"
							/>
						</Link>
						<div className="min-w-0 flex-1">
							<div className="flex flex-wrap items-center gap-2">
								<span className="text-sm font-semibold text-hh-ink">
									{post.user.name}
								</span>
								{channel ? (
									<span className={HH_TAG_MUTED}>
										{ChannelIcon ? (
											<ChannelIcon
												className={`h-3 w-3 ${channel.color}`}
											/>
										) : null}
										{channel.label}
									</span>
								) : null}
							</div>
							<p
								className={cn(
									HH_META,
									"mt-1 font-brand tabular-nums",
								)}
							>
								{new Date(post.createdAt).toLocaleString(
									"zh-CN",
								)}
							</p>
						</div>
						{isAuthor ? (
							// 作者操作入口（W1）：编辑复用发帖表单弹窗，删除走全局确认链；
							// 桌面由侧栏「作者操作卡」承接，正文卡入口 lg:hidden 避免双入口
							<div className="ml-auto flex shrink-0 gap-2 lg:hidden">
								<button
									type="button"
									onClick={() => setShowEdit(true)}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									<Pencil className="h-3.5 w-3.5" />
									编辑
								</button>
								<button
									type="button"
									onClick={handleDelete}
									disabled={deletePost.isPending}
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								>
									<Trash2 className="h-3.5 w-3.5" />
									删除
								</button>
							</div>
						) : null}
					</div>

					{/* 帖题 = §2.2 `.h1`（HH_PAGE_TITLE 30/800，原 3xl/4xl 退出） */}
					{post.title ? (
						<h1 className={cn(HH_PAGE_TITLE, "mt-5")}>
							{post.title}
						</h1>
					) : null}

					<div className="mt-5 text-base leading-8 whitespace-pre-wrap text-hh-ink/90">
						{post.content}
					</div>

					{/* 配图：值表 §10.3 `.drop`/媒体 16px 圆角语言（原 glass-panel rounded-[1.5rem] 退出）；PB-1 渐变占位 */}
					{post.images?.length > 0 ? (
						<div className="mt-6 grid gap-3">
							{post.images.map((img: string, i: number) => (
								<GradientImage
									key={i}
									src={img}
									seedId={`${postId}#${i}`}
									title={post.title}
									className="aspect-video w-full rounded-[16px] border border-hh-line bg-hh-fill"
									imgClassName="object-cover"
								/>
							))}
						</div>
					) : null}

					{/* 关联项目卡：§10.2 `.card.soft` + `a.card` hover（原 glass-panel glass-panel-hover rounded-[1.5rem] 退出）；桌面由侧栏副本承接，正文卡内 lg:hidden */}
					{post.linkedProject ? (
						<Link
							href={`/projects/${post.linkedProject.shortId || post.linkedProject.id}`}
							className={cn(
								HH_CARD_SOFT,
								HH_CARD_INTERACTIVE,
								"mt-6 block lg:hidden",
							)}
						>
							<span className={HH_CARD_LABEL}>关联项目</span>
							<p className={cn(HH_H3, "mt-2")}>
								{post.linkedProject.title}
							</p>
						</Link>
					) : null}

					<div className="mt-6 border-t border-hh-line pt-4">
						<PostInteractions
							postId={post.id}
							likeCount={post.likeCount}
							commentCount={commentCount ?? post.commentCount}
							isLiked={post.likes?.length > 0}
							isBookmarked={post.bookmarks?.length > 0}
						/>
					</div>
				</div>

				{/* 评论区卡：值表 §10.2 `.card`（原 glass-panel rounded-[2rem] p-5 sm:p-6 退出；CommentSection 共享件本体消费不改） */}
				<div className={HH_CARD}>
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

			{/* 桌面侧栏（≥lg）：作者卡 / 作者操作卡 / 关联项目卡；移动端整体 hidden，正文卡内元素照旧 */}
			<aside className="hidden lg:flex lg:flex-col lg:gap-6">
				{/* 作者卡：复述正文卡已有信息，纯展示无新数据请求 */}
				<div className={HH_CARD_SOFT}>
					<div className="flex items-center gap-3">
						<Link href={`/u/${post.user.username || post.user.id}`}>
							<UserAvatar
								name={post.user.name}
								avatarUrl={post.user.image}
								userId={post.user.id}
								className="h-11 w-11"
							/>
						</Link>
						<div className="min-w-0 flex-1">
							<Link
								href={`/u/${post.user.username || post.user.id}`}
								className="text-sm font-semibold text-hh-ink hover:underline"
							>
								{post.user.name}
							</Link>
							{channel ? (
								<span className={cn(HH_TAG_MUTED, "mt-1")}>
									{ChannelIcon ? (
										<ChannelIcon
											className={`h-3 w-3 ${channel.color}`}
										/>
									) : null}
									{channel.label}
								</span>
							) : null}
						</div>
					</div>
					<p className={cn(HH_META, "mt-3 font-brand tabular-nums")}>
						{new Date(post.createdAt).toLocaleString("zh-CN")}
					</p>
				</div>

				{/* 作者操作卡：同一 setShowEdit/handleDelete 状态的第二入口（桌面） */}
				{isAuthor ? (
					<div className={cn(HH_CARD_SOFT, "flex flex-col gap-2")}>
						<button
							type="button"
							onClick={() => setShowEdit(true)}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<Pencil className="h-3.5 w-3.5" />
							编辑帖子
						</button>
						<button
							type="button"
							onClick={handleDelete}
							disabled={deletePost.isPending}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<Trash2 className="h-3.5 w-3.5" />
							删除帖子
						</button>
					</div>
				) : null}

				{/* 关联项目卡（桌面副本）：同一条数据两处条件渲染，与 TaskHall 双份渲染先例一致 */}
				{post.linkedProject ? (
					<Link
						href={`/projects/${post.linkedProject.shortId || post.linkedProject.id}`}
						className={cn(
							HH_CARD_SOFT,
							HH_CARD_INTERACTIVE,
							"hidden lg:block",
						)}
					>
						<span className={HH_CARD_LABEL}>关联项目</span>
						<p className={cn(HH_H3, "mt-2")}>
							{post.linkedProject.title}
						</p>
					</Link>
				) : null}
			</aside>

			{/* 编辑弹窗：复用发帖表单（编辑模式提交 PUT /api/posts/:id，成功 invalidate ["posts"] 后关闭） */}
			<PostCreateForm
				open={showEdit}
				onOpenChange={setShowEdit}
				postId={post.id}
				initialValue={{
					title: post.title ?? "",
					content: post.content,
					channel: post.channel,
				}}
			/>
		</div>
	);
}
