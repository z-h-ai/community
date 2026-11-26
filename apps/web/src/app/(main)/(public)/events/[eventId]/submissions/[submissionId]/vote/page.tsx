import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import {
	buildForwardedAuthHeaders,
	resolveRequestOrigin,
} from "@/features/event-submissions/server/request-headers";
import type { EventSubmission } from "@/features/event-submissions/types";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { SubmissionQrVotePage } from "@/modules/public/events/submissions/SubmissionQrVotePage";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { demoSubmissionToGallerySubmission } from "@/modules/public/events/submissions/demo-view";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import { DemoNotFoundError } from "@/server/demo/errors";
import type {
	DemoEventDetail,
	DemoSubmissionDetail,
} from "@/server/demo/types";
import { auth } from "@community/lib-server/auth/auth";
import { getEventById } from "@community/lib-server/database";

interface PageProps {
	params: Promise<{ eventId: string; submissionId: string }>;
}

async function fetchSubmission(params: {
	submissionId: string;
	requestOrigin: string;
	requestHeaders: Record<string, string>;
}): Promise<EventSubmission | null> {
	const { submissionId, requestOrigin, requestHeaders } = params;
	const response = await fetch(
		`${requestOrigin}/api/submissions/${submissionId}`,
		{
			cache: "no-store",
			headers: requestHeaders,
		},
	);
	if (!response.ok) return null;
	const payload = await response.json();
	return payload?.data ?? null;
}

export default async function SubmissionVotePage({ params }: PageProps) {
	const { eventId, submissionId } = await params;
	const headerList = await headers();

	// DEMO_JSON 开启 → demo 投影（先于登录门：演示身份非真实会话）；
	// 关闭 → 真实路径（守卫语义不变，与 P084/P086 已签收结构一致）
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		return (
			<div className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-8 lg:py-8">
				<SubmissionReadFail eventId={eventId} />
			</div>
		);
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
			return (
				<div className="mx-auto w-full max-w-[1200px] px-4 py-6 lg:px-8 lg:py-8">
					<SubmissionReadFail eventId={eventId} />
				</div>
			);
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

		const isVotingOpen = demoEvent.isVotingOpen;
		// 投票规则（allowPublicVoting/scope/quota）由 demo 列表投影下发，
		// 客户端与 live 同口径解析，这里只需活动级 isVotingOpen。

		return (
			<div className="mx-auto w-full max-w-[720px] px-4 py-6 lg:px-8 lg:py-10">
				<SubmissionQrVotePage
					eventId={eventId}
					submissionId={submissionId}
					eventTitle={demoEvent.title ?? null}
					submission={demoSubmissionToGallerySubmission(
						demoSubmission,
					)}
					isVotingOpen={isVotingOpen}
					dataSource="demo"
					demoRegistration={demoEvent.registration}
				/>
			</div>
		);
	}

	const session = await auth.api.getSession({
		headers: headerList,
	});
	if (!session) {
		const redirectTo = `/events/${eventId}/submissions/${submissionId}/vote`;
		redirect(`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`);
	}

	const event = await getEventById(eventId);
	if (!event || !isEventSubmissionsEnabled(event as any)) {
		notFound();
	}

	const submission = await fetchSubmission({
		submissionId,
		requestOrigin: resolveRequestOrigin(headerList),
		requestHeaders: buildForwardedAuthHeaders(headerList),
	});
	// 父子一致性守卫须与解析后的 event.id（uuid）比对：大屏/分享拼的 URL 用
	// shortId（如 mkEv0001），而 API 返回的 submission.eventId 是 uuid——
	// 直接和 URL 参数比永不相等 → 扫码投票页必 404（S3EV-5 同坑）。
	if (!submission || submission.eventId !== event.id) {
		notFound();
	}

	// 与投票提交接口同口径（只看 votingOpen，不分活动类型）：旧实现非
	// HACKATHON 硬编码 false，导致 MEETUP 等活动扫码投票页恒显「未开放」。
	const isVotingOpen = Boolean((event as any)?.votingOpen);
	// 与投票接口 isEventVotingClosed 同口径:endTime 已过才算「已结束」
	const votingEnded = Boolean(
		event.endTime && new Date() > new Date(event.endTime),
	);

	return (
		<div className="mx-auto w-full max-w-[720px] px-4 py-6 lg:px-8 lg:py-10">
			<SubmissionQrVotePage
				eventId={eventId}
				submissionId={submissionId}
				eventTitle={event.title ?? null}
				submission={submission}
				isVotingOpen={isVotingOpen}
				votingEnded={votingEnded}
				dataSource="live"
			/>
		</div>
	);
}
