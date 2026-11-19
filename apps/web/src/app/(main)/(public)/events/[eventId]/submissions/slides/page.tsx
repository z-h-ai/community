import { notFound } from "next/navigation";

import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { withHackathonConfigDefaults } from "@/features/hackathon/config";
import { SubmissionsSlideDeck } from "@/modules/public/events/submissions/SubmissionsSlideDeck";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import { DemoNotFoundError } from "@/server/demo/errors";
import type { DemoEventDetail } from "@/server/demo/types";
import { getEventById } from "@community/lib-server/database";
import { getBaseUrl } from "@community/lib-shared/utils";

interface PageProps {
	params: Promise<{ eventId: string }>;
}

export default async function EventSubmissionSlidesPage({ params }: PageProps) {
	const { eventId } = await params;

	// DEMO_JSON 开启 → demo 投影（先于真实库查询：演示身份非真实会话）；
	// 关闭 → 真实路径（守卫语义不变，与 P084/P086 已签收结构一致）
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		notFound();
	}
	if (demoReader) {
		let demoEvent: DemoEventDetail | null = null;
		try {
			demoEvent = demoReader.getEvent(eventId);
		} catch (error) {
			if (error instanceof DemoNotFoundError) {
				// 404 守卫：活动不存在 / 不对当前身份可见
				notFound();
			}
			notFound();
		}
		if (!demoEvent || !demoEvent.submissionsEnabled) {
			// 与真实路径 isEventSubmissionsEnabled 守卫同语义
			notFound();
		}

		const isVotingOpen = demoEvent.isVotingOpen;
		// 与 live 同口径：关投票才亮结果
		const showResults = demoEvent.showVotesOnGallery && !isVotingOpen;

		return (
			<SubmissionsSlideDeck
				eventId={eventId}
				eventTitle={demoEvent.title ?? ""}
				baseUrl={getBaseUrl()}
				isVotingOpen={isVotingOpen}
				showResults={showResults}
				dataSource="demo"
			/>
		);
	}

	const event = await getEventById(eventId);
	if (!event) {
		notFound();
	}
	if (!isEventSubmissionsEnabled(event as any)) {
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

	const showVotesOnGallery =
		event.type === "HACKATHON"
			? Boolean((event as any)?.showVotesOnGallery ?? true)
			: false;
	const showResults = showVotesOnGallery && !isVotingOpen;

	return (
		<SubmissionsSlideDeck
			eventId={eventId}
			eventTitle={event.title}
			baseUrl={getBaseUrl()}
			isVotingOpen={isVotingOpen}
			votingConfig={votingConfig}
			showResults={showResults}
		/>
	);
}
