import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { EventSubmissionsGallery } from "@/modules/public/events/submissions/EventSubmissionsGallery";
import { ShareSubmissionsDialog } from "@/modules/public/events/submissions/ShareSubmissionsDialog";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { SubmissionsActionButton } from "@/modules/public/events/submissions/SubmissionsActionButton";
import {
	HH_BTN_GHOST,
	HH_BTN_ICON_SM,
} from "@/modules/public/events/submissions/hh-style";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import type { DemoEventDetail } from "@/server/demo/types";
import { getEventById } from "@community/lib-server/database";
import { Button } from "@community/ui/ui/button";
import { ArrowLeft, Presentation } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";

interface PageProps {
	params: Promise<{ eventId: string }>;
	// DEF-EVENTS-012（B3）：?mine=1 → 画廊预置「我的作品」过滤
	// （SubmissionsActionButton APPROVED 关闭投稿分支落点）
	searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/** 投稿画廊页头（花火 §10.3/.btn + §11 页头语言） */
function GalleryHeader({
	eventId,
	title,
	isSubmissionOpen,
	dataSource,
	demoRegistration,
	demoIsEventAdmin,
}: {
	eventId: string;
	title: string;
	isSubmissionOpen: boolean;
	dataSource: "demo" | "live";
	demoRegistration?: "APPROVED" | "PENDING" | "WAITLISTED" | null;
	demoIsEventAdmin?: boolean;
}) {
	return (
		<header className="space-y-4 border-b border-hh-line pb-5">
			<div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
				<div className="flex min-w-0 flex-col gap-3 sm:flex-row sm:items-center sm:gap-4">
					<Button
						variant="ghost"
						size="icon"
						asChild
						className={`${HH_BTN_ICON_SM} shrink-0`}
					>
						<Link href={`/events/${eventId}`} aria-label="返回活动">
							<ArrowLeft className="h-4 w-4" />
						</Link>
					</Button>
					<div className="min-w-0">
						<p className="text-[11px] font-bold tracking-[0.14em] text-hh-orange-d uppercase">
							投稿画廊
						</p>
						<h1 className="mt-1 line-clamp-2 font-brand text-[22px] leading-[1.3] font-extrabold tracking-[-0.01em] break-words text-hh-ink lg:text-[28px]">
							{title}
						</h1>
					</div>
				</div>

				<div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-end">
					<Button
						asChild
						variant="ghost"
						size="lg"
						className={HH_BTN_GHOST}
					>
						<Link href={`/events/${eventId}/submissions/slides`}>
							<Presentation className="h-4 w-4" />
							投屏模式
						</Link>
					</Button>
					<ShareSubmissionsDialog />
					<SubmissionsActionButton
						eventId={eventId}
						isSubmissionOpen={isSubmissionOpen}
						size="lg"
						className="hidden md:inline-flex"
						dataSource={dataSource}
						demoRegistration={demoRegistration}
					/>
				</div>
			</div>
			{/* 管理员身份仅来自响应级真值（demo：DEMO_USER=lin） */}
			{dataSource === "demo" && demoIsEventAdmin ? (
				<p className="text-xs text-hh-muted">
					当前演示身份：活动管理员
				</p>
			) : null}
		</header>
	);
}

export default async function PublicSubmissionsPage({
	params,
	searchParams,
}: PageProps) {
	const { eventId } = await params;
	// DEF-EVENTS-012（B3）：?mine=1 → 画廊预置「我的作品」过滤视图
	const resolvedSearchParams = await searchParams;
	const mineParam = resolvedSearchParams?.mine;
	const wantsMineFilter =
		mineParam === "1" || mineParam === "true" || mineParam === "mine";

	// DEMO_JSON 开启 → demo 投影；关闭 → 真实路径（守卫语义不变）
	// 场景读取故障（read-fail）→ 统一状态组件（可重试），不折叠成 404
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		return (
			<SubmissionReadFail
				eventId={eventId}
				title="投稿画廊暂时读不到"
				description="数据服务没有响应。可以稍后重试，或先回活动页。"
				backHref={`/events/${eventId}`}
				backLabel="返回活动"
			/>
		);
	}
	if (demoReader) {
		let demoEvent: DemoEventDetail | null = null;
		try {
			demoEvent = demoReader.getEvent(eventId);
		} catch {
			demoEvent = null;
		}
		if (!demoEvent) {
			notFound();
		}
		if (!demoEvent.submissionsEnabled) {
			// 与真实路径 isEventSubmissionsEnabled 守卫同语义
			notFound();
		}
		return (
			<div className="mx-auto w-full max-w-[1040px] space-y-6 px-4 pt-6 pb-16 lg:px-8">
				<GalleryHeader
					eventId={eventId}
					title={demoEvent.title}
					isSubmissionOpen={demoEvent.isSubmissionsOpen}
					dataSource="demo"
					demoRegistration={demoEvent.registration}
					demoIsEventAdmin={demoEvent.isEventAdmin}
				/>
				<EventSubmissionsGallery
					eventId={eventId}
					showResults={!demoEvent.isVotingOpen}
					isVotingOpen={demoEvent.isVotingOpen}
					votingEnded={
						new Date(demoEvent.endTime).getTime() < Date.now()
					}
					showVotesOnGallery={demoEvent.showVotesOnGallery}
					isSubmissionOpen={demoEvent.isSubmissionsOpen}
					showInlineSubmissionCta
					dataSource="demo"
					demoRegistration={demoEvent.registration}
					defaultFilter={wantsMineFilter ? "mine" : "all"}
				/>
			</div>
		);
	}

	const event = await getEventById(eventId);
	if (!event) {
		notFound();
	}
	if (!isEventSubmissionsEnabled(event as any)) {
		notFound();
	}

	// 与投票提交接口同口径（只看 votingOpen，不分活动类型）：旧实现非
	// HACKATHON 硬编码 false，导致 MEETUP 等活动画廊投票按钮恒禁用。
	const isVotingOpen = Boolean((event as any)?.votingOpen);

	const now = new Date();
	const startTime = new Date(event.startTime);
	const endTime = new Date(event.endTime);
	const isEventStarted = now >= startTime;
	const isEventEnded = now >= endTime || event.status === "COMPLETED";
	const isSubmissionOpen =
		(event.submissionsOpen ?? true) && isEventStarted && !isEventEnded;

	// Whether the public gallery shows vote counts and live standings
	const showVotesOnGallery =
		event.type === "HACKATHON"
			? Boolean((event as any)?.showVotesOnGallery ?? true)
			: false;
	// 关闭投票时展示最终结果；打开投票时展示实时榜单但不暴露最终排名
	// （F-02 既有行为：不看 showVotesOnGallery，迁移后仍存在，见页卡登记）
	const showResults = !isVotingOpen;
	// 与投票接口 isEventVotingClosed 同口径：endTime 已过才算「已结束」，
	// 未结束的关闭态显示「投票未开放」（原一刀切「投票已结束」误导）
	const votingEnded = Boolean(
		event.endTime && new Date() > new Date(event.endTime),
	);

	return (
		<div className="mx-auto w-full max-w-[1040px] space-y-6 px-4 pt-6 pb-16 lg:px-8">
			<GalleryHeader
				eventId={eventId}
				title={event.title}
				isSubmissionOpen={isSubmissionOpen}
				dataSource="live"
			/>
			<EventSubmissionsGallery
				eventId={eventId}
				showResults={showResults}
				isVotingOpen={isVotingOpen}
				votingEnded={votingEnded}
				showVotesOnGallery={showVotesOnGallery}
				isSubmissionOpen={isSubmissionOpen}
				showInlineSubmissionCta
				dataSource="live"
				defaultFilter={wantsMineFilter ? "mine" : "all"}
			/>
		</div>
	);
}
