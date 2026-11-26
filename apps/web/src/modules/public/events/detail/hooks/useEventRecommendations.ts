"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { eventKeys } from "./useEventQueries";

// DEF-EVENTS-025（B4）：活动 AI 推荐簇接线。GET / refresh / feedback 三个
// 既有端点此前零消费（无任何前端调用方），这里收敛成单一数据面：
// - GET  /api/events/:eventId/recommendations          读取（匿名自动回落 UNIFIED）
// - POST /api/events/:eventId/recommendations/refresh  换一批（服务端即时重生成）
// - POST /api/recommendations/:recommendationId/feedback  👍/👎 反馈（需登录）
// 服务端 feedback 目前只记录 recommendationId（落库待 schema），这里用
// 「event-<eventId>-user-<userId>」自描述组合 id，后续落库可直接解析。

export interface RecommendedPerson {
	userId: string;
	name: string;
	username?: string;
	image?: string;
	userRoleString?: string;
	skills: string[];
	region?: string;
	matchReason: string;
	matchScore: number;
	profileUrl: string;
}

export interface EventRecommendations {
	people: RecommendedPerson[];
	projects?: unknown[];
	content?: unknown[];
	generatedAt?: string;
	metadata?: {
		participantCount?: number;
		generationReason?: string;
	};
}

interface RecommendationsResponse {
	success?: boolean;
	type?: "PERSONAL" | "UNIFIED";
	recommendations?: EventRecommendations | null;
}

export const recommendationFeedbackId = (eventId: string, userId: string) =>
	`event-${eventId}-user-${userId}`;

async function fetchRecommendations(
	eventId: string,
): Promise<EventRecommendations | null> {
	const response = await fetch(`/api/events/${eventId}/recommendations`, {
		credentials: "include",
	});
	if (!response.ok) {
		throw new Error("Failed to fetch recommendations");
	}
	const data = (await response.json()) as RecommendationsResponse;
	return data.recommendations ?? null;
}

export function useEventRecommendations(eventId: string) {
	const queryClient = useQueryClient();

	const query = useQuery({
		queryKey: eventKeys.recommendations(eventId),
		queryFn: () => fetchRecommendations(eventId),
		enabled: Boolean(eventId),
		// 推荐是即时生成的 AI 结果（成本高、非实时），5 分钟内不重复打端点
		staleTime: 5 * 60 * 1000,
		gcTime: 10 * 60 * 1000,
	});

	const refreshMutation = useMutation({
		mutationFn: async () => {
			const response = await fetch(
				`/api/events/${eventId}/recommendations/refresh`,
				{
					method: "POST",
					credentials: "include",
				},
			);
			if (!response.ok) {
				throw new Error("Failed to refresh recommendations");
			}
			const data = (await response.json()) as RecommendationsResponse;
			return data.recommendations ?? null;
		},
		onSuccess: (recommendations) => {
			queryClient.setQueryData(
				eventKeys.recommendations(eventId),
				recommendations,
			);
			toast.success("已为你更新推荐");
		},
		onError: () => {
			toast.error("推荐刷新失败，请稍后再试");
		},
	});

	const feedbackMutation = useMutation({
		mutationFn: async (input: { userId: string; helpful: boolean }) => {
			const response = await fetch(
				`/api/recommendations/${recommendationFeedbackId(eventId, input.userId)}/feedback`,
				{
					method: "POST",
					credentials: "include",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ helpful: input.helpful }),
				},
			);
			if (response.status === 401) {
				throw new Error("UNAUTHORIZED");
			}
			if (!response.ok) {
				throw new Error("Failed to submit feedback");
			}
			return input;
		},
		onSuccess: (input) => {
			toast.success(
				input.helpful
					? "感谢反馈，会多推荐同类伙伴"
					: "已记录，会减少同类推荐",
			);
		},
		onError: (error: Error) => {
			toast.error(
				error.message === "UNAUTHORIZED"
					? "请先登录再反馈"
					: "反馈提交失败，请重试",
			);
		},
	});

	return {
		recommendations: query.data ?? null,
		isLoading: query.isLoading,
		isError: query.isError,
		refresh: refreshMutation.mutate,
		isRefreshing: refreshMutation.isPending,
		submitFeedback: feedbackMutation.mutate,
	};
}
