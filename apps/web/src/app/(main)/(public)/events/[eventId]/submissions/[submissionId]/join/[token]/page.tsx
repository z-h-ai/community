import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { auth } from "@community/lib-server/auth/auth";

import {
	buildForwardedAuthHeaders,
	resolveRequestOrigin,
} from "@/features/event-submissions/server/request-headers";
import type { TeamJoinPreview } from "@/features/event-submissions/types";
import { buildTeamJoinPath } from "@/features/event-submissions/utils/team-join-policy";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { TeamJoinCard } from "@/modules/public/events/submissions/TeamJoinCard";
import { TeamJoinInvalid } from "@/modules/public/events/submissions/TeamJoinPanel";
import { isDemoModeEnabled } from "@/server/demo";

// TEAM-QR-01：扫码入队页（公开路由，不在 proxy 保护表内）。
//
// 流程：扫码 → 本页。匿名由服务端导流 /auth/login 并带回跳本页（令牌在路径里，
// 不受登录跳转影响），SMS 登录后回到本页 → 预览 → 「加入队伍」。与投票页
// （…/vote/page.tsx）同一机制：登录方式选择页承载协议勾选，不直连手机号登录页。

interface PageProps {
	params: Promise<{ eventId: string; submissionId: string; token: string }>;
}

/**
 * 令牌在 URL 路径里：不进索引、不发 Referer（页脚有站外链接，避免令牌随
 * Referer 外泄）。页面本身读取请求头（headers()），恒为动态渲染、不进缓存。
 */
export const metadata: Metadata = {
	title: "加入队伍",
	robots: { index: false, follow: false },
	referrer: "no-referrer",
};

interface PreviewFetchResult {
	status: number | null;
	data: TeamJoinPreview | null;
}

/** 直连预览接口（转发 cookie / authorization 以带上会话）；404 与其它故障分流 */
async function fetchTeamJoinPreview(params: {
	eventId: string;
	submissionId: string;
	token: string;
	requestOrigin: string;
	requestHeaders: Record<string, string>;
}): Promise<PreviewFetchResult> {
	const { eventId, submissionId, token, requestOrigin, requestHeaders } =
		params;
	const searchParams = new URLSearchParams({ token });
	try {
		const response = await fetch(
			`${requestOrigin}/api/events/${encodeURIComponent(eventId)}/submissions/${encodeURIComponent(submissionId)}/join?${searchParams.toString()}`,
			{
				cache: "no-store",
				headers: requestHeaders,
			},
		);
		if (!response.ok) {
			return { status: response.status, data: null };
		}
		const payload = await response.json();
		return {
			status: response.status,
			data: (payload?.data ?? null) as TeamJoinPreview | null,
		};
	} catch {
		// 网络层故障：非 404，交给读取故障终态（可重试）
		return { status: null, data: null };
	}
}

export default async function TeamJoinPage({ params }: PageProps) {
	const { eventId, submissionId, token } = await params;

	// DEMO_JSON 演示投影没有队伍邀请数据：不落真实库，直接 404
	if (isDemoModeEnabled()) {
		notFound();
	}

	const headerList = await headers();
	const session = await auth.api.getSession({
		headers: headerList,
	});

	if (!session) {
		redirect(
			`/auth/login?redirectTo=${encodeURIComponent(
				buildTeamJoinPath({ eventKey: eventId, submissionId, token }),
			)}`,
		);
	}

	const { status, data } = await fetchTeamJoinPreview({
		eventId,
		submissionId,
		token,
		requestOrigin: resolveRequestOrigin(headerList),
		requestHeaders: buildForwardedAuthHeaders(headerList),
	});

	// 令牌无效 / 已轮换 / 已关闭（接口统一 404）：邀请失效终态，给出去向
	if (status === 404) {
		return <TeamJoinInvalid eventId={eventId} />;
	}
	if (!data) {
		return (
			<SubmissionReadFail
				eventId={eventId}
				kicker="错误"
				title="邀请信息暂时读不到"
				description="数据服务没有响应。可以稍后重试，或先回活动页看看。"
				backHref={`/events/${eventId}`}
				backLabel="返回活动页"
				testId="team-join-read-fail"
			/>
		);
	}

	return (
		<div className="mx-auto w-full max-w-[720px] px-4 py-6 lg:px-8 lg:py-10">
			<TeamJoinCard
				eventId={eventId}
				submissionId={submissionId}
				token={token}
				preview={data}
			/>
		</div>
	);
}
