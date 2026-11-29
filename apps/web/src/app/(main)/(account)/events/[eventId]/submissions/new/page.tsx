import { ensureActiveEventRegistration } from "@/features/event-submissions/server/ensure-active-registration";
import { normalizeSubmissionFormConfig } from "@/features/event-submissions/utils";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import {
	getSubmissionDeadline,
	isSubmissionDeadlinePassed,
} from "@/features/event-submissions/utils/submission-deadline";
import { resolveTeamMaxSize } from "@/features/event-submissions/utils/team-join-policy";
import { EventSubmissionForm } from "@/modules/account/events/components/submissions/EventSubmissionForm";
import { SubmissionPageShell } from "@/modules/account/events/components/submissions/SubmissionPageShell";
import { getEventById } from "@community/lib-server/database";
import Link from "next/link";
import { notFound } from "next/navigation";

interface PageProps {
	params: Promise<{ eventId: string }>;
}

export default async function NewSubmissionPage({ params }: PageProps) {
	const { eventId } = await params;
	const event = await getEventById(eventId);

	if (!event) {
		notFound();
	}
	if (!isEventSubmissionsEnabled(event as any)) {
		notFound();
	}

	// getEventRegistration 按复合唯一键直查，不支持 shortId；传入已解析的
	// event.id，否则 shortId URL 下报名记录查不到，会被误 redirect 到报名页（S3EV-5）
	await ensureActiveEventRegistration(event.id, {
		returnTo: `/events/${eventId}/submissions/new`,
	});

	// DEF-EVENTS-021（B4）：投稿截止前置感知——截止已过不再渲染表单
	//（服务端 POST 本会 400 "Project submission deadline has passed"，
	// 原行为是用户填完整表提交才失败）。明确告知截止时间与去向。
	if (isSubmissionDeadlinePassed(event as any)) {
		const deadline = getSubmissionDeadline(event as any);
		return (
			<SubmissionPageShell
				eyebrow="提交作品"
				title={event.title}
				backHref={`/events/${eventId}`}
				backLabel="返回活动主页"
			>
				<div className="rounded-[16px] border border-dashed border-hh-line bg-hh-fill px-6 py-10 text-center">
					<p className="text-sm font-medium text-hh-ink">
						投稿截止时间已过，无法提交新作品
					</p>
					<p className="mt-2 text-xs text-hh-muted">
						截止时间：
						{deadline?.toLocaleString("zh-CN", {
							timeZone: event.timezone || undefined,
						}) ?? "已过期"}
					</p>
					<Link
						href={`/events/${eventId}/submissions`}
						className="mt-4 inline-block text-sm text-hh-orange-d underline underline-offset-4"
					>
						查看本场作品
					</Link>
				</div>
			</SubmissionPageShell>
		);
	}

	// Parse submissionFormConfig from event
	const submissionFormConfig = normalizeSubmissionFormConfig(
		event.submissionFormConfig ?? null,
	);

	return (
		<SubmissionPageShell
			eyebrow="提交作品"
			title={event.title}
			backHref={`/events/${eventId}`}
			backLabel="返回活动主页"
		>
			<EventSubmissionForm
				eventId={eventId}
				eventTitle={event.title}
				submissionFormConfig={submissionFormConfig}
				maxTeamSize={resolveTeamMaxSize(event.hackathonConfig)}
			/>
		</SubmissionPageShell>
	);
}
