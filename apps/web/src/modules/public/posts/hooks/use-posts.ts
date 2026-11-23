"use client";

import type { PostChannel } from "@prisma/client";
import {
	useInfiniteQuery,
	useMutation,
	useQuery,
	useQueryClient,
} from "@tanstack/react-query";

interface PostFeedParams {
	channel?: PostChannel;
	sort?: "new" | "hot";
	limit?: number;
}

async function fetchJson(url: string, init?: RequestInit) {
	const res = await fetch(url, init);
	if (!res.ok) {
		const body = await res.json().catch(() => ({}));
		throw new Error(body.error || `Request failed: ${res.status}`);
	}
	return res.json();
}

export function usePostsFeed(params: PostFeedParams) {
	const { channel, sort = "new", limit = 20 } = params;

	return useInfiniteQuery({
		queryKey: ["posts", "feed", { channel, sort }],
		queryFn: async ({ pageParam }) => {
			const search = new URLSearchParams();
			if (channel) search.set("channel", channel);
			search.set("sort", sort);
			search.set("limit", String(limit));
			if (pageParam) search.set("cursor", pageParam);
			return fetchJson(`/api/posts/feed?${search.toString()}`);
		},
		initialPageParam: undefined as string | undefined,
		getNextPageParam: (lastPage: any) =>
			lastPage.hasMore ? lastPage.nextCursor : undefined,
		staleTime: 2 * 60 * 1000,
	});
}

export function usePostDetail(postId: string) {
	return useQuery({
		queryKey: ["posts", "detail", postId],
		queryFn: () => fetchJson(`/api/posts/${postId}`),
		enabled: !!postId,
	});
}

export function useCreatePost() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (data: {
			title?: string;
			content: string;
			images?: string[];
			channel: PostChannel;
			linkedProjectId?: string;
			linkedEventId?: string;
		}) =>
			fetchJson("/api/posts", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(data),
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["posts", "feed"] });
		},
	});
}

export function useTogglePostLike() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (postId: string) =>
			fetchJson(`/api/posts/${postId}/like`, { method: "POST" }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["posts"] });
		},
	});
}

export function useTogglePostBookmark() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (postId: string) =>
			fetchJson(`/api/posts/${postId}/bookmark`, { method: "POST" }),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["posts"] });
		},
	});
}

export function useUpdatePost() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({
			postId,
			data,
		}: {
			postId: string;
			data: {
				title?: string | null;
				content?: string;
				channel?: PostChannel;
			};
		}) =>
			fetchJson(`/api/posts/${postId}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(data),
			}),
		onSuccess: () => {
			// feed + detail 同族 key，一次失效让列表与详情页同步回源
			queryClient.invalidateQueries({ queryKey: ["posts"] });
		},
	});
}

export function useDeletePost() {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (postId: string) =>
			fetchJson(`/api/posts/${postId}`, { method: "DELETE" }),
		onSuccess: () => {
			// 原 ["posts","feed"] 范围不含 ["posts","detail"]，删帖后详情缓存残留
			queryClient.invalidateQueries({ queryKey: ["posts"] });
		},
	});
}

/**
 * 把 fetchJson 抛出的错误翻译成可读 toast 文案（服务端 error 原文多为英文状态短语）。
 * 未知文案回落到调用方给的中文 fallback，避免把 "Internal server error" 直出给用户。
 */
export function postMutationErrorMessage(
	error: unknown,
	fallback: string,
): string {
	const raw = error instanceof Error ? error.message : "";
	switch (raw) {
		case "Unauthorized":
			return "请先登录";
		case "Forbidden":
			return "没有权限执行该操作";
		case "Invalid data":
			return "内容不合规，请检查后重试";
		default:
			return raw || fallback;
	}
}
