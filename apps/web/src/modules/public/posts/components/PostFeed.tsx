"use client";

import { cn } from "@community/lib-shared/utils";
import type { PostChannel } from "@prisma/client";
import { AlertCircle, Loader2, MessageCircle, PenSquare } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { usePostsFeed } from "../hooks/use-posts";
import { PostCard } from "./PostCard";
import { PostChannelFilter } from "./PostChannelFilter";
import { PostCreateForm } from "./PostCreateForm";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD_DASHED,
	HH_H3,
	HH_MUTED_TEXT,
	HH_PAGE_TITLE,
	HH_PILL,
	HH_PILL_SELECTED,
} from "./huahuo-posts";

interface PostFeedProps {
	/** T-PUB-TABBAR-CREATE：?create=true 落地 /posts 时自动打开发帖弹窗（TabBar「发动态」直达） */
	defaultCreateOpen?: boolean;
}

export function PostFeed(props: PostFeedProps) {
	// PUBLIC-101：useSearchParams 需 Suspense 边界包裹（静态预渲染场景），本页虽为动态仍自包一层
	return (
		<Suspense fallback={null}>
			<PostFeedInner {...props} />
		</Suspense>
	);
}

function PostFeedInner({ defaultCreateOpen = false }: PostFeedProps) {
	const [channel, setChannel] = useState<PostChannel | undefined>();
	const [sort, setSort] = useState<"new" | "hot">("new");
	const [showCreate, setShowCreate] = useState(defaultCreateOpen);
	const searchParams = useSearchParams();
	const createParam = searchParams.get("create");
	// 每次 create=true 出现只消费一次；参数消失后重置，保证关闭弹窗再点「发动态」仍可补开
	const createHandledRef = useRef(false);

	// 同页软导航（/posts → /posts?create=true）不重挂载，useState 初值不生效；
	// 只在参数 false→true 变化沿补开弹窗，关闭后 prop 维持 true 不会被强开
	useEffect(() => {
		if (defaultCreateOpen) {
			setShowCreate(true);
		}
	}, [defaultCreateOpen]);

	// PUBLIC-101：create=true 打开弹窗后用 replaceState 清掉 URL 参数，避免刷新重复弹；
	// replaceState 不触发 RSC 重渲染（prop 不变），补开依赖下方参数重现分支
	useEffect(() => {
		if (createParam === "true") {
			if (!createHandledRef.current) {
				createHandledRef.current = true;
				setShowCreate(true);
			}
			const url = new URL(window.location.href);
			if (url.searchParams.get("create") === "true") {
				url.searchParams.delete("create");
				// state 传 null（Next 文档推荐），否则 replaceState 不会被同步，
				// useSearchParams 残留 create="true" 会阻断下次参数重现的补开
				window.history.replaceState(null, "", url);
			}
		} else {
			createHandledRef.current = false;
		}
	}, [createParam]);

	const {
		data,
		fetchNextPage,
		hasNextPage,
		isFetchingNextPage,
		isLoading,
		isError,
		error,
		refetch,
	} = usePostsFeed({ channel, sort });

	const posts = data?.pages.flatMap((p) => p.items) ?? [];

	// Infinite scroll observer
	const observerRef = useRef<IntersectionObserver | null>(null);
	const loadMoreRef = useCallback(
		(node: HTMLDivElement | null) => {
			if (observerRef.current) observerRef.current.disconnect();
			if (!node) return;
			observerRef.current = new IntersectionObserver((entries) => {
				if (
					entries[0]?.isIntersecting &&
					hasNextPage &&
					!isFetchingNextPage
				) {
					fetchNextPage();
				}
			});
			observerRef.current.observe(node);
		},
		[hasNextPage, isFetchingNextPage, fetchNextPage],
	);

	const sortOptions = [
		{ value: "new" as const, label: "最新" },
		{ value: "hot" as const, label: "热门" },
	];

	return (
		<div className="space-y-4">
			{/* Header - desktop only */}
			<div className="hidden lg:flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
				<div className="flex items-center gap-3">
					{/* 值表 §2.2 `.h1`（HH_PAGE_TITLE，原 2xl/3xl foreground 退出） */}
					<h1 className={HH_PAGE_TITLE}>动态</h1>
					{/* 发帖 = §10.1 `.btn-primary`（HH_BTN_PRIMARY+SM，原 pill 变体品牌渐变退出，渐变链变量本体未动） */}
					<button
						type="button"
						onClick={() => setShowCreate(true)}
						className={cn(
							HH_BTN_PRIMARY,
							HH_BTN_SM,
							"hidden md:inline-flex",
						)}
					>
						<PenSquare className="h-3.5 w-3.5" />
						发帖
					</button>
				</div>
			</div>

			{/* Filters（排序 = §10.4 `.pill`：选中 ink 底白字 C-05；原 default/outline Button 渐变/玻璃双态退出） */}
			<div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
				<PostChannelFilter value={channel} onChange={setChannel} />
				<div className="mx-1 h-4 w-px bg-hh-line" />
				{sortOptions.map((option) => (
					<button
						key={option.value}
						type="button"
						onClick={() => setSort(option.value)}
						className={cn(
							HH_PILL,
							sort === option.value && HH_PILL_SELECTED,
						)}
					>
						{option.label}
					</button>
				))}
				<button
					type="button"
					onClick={() => setShowCreate(true)}
					className={cn(HH_BTN_PRIMARY, HH_BTN_SM, "lg:hidden")}
				>
					<PenSquare className="h-4 w-4" />
					发帖
				</button>
			</div>

			{/* Posts list */}
			{isLoading ? (
				<div className="flex justify-center py-12">
					<Loader2 className="h-6 w-6 animate-spin text-hh-muted" />
				</div>
			) : isError ? (
				// 错误态与空态区分（W1）：接口失败 ≠ 没有帖子，明确提示 + 重试
				<div className={HH_CARD_DASHED}>
					<div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-hh-fill text-hh-muted">
						<AlertCircle className="h-5 w-5" />
					</div>
					<h3 className={cn(HH_H3, "mb-2")}>帖子加载失败</h3>
					<p className={cn(HH_MUTED_TEXT, "mx-auto max-w-md")}>
						{error?.message || "网络异常，请稍后重试"}
					</p>
					<button
						type="button"
						onClick={() => refetch()}
						className={cn(HH_BTN_GHOST, HH_BTN_SM, "mt-4")}
					>
						重试
					</button>
				</div>
			) : posts.length === 0 ? (
				// 空列表态 = §10.2 `.card.dashed` 空态标准容器（原共享 EmptyState 玻璃容器消费退出，白名单外组件本体未动）
				<div className={HH_CARD_DASHED}>
					<div className="mx-auto mb-3 flex h-10 w-10 items-center justify-center rounded-full bg-hh-fill text-hh-muted">
						<MessageCircle className="h-5 w-5" />
					</div>
					<h3 className={cn(HH_H3, "mb-2")}>还没有帖子</h3>
					<p className={cn(HH_MUTED_TEXT, "mx-auto max-w-md")}>
						来发第一条吧
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					{posts.map((post: any) => (
						<PostCard key={post.id} post={post} />
					))}
				</div>
			)}

			{/* Load more trigger */}
			{hasNextPage && (
				<div ref={loadMoreRef} className="flex justify-center py-4">
					{isFetchingNextPage && (
						<Loader2 className="h-5 w-5 animate-spin text-hh-muted" />
					)}
				</div>
			)}

			{/* Create form dialog */}
			<PostCreateForm open={showCreate} onOpenChange={setShowCreate} />
		</div>
	);
}
