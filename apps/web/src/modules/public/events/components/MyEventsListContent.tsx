"use client";

import {
	QueryErrorState,
	useQueryErrorCopy,
} from "@/modules/public/events/components/query-error-state";
import { CardSkeleton } from "@/modules/public/shared/components/CardSkeleton";
import {
	useUserEventsQuery,
	useUserRegistrationsQuery,
} from "@community/lib-client/api/api-hooks";
import { cn } from "@community/lib-shared/utils";
import { Card } from "@community/ui/ui/card";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import { CalendarIcon, PencilSquareIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { eventSubmissionCta } from "../lib/event-stage";
import { EventCard } from "./EventCard";
import type { EventCardEvent } from "./EventCard";
import { EventCardCompact } from "./EventCardCompact";

/**
 * P088 我的/管理的活动列表 · 工单 IMPL-R1-01 任务 4–6
 *
 * 视觉：内层页签沿用 `.seg` 分段语言（容器 surface 圆角 999 + 1px --line +
 * --shadow，选中底 --ink 字白 —— C-05 内容区选中 ≠ orange）。
 * 空态：虚线卡片（--line-dash-strong）+ 圆形图标位，主行动「去看活动」→ /events。
 * 错误态（F-06）：useUserRegistrationsQuery / useUserEventsQuery 失败渲染
 * QueryErrorState + refetch 重试，不再静默空白。
 * tab=my/manage 降级行为保持：showTabs=false 时只渲染对应内容（游客自然不达）。
 */

interface Event {
	id: string;
	shortId?: string;
	title: string;
	description: string;
	type: string;
	status: string;
	startTime: string;
	endTime: string;
	isOnline: boolean;
	address?: string;
	isExternalEvent: boolean;
	externalUrl?: string;
	coverImage?: string;
	tags: string[];
	featured: boolean;
	viewCount: number;
	createdAt: string;
	/** 投稿闸字段（DEF-CROSS-02，B1）：报名行 payload 全行含列，缺省按插件缺省口径 */
	requireProjectSubmission?: boolean | null;
	submissionsEnabled?: boolean | null;
	submissionsOpen?: boolean | null;
	organizer: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	organization?: {
		id: string;
		name: string;
		slug: string;
		logo?: string;
	};
	_count: {
		registrations: number;
		checkIns?: number;
	};
}

interface Registration {
	id: string;
	status: "PENDING" | "APPROVED" | "WAITLISTED" | "REJECTED" | "CANCELLED";
	registeredAt: string;
	note?: string;
	reviewNote?: string;
	event: Event;
}

interface MyEventsListContentProps {
	defaultTab?: "organized" | "registered";
	showTabs?: boolean;
}

function LoadingSkeleton() {
	return (
		<CardSkeleton
			count={6}
			className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
		/>
	);
}

const SEG_TRIGGER_CLASS = cn(
	"inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5",
	"text-[13px] font-semibold text-hh-muted whitespace-nowrap",
	"outline-none transition-colors duration-200 ease-hh",
	"hover:text-hh-ink focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
	"data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:hover:text-hh-white",
);

const SEG_COUNT_CLASS =
	"ml-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-hh-white/20 px-1 text-[11px] font-bold tabular-nums";

export function MyEventsListContent({
	defaultTab = "organized",
	showTabs = true,
}: MyEventsListContentProps) {
	const t = useTranslations();
	const errorCopy = useQueryErrorCopy();
	const [activeTab, setActiveTab] = useState<string>(defaultTab);

	const {
		data: registrations = [],
		isLoading: registrationsLoading,
		error: registrationsError,
		refetch: registrationsRefetch,
	} = useUserRegistrationsQuery();

	const {
		data: organizedEvents = [],
		isLoading: organizedEventsLoading,
		error: organizedEventsError,
		refetch: organizedEventsRefetch,
	} = useUserEventsQuery();

	useEffect(() => {
		if (!showTabs) {
			setActiveTab(defaultTab);
			return;
		}

		const hash = window.location.hash.replace("#", "");
		if (hash === "registered") {
			setActiveTab("registered");
		} else if (hash === "organized") {
			setActiveTab("organized");
		} else {
			setActiveTab(defaultTab);
		}
	}, [defaultTab, showTabs]);

	const handleTabChange = (value: string) => {
		setActiveTab(value);
		if (!showTabs) {
			return;
		}
		const newHash = value === "organized" ? "organized" : "registered";
		window.history.pushState(null, "", `#${newHash}`);
	};

	// F-06：当前页签对应查询失败时给重试态
	const activeError =
		activeTab === "organized" ? organizedEventsError : registrationsError;
	const activeRefetch =
		activeTab === "organized"
			? organizedEventsRefetch
			: registrationsRefetch;

	const isLoading = registrationsLoading || organizedEventsLoading;

	const renderEmptyState = (type: "registered" | "organized") => (
		<Card className="flex w-full flex-col items-center rounded-[24px] border border-[var(--hh-line-dash-strong)] border-dashed bg-hh-surface p-8 text-center shadow-none sm:p-12">
			<div className="mx-auto flex w-full max-w-md flex-col items-center">
				<div className="flex h-16 w-16 items-center justify-center rounded-full bg-hh-fill">
					<CalendarIcon className="h-8 w-8 text-hh-muted" />
				</div>
				<h3 className="mt-4 mb-2 text-lg font-extrabold tracking-[-0.01em] text-hh-ink">
					{t("eventManagement.noEvents")}
				</h3>
				<p className="mb-6 text-sm leading-relaxed text-hh-muted sm:text-base">
					{type === "registered"
						? t("eventManagement.noRegisteredEvents")
						: t("eventManagement.noOrganizedEvents")}
				</p>
				<a
					href="/events"
					className="inline-flex h-10 items-center justify-center rounded-full bg-hh-primary px-[18px] text-sm font-semibold text-hh-white shadow-hh-primary transition-shadow duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 hover:shadow-[var(--hh-shadow-primary-hover)]"
				>
					{t("tab_nav.events")}
				</a>
			</div>
		</Card>
	);

	const renderEventGrid = (
		events: EventCardEvent[],
		options?: {
			registrationStatusMap?: Record<string, string>;
			showManage?: boolean;
			/** DEF-EVENTS-034（G03）：eventId → 本人最新投稿（/edit 分流） */
			mySubmissionMap?: Record<string, { id: string }>;
		},
	) => {
		if (events.length === 0) return null;
		// DEF-CROSS-02（B1）：APPROVED + 投稿开放 → 卡片层投稿直达入口
		// （判定走 event-stage.eventSubmissionCta，与详情页 Sidebar/MobileCTA 同口径）
		// DEF-EVENTS-034（G03）：有作品分流 /edit（修改作品）
		const submissionCtaFor = (event: EventCardEvent) =>
			eventSubmissionCta(
				event,
				options?.registrationStatusMap?.[event.id],
				options?.mySubmissionMap?.[event.id],
			);
		return (
			<>
				{/* Desktop: grid cards */}
				<div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
					{events.map((event) => (
						<EventCard
							key={event.id}
							event={event}
							registrationStatus={
								options?.registrationStatusMap?.[event.id]
							}
							submissionCta={submissionCtaFor(event) ?? undefined}
							manageUrl={
								options?.showManage
									? `/events/${event.shortId || event.id}/manage`
									: undefined
							}
						/>
					))}
				</div>
				{/* Mobile: compact list */}
				<div className="flex flex-col gap-3 sm:hidden">
					{events.map((event) => (
						<EventCardCompact
							key={event.id}
							event={event}
							registrationStatus={
								options?.registrationStatusMap?.[event.id]
							}
							submissionCta={submissionCtaFor(event) ?? undefined}
							manageUrl={
								options?.showManage
									? `/events/${event.shortId || event.id}/manage`
									: undefined
							}
						/>
					))}
				</div>
			</>
		);
	};

	// Build registration status map: eventId -> registrationStatus
	const registrationStatusMap: Record<string, string> = {};
	// DEF-EVENTS-034（G03）：eventId → 本人最新投稿（/edit 分流）
	const mySubmissionMap: Record<string, { id: string }> = {};
	const registeredEvents: EventCardEvent[] = registrations.map(
		(reg: Registration) => {
			registrationStatusMap[reg.event.id] = reg.status;
			const myId = (
				reg.event as EventCardEvent & {
					mySubmission?: { id?: string } | null;
				}
			).mySubmission?.id;
			if (myId) mySubmissionMap[reg.event.id] = { id: myId };
			return reg.event as EventCardEvent;
		},
	);

	return (
		<div className="w-full">
			<Tabs
				value={activeTab}
				onValueChange={handleTabChange}
				className="w-full"
			>
				{showTabs && (
					<TabsList className="mx-auto mb-6 grid w-full max-w-md grid-cols-2 rounded-full border border-hh-line bg-hh-surface p-1 shadow-hh">
						<TabsTrigger
							value="organized"
							className={SEG_TRIGGER_CLASS}
						>
							{t("eventManagement.organizedEvents")}
							{organizedEvents.length > 0 && (
								<span className={SEG_COUNT_CLASS}>
									{organizedEvents.length}
								</span>
							)}
						</TabsTrigger>
						<TabsTrigger
							value="registered"
							className={SEG_TRIGGER_CLASS}
						>
							{t("eventManagement.registeredEvents")}
							{registrations.length > 0 && (
								<span className={SEG_COUNT_CLASS}>
									{registrations.length}
								</span>
							)}
						</TabsTrigger>
					</TabsList>
				)}

				{isLoading ? (
					<div className="mt-6">
						<LoadingSkeleton />
					</div>
				) : activeError &&
					(activeTab === "organized"
						? organizedEvents
						: registeredEvents
					).length === 0 ? (
					<TabsContent value={activeTab} className="mt-0">
						<QueryErrorState
							kicker={errorCopy.kicker}
							title={errorCopy.title}
							retryLabel={errorCopy.retry}
							onRetry={() => {
								void activeRefetch();
							}}
						/>
					</TabsContent>
				) : (
					<>
						<TabsContent value="organized" className="mt-0">
							{/* HH-ITER-R2-B2：分段头草稿箱锚点——N=该列表 DRAFT 数
								（复用 me/page.tsx 口径），点击直达 /events/drafts。
								置于内容/空态上方，空列表时同样可见（找不到草稿箱兜底） */}
							<div className="mb-4 flex items-center justify-between gap-3">
								<h2 className="text-[15px] font-bold tracking-[-0.01em] text-hh-ink">
									{t("eventManagement.organizedEvents")}
								</h2>
								<Link
									href="/events/drafts"
									className="inline-flex items-center gap-1.5 rounded-full border border-hh-primary/45 bg-hh-orange-soft px-3 py-1 text-[13px] font-semibold text-hh-orange-d transition-colors duration-200 ease-hh hover:bg-hh-orange-soft/70"
								>
									<PencilSquareIcon className="h-3.5 w-3.5" />
									草稿箱（
									{
										organizedEvents.filter(
											(event: { status: string }) =>
												event.status === "DRAFT",
										).length
									}
									）
								</Link>
							</div>
							{organizedEvents.length > 0
								? renderEventGrid(
										organizedEvents as EventCardEvent[],
										{ showManage: true },
									)
								: renderEmptyState("organized")}
						</TabsContent>

						<TabsContent value="registered" className="mt-0">
							{registeredEvents.length > 0
								? renderEventGrid(registeredEvents, {
										registrationStatusMap,
										mySubmissionMap,
									})
								: renderEmptyState("registered")}
						</TabsContent>
					</>
				)}
			</Tabs>
		</div>
	);
}
