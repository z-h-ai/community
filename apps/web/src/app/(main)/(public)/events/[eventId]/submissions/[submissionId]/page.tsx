import { headers } from "next/headers";
import { notFound } from "next/navigation";

import {
	buildForwardedAuthHeaders,
	resolveRequestOrigin,
} from "@/features/event-submissions/server/request-headers";
import type { EventSubmission } from "@/features/event-submissions/types";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import {
	DEFAULT_HACKATHON_VOTING,
	type HackathonVoting,
	withHackathonConfigDefaults,
} from "@/features/hackathon/config";
import { SubmissionDetail } from "@/modules/public/events/submissions/SubmissionDetail";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { demoSubmissionToGallerySubmission } from "@/modules/public/events/submissions/demo-view";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import { DemoNotFoundError } from "@/server/demo/errors";
import type {
	DemoEventDetail,
	DemoSubmissionDetail,
	DemoSubmissionList,
} from "@/server/demo/types";
import { getEventById } from "@community/lib-server/database";

interface PageProps {
	params: Promise<{ eventId: string; submissionId: string }>;
}

/**
 * live 读取：返回 HTTP 状态以支撑 F-05 分流 —— 404 走 notFound()（守卫语义不变），
 * 其余失败走统一状态组件（可重试），不再折叠成裸 404。
 */
async function fetchSubmission(params: {
	submissionId: string;
	requestOrigin: string;
	requestHeaders: Record<string, string>;
}): Promise<{ submission: EventSubmission | null; status: number | null }> {
	const { submissionId, requestOrigin, requestHeaders } = params;
	try {
		const response = await fetch(
			`${requestOrigin}/api/submissions/${submissionId}`,
			{
				cache: "no-store",
				headers: requestHeaders,
			},
		);
		if (!response.ok) {
			return { submission: null, status: response.status };
		}
		const payload = await response.json();
		return {
			submission: (payload?.data ?? null) as EventSubmission | null,
			status: response.status,
		};
	} catch {
		// 网络层故障（连接失败/超时）：非 404，交给故障终态
		return { submission: null, status: null };
	}
}

/** demo 投影 publicVoting → 详情页投票配置（缺省字段回落花火默认值）。 */
function demoPublicVotingToHackathonVoting(
	raw: DemoSubmissionList["publicVoting"],
): HackathonVoting {
	return {
		...DEFAULT_HACKATHON_VOTING,
		allowPublicVoting: raw.allowPublicVoting,
		publicVotingScope: raw.scope,
		publicVotingMode: raw.mode,
		publicVoteQuota: raw.quota ?? DEFAULT_HACKATHON_VOTING.publicVoteQuota,
	};
}

export default async function SubmissionDetailPage({ params }: PageProps) {
	const { eventId, submissionId } = await params;

	// DEMO_JSON 开启 → demo 投影；关闭 → 真实路径（守卫语义不变）
	// 场景读取故障（read-fail）→ 统一状态组件（可重试），不折叠成 404
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		return <SubmissionReadFail eventId={eventId} />;
	}
	if (demoReader) {
		let demoSubmission: DemoSubmissionDetail | null = null;
		try {
			demoSubmission = demoReader.getSubmission(submissionId);
		} catch (error) {
			if (error instanceof DemoNotFoundError) {
				// 404 守卫：作品不存在 / 不对当前身份可见
				notFound();
			}
			// 读取故障（场景文件损坏 / 注入故障）→ 统一状态组件（可重试）
			return <SubmissionReadFail eventId={eventId} />;
		}
		if (!demoSubmission) {
			notFound();
		}
		// 父子 ID 一致性守卫（语义不变）：作品不属于该活动 → 404
		if (demoSubmission.eventId !== eventId) {
			notFound();
		}

		let demoEvent: DemoEventDetail | null = null;
		try {
			demoEvent = demoReader.getEvent(eventId);
		} catch {
			demoEvent = null;
		}
		if (!demoEvent || !demoEvent.submissionsEnabled) {
			// 与真实路径 isEventSubmissionsEnabled 守卫同语义
			notFound();
		}

		let demoVoting: DemoSubmissionList["publicVoting"] | null = null;
		try {
			demoVoting = demoReader.listSubmissions(eventId).publicVoting;
		} catch {
			demoVoting = null;
		}

		const isVotingOpen = demoEvent.isVotingOpen;
		const votingConfig = demoVoting
			? demoPublicVotingToHackathonVoting(demoVoting)
			: null;
		// 与 live 同口径：关投票才亮结果；票数显隐最终以「字段是否存在」为准
		const showResults = demoEvent.showVotesOnGallery && !isVotingOpen;
		const requestOrigin = resolveRequestOrigin(await headers());
		const submissionUrl = `${requestOrigin}/events/${eventId}/submissions/${submissionId}`;

		return (
			<div className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-8 lg:py-8">
				<SubmissionDetail
					submission={demoSubmissionToGallerySubmission(
						demoSubmission,
					)}
					isVotingOpen={isVotingOpen}
					votingConfig={votingConfig}
					showResults={showResults}
					submissionUrl={submissionUrl}
					eventTitle={demoEvent.title ?? null}
					dataSource="demo"
					demoRegistration={demoEvent.registration}
				/>
			</div>
		);
	}

	const headerList = await headers();
	const requestOrigin = resolveRequestOrigin(headerList);
	const { submission, status } = await fetchSubmission({
		submissionId,
		requestOrigin,
		requestHeaders: buildForwardedAuthHeaders(headerList),
	});

	// 404（不存在/越权）→ notFound()；其余读取故障 → 统一状态组件（可重试）
	if (status === 404) {
		notFound();
	}
	if (!submission) {
		return <SubmissionReadFail eventId={eventId} />;
	}

	// Only reveal exact vote counts during the final results stage
	const event = await getEventById(eventId);
	if (!event || !isEventSubmissionsEnabled(event as any)) {
		notFound();
	}

	// 父子 ID 一致性守卫（语义不变）：作品不属于该活动 → 404。
	// 路由 eventId 可能是 shortId（首页作品墙 /events/coday26/...），
	// submission.eventId 恒为 canonical id → 必须与解析后的 event.id 比对，
	// 不能直接比对 URL 原文（G17：shortId 入口 404）。
	if (submission.eventId !== event.id) {
		notFound();
	}
	const isVotingOpen =
		event.type === "HACKATHON"
			? Boolean((event as any)?.votingOpen)
			: false;
	const votingConfig =
		event.type === "HACKATHON"
			? withHackathonConfigDefaults(
					(event as any)?.hackathonConfig as any,
				).voting
			: null;

	// Respect admin toggle: when disabled, hide vote counts on gallery (even after voting ends)
	const showVotesOnGallery =
		event.type === "HACKATHON"
			? Boolean((event as any)?.showVotesOnGallery ?? true)
			: false;
	const showResults = showVotesOnGallery && !isVotingOpen;
	const submissionUrl = `${requestOrigin}/events/${eventId}/submissions/${submissionId}`;

	return (
		<div className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-8 lg:py-8">
			<SubmissionDetail
				submission={submission}
				isVotingOpen={isVotingOpen}
				votingConfig={votingConfig}
				showResults={showResults}
				submissionUrl={submissionUrl}
				eventTitle={event.title ?? null}
				dataSource="live"
			/>
		</div>
	);
}
