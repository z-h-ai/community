"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	createSubmission,
	createTeamInvite,
	deleteSubmission,
	disableTeamInvite,
	getEventSubmissions,
	getSubmission,
	getTeamInvite,
	getVoteStats,
	getVotingResults,
	joinTeam,
	reviewSubmission,
	searchParticipants,
	unvoteSubmission,
	updateSubmission,
	updateSubmissionVoteCount,
	voteSubmission,
} from "./api";
import type {
	EventSubmission,
	ReviewSubmissionPayload,
	SubmissionFormValues,
	SubmissionListResponse,
	SubmissionVoteResponse,
	TeamInviteState,
	TeamJoinResult,
	UserSearchResult,
	VoteStatsSummary,
	VotingResultsResponse,
} from "./types";

export const submissionKeys = {
	all: ["event-submissions"] as const,
	list: (eventId: string, sort?: string, order?: string) =>
		[...submissionKeys.all, "list", eventId, sort, order] as const,
	detail: (submissionId: string) =>
		[...submissionKeys.all, "detail", submissionId] as const,
	stats: (eventId: string) =>
		[...submissionKeys.all, "stats", eventId] as const,
	votingResults: (eventId: string) =>
		[...submissionKeys.all, "voting-results", eventId] as const,
	// TEAM-QR-01：带令牌的键只存在于内存缓存（本项目不做查询缓存持久化）
	teamInvite: (eventId: string, submissionId: string) =>
		[...submissionKeys.all, "team-invite", eventId, submissionId] as const,
	participants: (params: {
		eventId: string;
		query: string;
		scope?: string;
		excludeKey?: string;
	}) =>
		[
			...submissionKeys.all,
			"participants",
			params.eventId,
			params.scope,
			params.query,
			params.excludeKey,
		] as const,
};

export function useEventSubmissions(
	eventId?: string,
	options?: {
		sort?: string;
		order?: "asc" | "desc";
		includeVotes?: boolean;
		includePrivateFields?: boolean;
		enabled?: boolean;
		refetchInterval?: number | false;
	},
) {
	return useQuery<SubmissionListResponse>({
		queryKey: submissionKeys.list(
			eventId || "",
			options?.sort,
			options?.order,
		),
		queryFn: () =>
			getEventSubmissions(eventId as string, {
				sort: options?.sort,
				order: options?.order,
				includeVotes: options?.includeVotes,
				includePrivateFields: options?.includePrivateFields,
			}),
		enabled: Boolean(eventId && (options?.enabled ?? true)),
		refetchInterval: options?.refetchInterval,
	});
}

export function useEventSubmission(
	submissionId?: string,
	options?: { enabled?: boolean },
) {
	return useQuery<EventSubmission>({
		queryKey: submissionKeys.detail(submissionId || ""),
		queryFn: () => getSubmission(submissionId as string),
		enabled: Boolean(submissionId && (options?.enabled ?? true)),
	});
}

export function useCreateSubmission(eventId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (values: SubmissionFormValues) =>
			createSubmission(eventId, values),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

export function useUpdateSubmission(submissionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (values: Partial<SubmissionFormValues>) =>
			updateSubmission(submissionId, values),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

export function useDeleteSubmission(submissionId: string, eventId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => deleteSubmission(submissionId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

export function useAdjustSubmissionVotes(submissionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (voteCount: number) =>
			updateSubmissionVoteCount(submissionId, voteCount),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

/**
 * 作品审核（DEF-EVENTS-001，B1）：管理台通过/拒绝动作 → PUT review 端点。
 * 成功后失效 submissionKeys.all——管理台列表与画廊（同 query family）状态回读即刷新。
 */
export function useReviewSubmission(submissionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: ReviewSubmissionPayload) =>
			reviewSubmission(submissionId, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

export function useVoteSubmission(eventId: string) {
	const queryClient = useQueryClient();
	return useMutation<SubmissionVoteResponse, Error, string>({
		mutationFn: (submissionId) => voteSubmission(submissionId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

export function useUnvoteSubmission(eventId: string) {
	const queryClient = useQueryClient();
	return useMutation<SubmissionVoteResponse, Error, string>({
		mutationFn: (submissionId) => unvoteSubmission(submissionId),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}

export function useVoteStats(
	eventId?: string,
	options?: { enabled?: boolean },
) {
	return useQuery<VoteStatsSummary>({
		queryKey: submissionKeys.stats(eventId || ""),
		queryFn: () => getVoteStats(eventId as string),
		enabled: Boolean(eventId && (options?.enabled ?? true)),
	});
}

/**
 * 投票结果端点（DEF-EVENTS-010，B3）：结果模式（showResults）下读取服务端
 * 统一排序的最终榜单。非 HACKATHON 活动端点 400 → 调用方按 error 回退
 * 既有客户端排序，既有合法请求 100% 兼容。
 */
export function useVotingResults(
	eventId?: string,
	options?: { enabled?: boolean },
) {
	return useQuery<VotingResultsResponse>({
		queryKey: submissionKeys.votingResults(eventId || ""),
		queryFn: () => getVotingResults(eventId as string),
		enabled: Boolean(eventId && (options?.enabled ?? true)),
		// 结果为评审/投票终态快照，会话内不高频轮询
		staleTime: 1000 * 30,
		retry: false,
	});
}

export function useParticipantSearch(params: {
	eventId?: string;
	query: string;
	scope?: "event" | "global";
	excludeIds?: string[];
	enabled?: boolean;
}) {
	const { eventId, query, scope, excludeIds, enabled } = params;
	return useQuery<UserSearchResult[]>({
		queryKey: submissionKeys.participants({
			eventId: eventId || "",
			scope,
			query,
			excludeKey: excludeIds?.join(",") || "",
		}),
		queryFn: () =>
			searchParticipants({
				eventId: eventId as string,
				query,
				scope,
				excludeIds,
			}),
		enabled: Boolean(eventId && query.length >= 2 && (enabled ?? true)),
		staleTime: 1000 * 60,
	});
}

// ===== TEAM-QR-01：队伍二维码邀请 + 扫码入队 =====

/** 队长侧当前邀请状态；邀请弹窗打开时才取（enabled），不随表单加载 */
export function useTeamInvite(
	eventId: string,
	submissionId: string,
	options?: { enabled?: boolean },
) {
	return useQuery<TeamInviteState>({
		queryKey: submissionKeys.teamInvite(eventId, submissionId),
		queryFn: () => getTeamInvite(eventId, submissionId),
		enabled: Boolean(eventId && submissionId && (options?.enabled ?? true)),
		// 令牌可能已在另一端被轮换 / 关闭：每次打开弹窗都重新取，且不在内存里久留
		staleTime: 0,
		gcTime: 0,
		retry: false,
	});
}

/** 创建或轮换邀请：成功后直接写回邀请缓存，弹窗立即显示新二维码 */
export function useCreateTeamInvite(eventId: string, submissionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => createTeamInvite(eventId, submissionId),
		onSuccess: (invite: TeamInviteState) => {
			queryClient.setQueryData(
				submissionKeys.teamInvite(eventId, submissionId),
				invite,
			);
		},
	});
}

/** 关闭邀请：成功后写回 joinPath = null 的状态 */
export function useDisableTeamInvite(eventId: string, submissionId: string) {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: () => disableTeamInvite(eventId, submissionId),
		onSuccess: (invite: TeamInviteState) => {
			queryClient.setQueryData(
				submissionKeys.teamInvite(eventId, submissionId),
				invite,
			);
		},
	});
}

/** 扫码入队：成功后失效作品列表 / 详情（「我的作品」与团队成员需回读到新队员） */
export function useJoinTeam(
	eventId: string,
	submissionId: string,
	token: string,
) {
	const queryClient = useQueryClient();
	return useMutation<TeamJoinResult, Error, void>({
		mutationFn: () => joinTeam(eventId, submissionId, token),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: submissionKeys.all });
		},
	});
}
