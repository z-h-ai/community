"use client";

import {
	HH_CARD_DASHED,
	HH_SEC_TITLE,
} from "@/modules/account/events/components/huahuo-events";
import {
	type DemoEventsListPayload,
	useDemoEventsListQuery,
} from "@/modules/public/events/components/demo-list-view";
import {
	QueryErrorState,
	useQueryErrorCopy,
} from "@/modules/public/events/components/query-error-state";
import { CardSkeleton } from "@/modules/public/shared/components/CardSkeleton";
import { useSession } from "@/modules/shared/auth/hooks/use-session";
import {
	useEventsListQuery,
	useUserRegistrationsQuery,
} from "@community/lib-client/api/api-hooks";
import type { EventListItem } from "@community/lib-shared/api/api-fetchers";
import { cn } from "@community/lib-shared/utils";
import { useTranslations } from "next-intl";
import { Suspense, useMemo, useState } from "react";
import {
	type RegistrationState,
	eventCta,
	eventSubmissionCta,
	stageOf,
} from "../lib/event-stage";
import { sortEventsForTimeline } from "../lib/group-events-by-month";
import { EventCard, getEventTypeLabel } from "./EventCard";
import { EventFeaturedHero } from "./EventFeaturedHero";
import { EventStagePills, type StageFilter } from "./EventStagePills";
import { EventTimelineList } from "./EventTimelineList";
import {
	type EventListSort,
	type EventListView,
	EventToolbar,
} from "./EventToolbar";

/**
 * P088 活动列表 · 按花火参考原型重构（推荐大卡轮播 + 工具栏 + 状态 pills +
 * 月份分组时间线/网格双视图）。
 *
 * 布局真值：/Users/haizhao/project/haizhao/huahuo-site/events.html（推荐 .feat、
 * 工具栏 .bar、pills、时间线 .tl、行卡 grid 84px 1fr auto、月份分组标题）。
 *
 * 数据面（行为收敛）：单查询 `GET /api/events?status=PUBLISHED&showExpired=true
 * &limit=100` 一次取全量，搜索/类型/排序/阶段/视图全部客户端派生（原型同为纯
 * 客户端 hit()）；旧 `?status=`/`?hostType=` URL 同步撤除（无任何入链引用），
 * `?tab=my|manage` 仍由 EventsTabs 承担。demo 源：SSR 投影 active/completed
 * 两段合并后统一走同一状态机（缺 maxAttendees/registrationDeadline 自然降级）。
 *
 * SSR 水合：`now` 在挂载时固定一次（useState 惰性初始化），月份分组走业务时区
 * 墙钟（Asia/Shanghai），SSR/CSR 输出一致。
 */

type Event = EventListItem;

const FEATURED_LIMIT = 5;

/** 阶段筛选（原型 hit()）：all 或四态之一 */
function matchStage(event: Event, stage: StageFilter, now: Date) {
	if (stage === "all") return true;
	return stageOf(event, now) === stage;
}

function matchQuery(event: Event, query: string) {
	const q = query.trim().toLowerCase();
	if (!q) return true;
	return [
		event.title,
		event.shortDescription,
		event.address,
		event.type,
		...event.tags,
	]
		.filter(Boolean)
		.join(" ")
		.toLowerCase()
		.includes(q);
}

function LoadingSkeleton() {
	return (
		<CardSkeleton
			count={6}
			className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
		/>
	);
}

function EventListContent({ demo }: { demo?: DemoEventsListPayload }) {
	const t = useTranslations();
	const { user } = useSession();
	const errorCopy = useQueryErrorCopy();

	const demoList = demo?.status === "ready" ? demo : null;
	const demoSceneFailed = demo?.status === "error";

	// 挂载时固定：阶段/月份分组在同一渲染内自洽，避免 SSR/CSR 时间差抖动
	const [now] = useState(() => new Date());

	const [query, setQuery] = useState("");
	const [type, setType] = useState("");
	const [sort, setSort] = useState<EventListSort>("near");
	const [view, setView] = useState<EventListView>("tl");
	const [stage, setStage] = useState<StageFilter>("all");

	// live 单查询：一次取全量（PUBLISHED 含未开始/进行中/已过期，showExpired 放行过期）
	const {
		data: liveEvents = [],
		isLoading: liveLoading,
		error: liveError,
		refetch: liveRefetch,
	} = useEventsListQuery(
		{ status: "PUBLISHED", showExpired: true, limit: 100 },
		{ enabled: !demo },
	);

	// demo 两段查询（FIX-R1-02 口径保持）：SSR 投影 initialData + /api/demo/* 复核
	const {
		data: demoActiveEvents = [],
		isLoading: demoActiveLoading,
		isError: demoActiveError,
		refetch: demoActiveRefetch,
	} = useDemoEventsListQuery("active", {
		enabled: Boolean(demoList),
		initialData: demoList?.active,
	});
	const {
		data: demoCompletedEvents = [],
		isError: demoCompletedError,
		refetch: demoCompletedRefetch,
	} = useDemoEventsListQuery("completed", {
		enabled: Boolean(demoList),
		initialData: demoList?.completed,
	});

	const baseEvents = useMemo(() => {
		if (demoList) {
			// active 在前（时间线「未结束在前」排序仍会重排，这里只管合并去重）
			const seen = new Set<string>();
			return [...demoActiveEvents, ...demoCompletedEvents].filter(
				(event) => {
					if (seen.has(event.id)) return false;
					seen.add(event.id);
					return true;
				},
			);
		}
		return liveEvents;
	}, [demoActiveEvents, demoCompletedEvents, demoList, liveEvents]);

	const eventsLoading = demoList ? demoActiveLoading : liveLoading;
	const listError = demo
		? demoSceneFailed ||
			((demoActiveError || demoCompletedError) && baseEvents.length === 0)
		: liveError;
	const refetchListError = () => {
		if (demo) {
			if (demoSceneFailed) return;
			void demoActiveRefetch();
			void demoCompletedRefetch();
			return;
		}
		liveRefetch();
	};

	// 我的报名状态（CTA「✓ 已报名」分支）：游客关停（端点 401）
	const { data: registrations = [] } = useUserRegistrationsQuery({
		enabled: Boolean(user),
	});
	const registrationByEvent = useMemo(() => {
		const map = new Map<string, RegistrationState>();
		for (const registration of registrations as Array<{
			eventId?: string;
			status?: string;
		}>) {
			if (
				registration.eventId &&
				(registration.status === "APPROVED" ||
					registration.status === "PENDING" ||
					registration.status === "WAITLISTED")
			) {
				map.set(registration.eventId, registration.status);
			}
		}
		return map;
	}, [registrations]);

	// DEF-EVENTS-034（G03）：eventId → 本人最新投稿（eventSubmissionCta
	// /edit 分流数据源；GET /api/user/registrations 每项 mySubmission）
	const mySubmissionByEvent = useMemo(() => {
		const map = new Map<string, { id: string }>();
		for (const registration of registrations as Array<{
			eventId?: string;
			event?: { mySubmission?: { id?: string } | null };
		}>) {
			const id = registration.event?.mySubmission?.id;
			if (registration.eventId && id) {
				map.set(registration.eventId, { id });
			}
		}
		return map;
	}, [registrations]);

	// 派生链：阶段 → 类型 → 搜索 → 排序（原型 render() 同序）
	const stageFiltered = useMemo(
		() => baseEvents.filter((event) => matchStage(event, stage, now)),
		[baseEvents, stage, now],
	);
	const typeFiltered = useMemo(
		() =>
			type
				? stageFiltered.filter((event) => event.type === type)
				: stageFiltered,
		[stageFiltered, type],
	);
	const filtered = useMemo(
		() => typeFiltered.filter((event) => matchQuery(event, query)),
		[typeFiltered, query],
	);
	const sorted = useMemo(
		() => sortEventsForTimeline(filtered, sort, now),
		[filtered, sort, now],
	);

	// 推荐选集（原型 FEAT）：非结束场次按开始时间正序，封顶 5
	const featured = useMemo(
		() =>
			baseEvents
				.filter((event) => stageOf(event, now) !== "result")
				.sort(
					(a, b) =>
						new Date(a.startTime).getTime() -
						new Date(b.startTime).getTime(),
				)
				.slice(0, FEATURED_LIMIT),
		[baseEvents, now],
	);

	// pills 计数与页头 countLine（基于 base 全集，原型口径同）
	const counts = useMemo(() => {
		const result: Record<StageFilter, number> = {
			all: baseEvents.length,
			signup: 0,
			soon: 0,
			live: 0,
			result: 0,
		};
		for (const event of baseEvents) {
			result[stageOf(event, now)] += 1;
		}
		return result;
	}, [baseEvents, now]);

	const typeOptions = useMemo(() => {
		const seen = new Set<string>();
		for (const event of baseEvents) {
			if (event.type) seen.add(event.type);
		}
		return [...seen];
	}, [baseEvents]);

	const formatType = (value: string) =>
		getEventTypeLabel(value, (key) => t(key));

	return (
		<div>
			{/* 推荐活动（原型 secTitle('推荐活动') + .card.feat 轮播） */}
			{featured.length > 0 ? (
				<section className="mb-8" data-testid="events-featured-section">
					<h3 className={cn(HH_SEC_TITLE, "mb-4")}>
						{t("events.list.sectionFeatured")}
					</h3>
					<EventFeaturedHero
						events={featured}
						registrationByEvent={registrationByEvent}
						mySubmissionByEvent={mySubmissionByEvent}
					/>
				</section>
			) : null}

			{/* 全部活动（工具栏 + pills + 列表） */}
			<section data-testid="events-list-section">
				<h3 className={cn(HH_SEC_TITLE, "mb-4")}>
					{t("events.list.sectionAll")}
					<span className="ml-2 text-[13px] font-medium text-hh-muted">
						{t("events.list.countLine", {
							total: counts.all,
							signup: counts.signup,
						})}
					</span>
				</h3>

				<EventToolbar
					query={query}
					onQueryChange={setQuery}
					type={type}
					onTypeChange={setType}
					typeOptions={typeOptions}
					sort={sort}
					onSortChange={setSort}
					view={view}
					onViewChange={setView}
					formatType={formatType}
				/>
				<EventStagePills value={stage} onChange={setStage} />

				{eventsLoading ? (
					<LoadingSkeleton />
				) : listError && baseEvents.length === 0 ? (
					<QueryErrorState
						kicker={errorCopy.kicker}
						title={errorCopy.title}
						description={t("events.emptyState.tryAdjustFilters")}
						retryLabel={errorCopy.retry}
						onRetry={refetchListError}
					/>
				) : sorted.length === 0 ? (
					/* 原型 `.card.dashed` 空态 */
					<div className={HH_CARD_DASHED}>
						<h3 className="text-base font-bold text-hh-ink">
							{t("events.emptyState.title")}
						</h3>
						<p className="mt-1 text-sm text-hh-muted">
							{t("events.list.emptyFiltered")}
						</p>
					</div>
				) : view === "tl" ? (
					<EventTimelineList
						events={sorted}
						registrationByEvent={registrationByEvent}
						mySubmissionByEvent={mySubmissionByEvent}
					/>
				) : (
					/* 网格视图（原型 g3）：响应式 1/2/3 列 */
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{sorted.map((event) => {
							// DEF-CROSS-02（B1）：APPROVED + 投稿开放 → 卡片层投稿直达入口
							// DEF-EVENTS-034（G03）：有作品分流 /edit（修改作品）
							const submissionCta = eventSubmissionCta(
								event,
								registrationByEvent.get(event.id),
								mySubmissionByEvent.get(event.id),
							);
							return (
								<EventCard
									key={event.id}
									event={event}
									submissionCta={submissionCta ?? undefined}
								/>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
}

export function EventListWithFilters({
	demo,
}: {
	/** demo 源投影（DEMO_JSON 开启时由 events/page.tsx 传入；undefined = live，行为不变） */
	demo?: DemoEventsListPayload;
}) {
	return (
		<Suspense fallback={<LoadingSkeleton />}>
			<EventListContent demo={demo} />
		</Suspense>
	);
}

// CTA 构造在 TimelineRow/Hero 内完成；这里保留导出供潜在测试复用
export { eventCta };
