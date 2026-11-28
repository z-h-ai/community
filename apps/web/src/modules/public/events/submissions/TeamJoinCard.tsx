"use client";

import { useState } from "react";

import { useJoinTeam } from "@/features/event-submissions/hooks";
import type {
	TeamJoinPreview,
	TeamJoinResult,
} from "@/features/event-submissions/types";
import {
	type TeamJoinAttempt,
	buildTeamJoinPath,
	classifyJoinFailure,
} from "@/features/event-submissions/utils/team-join-policy";

import { TeamJoinPanel } from "./TeamJoinPanel";

// TEAM-QR-01：扫码入队页的客户端容器——持有入队进度状态机并发起请求。
// 预览由服务端页面预取后传入（匿名已在服务端导流登录），这里不再取会话。

interface TeamJoinCardProps {
	/** URL 上的活动标识（通常为 shortId） */
	eventId: string;
	submissionId: string;
	token: string;
	preview: TeamJoinPreview;
}

interface JoinState {
	attempt: TeamJoinAttempt;
	/** 入队成功后用接口返回的最新队员数刷新展示 */
	memberCount: number;
}

export function TeamJoinCard({
	eventId,
	submissionId,
	token,
	preview,
}: TeamJoinCardProps) {
	const [state, setState] = useState<JoinState>({
		attempt: { kind: "idle" },
		memberCount: preview.memberCount,
	});
	const joinMutation = useJoinTeam(eventId, submissionId, token);

	const handleJoin = async () => {
		setState((prev) => ({ ...prev, attempt: { kind: "joining" } }));
		try {
			const result: TeamJoinResult = await joinMutation.mutateAsync();
			setState((prev) => ({
				attempt: { kind: result.joined ? "joined" : "idle" },
				memberCount: result.memberCount ?? prev.memberCount,
			}));
		} catch (error) {
			// 401 → 重新登录；404 → 邀请失效；400/403/409 → 禁用并说明原因；其余可重试
			setState((prev) => ({
				...prev,
				attempt: classifyJoinFailure(error),
			}));
		}
	};

	return (
		<TeamJoinPanel
			eventId={eventId}
			preview={{ ...preview, memberCount: state.memberCount }}
			submissionPath={`/events/${eventId}/submissions/${submissionId}`}
			loginHref={`/auth/login?redirectTo=${encodeURIComponent(
				buildTeamJoinPath({ eventKey: eventId, submissionId, token }),
			)}`}
			attempt={state.attempt}
			onJoin={handleJoin}
		/>
	);
}
