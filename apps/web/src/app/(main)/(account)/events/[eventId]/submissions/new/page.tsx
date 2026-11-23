import { ensureActiveEventRegistration } from "@/features/event-submissions/server/ensure-active-registration";
import { normalizeSubmissionFormConfig } from "@/features/event-submissions/utils";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { EventSubmissionForm } from "@/modules/account/events/components/submissions/EventSubmissionForm";
import { SubmissionPageShell } from "@/modules/account/events/components/submissions/SubmissionPageShell";
import { getEventById } from "@community/lib-server/database";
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
			/>
		</SubmissionPageShell>
	);
}
