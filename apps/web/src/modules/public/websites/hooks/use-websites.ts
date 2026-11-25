"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/**
 * DEF-PUBLIC-006（B4）：网站收录域前端接线。
 *
 * 此前 routes/websites.ts 五条路由（GET 列表 / POST 提交 / POST click /
 * POST like / DELETE like）全站零前端调用方，整域不可达。本文件只做消费方：
 * 端点路径、参数契约、权限口径（click 公开；like/submit 服务端 401 闸门）
 * 零改动。
 */

export interface WebsiteSubmitter {
	id: string;
	name: string | null;
	username: string | null;
	image: string | null;
}

export interface WebsiteItem {
	id: string;
	name: string;
	url: string;
	description: string | null;
	category: string | null;
	tags: string[];
	favicon: string | null;
	screenshot: string | null;
	likeCount: number;
	clickCount: number;
	createdAt: string;
	submitter: WebsiteSubmitter | null;
	_count: { likes: number };
}

export interface WebsitePagination {
	page: number;
	limit: number;
	total: number;
	totalPages: number;
}

export interface WebsitesListData {
	websites: WebsiteItem[];
	pagination: WebsitePagination;
}

export const PAGE_SIZE = 12;

export function useWebsites(page: number, search: string) {
	return useQuery({
		queryKey: ["websites", page, search],
		queryFn: async (): Promise<WebsitesListData> => {
			const params = new URLSearchParams({
				page: String(page),
				limit: String(PAGE_SIZE),
			});
			if (search.trim()) {
				params.set("search", search.trim());
			}
			const response = await fetch(`/api/websites?${params}`);
			if (!response.ok) {
				throw new Error("Failed to fetch websites");
			}
			const result = (await response.json()) as {
				success: boolean;
				data: WebsitesListData;
			};
			return result.data;
		},
		staleTime: 60 * 1000,
	});
}

export interface SubmitWebsiteInput {
	name: string;
	url: string;
	description?: string;
	category?: string;
	tags: string[];
}

/** 提交收录（POST /api/websites，服务端 authMiddleware 401 闸）；新站需审核后公开展示 */
export function useSubmitWebsite(onSubmitted?: () => void) {
	return useMutation({
		mutationFn: async (input: SubmitWebsiteInput) => {
			const response = await fetch("/api/websites", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(input),
			});
			if (response.status === 401) {
				throw new Error("UNAUTHORIZED");
			}
			if (response.status === 409) {
				throw new Error("DUPLICATE_URL");
			}
			if (!response.ok) {
				throw new Error("SUBMIT_FAILED");
			}
			return (await response.json()) as { success: boolean };
		},
		onSuccess: () => {
			toast.success("已提交，审核通过后将在收录页展示");
			onSubmitted?.();
		},
		onError: (error: Error) => {
			if (error.message === "DUPLICATE_URL") {
				toast.error("该网站已被收录过");
			} else if (error.message === "UNAUTHORIZED") {
				toast.error("请先登录");
			} else {
				toast.error("提交失败，请重试");
			}
		},
	});
}

/**
 * 点赞（POST /api/websites/:id/like）。列表端点不回传「当前用户是否已赞」，
 * 已赞过的站再次 POST 会 409——此处按服务端裁定收敛为「视为已赞」，
 * 再点一次走 DELETE 取消，不重试不硬凑。
 */
export function useLikeWebsite() {
	return useMutation({
		mutationFn: async (websiteId: string) => {
			const response = await fetch(`/api/websites/${websiteId}/like`, {
				method: "POST",
			});
			if (response.status === 401) {
				throw new Error("UNAUTHORIZED");
			}
			if (response.status === 409) {
				return { alreadyLiked: true };
			}
			if (!response.ok) {
				throw new Error("LIKE_FAILED");
			}
			return { alreadyLiked: false };
		},
		onError: (error: Error) => {
			if (error.message === "UNAUTHORIZED") {
				toast.error("请先登录");
			} else {
				toast.error("点赞失败，请重试");
			}
		},
	});
}

/** 取消点赞（DELETE /api/websites/:id/like，服务端幂等：无点赞记录也返回 success） */
export function useUnlikeWebsite() {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: async (websiteId: string) => {
			const response = await fetch(`/api/websites/${websiteId}/like`, {
				method: "DELETE",
			});
			if (response.status === 401) {
				throw new Error("UNAUTHORIZED");
			}
			if (!response.ok) {
				throw new Error("UNLIKE_FAILED");
			}
			return { success: true };
		},
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: ["websites"] });
		},
		onError: (error: Error) => {
			if (error.message === "UNAUTHORIZED") {
				toast.error("请先登录");
			} else {
				toast.error("操作失败，请重试");
			}
		},
	});
}

/**
 * 记录点击（POST /api/websites/:websiteId/click，公开路由无需认证）。
 * 出站跳转前的旁路计数：不阻塞跳转、失败静默（计数业务不允许挡住用户离站）。
 */
export function recordWebsiteClick(websiteId: string) {
	void fetch(`/api/websites/${websiteId}/click`, { method: "POST" }).catch(
		() => {},
	);
}
