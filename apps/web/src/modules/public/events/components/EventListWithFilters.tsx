"use client";

import {
	type DemoEventsListPayload,
	useDemoEventsListQuery,
} from "@/modules/public/events/components/demo-list-view";
import {
	QueryErrorState,
	useQueryErrorCopy,
} from "@/modules/public/events/components/query-error-state";
import { CardSkeleton } from "@/modules/public/shared/components/CardSkeleton";
import { EmptyState } from "@/modules/public/shared/components/EmptyState";
import { useEventsListQuery } from "@community/lib-client/api/api-hooks";
import type { EventListItem } from "@community/lib-shared/api/api-fetchers";
import { cn } from "@community/lib-shared/utils";
import { CalendarIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import {
	type ReadonlyURLSearchParams,
	useRouter,
	useSearchParams,
} from "next/navigation";
import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { EventCard } from "./EventCard";
import { EventCardCompact } from "./EventCardCompact";

/**
 * P088 活动列表 · 筛选 + 列表（工单 IMPL-R1-01 任务 4–7）
 *
 * 视觉：值表 §10.4 筛选 pill（高 32px、padding 0 14px、圆角 999、13px/600、
 * 底 surface + --shadow；选中 `.on` 底 `--ink` 字白 —— C-05；组间 `.sep` 1×18px）。
 * 筛选行 `flex-wrap` 换行排列（不再横向滚动）——QA-01 B-01 修复项：390 视口
 * scrollWidth 479>390 的溢出源之一为本页旧 glass-panel + overflow-x-auto 筛选条。
 *
 * 错误态（任务 6 / F-06）：React Query 失败渲染 QueryErrorState 重试态（refetch）；
 * hostType 查询失败仍保留旧「去 hostType 再客户端过滤」降级路径。
 *
 * 数据面（工单 FIX-R1-02 / QA-02 FAIL-1）：`demo` 缺省 = live，查询打真实
 * `/api/events`（demo-off 行为零变化）；`demo` 在场 = DEMO_JSON 开启，列表用
 * SSR 投影 initialData + `/api/demo/*` 客户端复核（零次 /api/events），status
 * 筛选走两段投影（active/completed），hostType 筛选因端点无该参数改客户端
 * 过滤（登记依赖 M），tab=my/manage 不在 demo 数据面内（游客分支自然降级）。
 */

type Event = EventListItem;

interface EventFilters {
	selectedStatus: string;
	selectedHostType: "organization" | "individual" | "all";
}

const FILTER_PILL_BASE = cn(
	"inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap",
	"outline-none transition-[background-color,color,box-shadow] duration-200 ease-hh",
	"focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
);

function prioritizeOrganizationHostedEvents(events: Event[]) {
	return [...events].sort((a, b) => {
		const aPriority = a.organization ? 0 : 1;
		const bPriority = b.organization ? 0 : 1;
		return aPriority - bPriority;
	});
}

/**
 * hostType 客户端过滤（demo 源专用）：demo 列表端点无 hostType 参数（登记依赖 M），
 * 按 `organization` 归属在客户端过滤；live 路径仍由服务端 `hostType` 参数过滤。
 */
function filterEventsByHostType(
	events: Event[],
	selectedHostType: EventFilters["selectedHostType"],
) {
	if (selectedHostType === "organization") {
		return events.filter((event) => Boolean(event.organization));
	}
	if (selectedHostType === "individual") {
		return events.filter((event) => !event.organization);
	}
	return events;
}

function getFiltersFromSearchParams(
	searchParams: ReadonlyURLSearchParams | null,
): EventFilters {
	const hostTypeParam = searchParams?.get("hostType");
	const selectedHostType =
		hostTypeParam === "individual"
			? "individual"
			: hostTypeParam === "organization"
				? "organization"
				: "all";

	return {
		selectedStatus: searchParams?.get("status") || "active",
		selectedHostType,
	};
}

function buildSearchParams(filters: EventFilters) {
	const params = new URLSearchParams();

	if (filters.selectedStatus && filters.selectedStatus !== "active") {
		params.append("status", filters.selectedStatus);
	}
	if (
		filters.selectedHostType === "individual" ||
		filters.selectedHostType === "organization"
	) {
		params.append("hostType", filters.selectedHostType);
	}

	return params;
}

function areFiltersEqual(a: EventFilters, b: EventFilters) {
	return (
		a.selectedStatus === b.selectedStatus &&
		a.selectedHostType === b.selectedHostType
	);
}

function LoadingSkeleton() {
	return (
		<CardSkeleton
			count={6}
			className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3"
		/>
	);
}

function FilterPill({
	selected,
	onClick,
	children,
}: {
	selected: boolean;
	onClick: () => void;
	children: React.ReactNode;
}) {
	return (
		<button
			type="button"
			aria-pressed={selected}
			onClick={onClick}
			className={cn(
				FILTER_PILL_BASE,
				selected
					? "bg-hh-selected text-hh-white hover:bg-hh-ink-2"
					: "bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-none",
			)}
		>
			{children}
		</button>
	);
}

function EventListContent({ demo }: { demo?: DemoEventsListPayload }) {
	const searchParams = useSearchParams();
	const router = useRouter();
	const t = useTranslations();
	const errorCopy = useQueryErrorCopy();

	// demo 数据面（FIX-R1-02）：`ready` = SSR 投影可用；`error` = 场景读取故障
	// （read-fail）→ 列表区重试态；undefined = live，全部走真实 /api/events。
	const demoList = demo?.status === "ready" ? demo : null;
	const demoSceneFailed = demo?.status === "error";

	const [filters, setFilters] = useState<EventFilters>(() =>
		getFiltersFromSearchParams(searchParams),
	);
	const [urlFilters, setUrlFilters] = useState<EventFilters>(filters);

	const filtersRef = useRef(filters);
	const searchParamsString = searchParams?.toString() ?? "";

	useEffect(() => {
		filtersRef.current = filters;
	}, [filters]);

	useEffect(() => {
		const nextFilters = getFiltersFromSearchParams(searchParams);
		if (!areFiltersEqual(nextFilters, filtersRef.current)) {
			filtersRef.current = nextFilters;
			setFilters(nextFilters);
			setUrlFilters(nextFilters);
		}
	}, [searchParamsString]);

	useEffect(() => {
		const params = buildSearchParams(urlFilters);
		const nextSearch = params.toString();
		const currentSearch = searchParamsString;

		if (nextSearch === currentSearch) return;

		const newURL = nextSearch ? `?${nextSearch}` : "";
		router.push(`/events${newURL}`);
	}, [router, searchParamsString, urlFilters]);

	const updateFilter = (key: keyof EventFilters, value: string) => {
		const nextFilters = { ...filtersRef.current, [key]: value };
		filtersRef.current = nextFilters;
		setFilters(nextFilters);
		setUrlFilters(nextFilters);
	};

	const handleStatusChange = (value: string) => {
		updateFilter("selectedStatus", value);
	};

	const eventsQueryParams = {
		status:
			filters.selectedStatus === "all"
				? undefined
				: filters.selectedStatus === "completed"
					? "COMPLETED"
					: "PUBLISHED",
		showExpired:
			filters.selectedStatus === "all" ||
			filters.selectedStatus === "completed"
				? true
				: undefined,
		hostType: (filters.selectedHostType === "individual"
			? "individual"
			: filters.selectedHostType === "organization"
				? "organization"
				: undefined) as "organization" | "individual" | undefined,
	};

	const {
		data: hostTypeEvents = [],
		isLoading: hostTypeEventsLoading,
		error: hostTypeEventsError,
		refetch: hostTypeEventsRefetch,
	} = useEventsListQuery(eventsQueryParams, { enabled: !demo });

	const shouldUseClientHostTypeFallback = Boolean(
		!demo && hostTypeEventsError && eventsQueryParams.hostType,
	);

	const {
		data: fallbackEvents = [],
		isLoading: fallbackEventsLoading,
		error: fallbackEventsError,
		refetch: fallbackEventsRefetch,
	} = useEventsListQuery(
		{
			...eventsQueryParams,
			hostType: undefined,
		},
		{ enabled: shouldUseClientHostTypeFallback },
	);

	// demo 源两段查询（FIX-R1-02）：SSR 投影作 initialData 先渲染，客户端经
	// /api/demo/* 复核；demo 关闭时不挂查询（enabled=false），live 路径不受影响。
	const {
		data: demoActiveEvents = [],
		isLoading: demoActiveLoading,
		isError: demoActiveError,
		refetch: demoActiveRefetch,
	} = useDemoEventsListQuery("active", {
		enabled: Boolean(demoList),
		initialData: demoList?.active,
	});

	// 往期段只在需要（看「已结束」页签或近期不足三场补位）时取
	const demoNeedsCompleted =
		filters.selectedStatus === "completed" || demoActiveEvents.length < 3;
	const {
		data: demoCompletedEvents = [],
		isError: demoCompletedError,
		refetch: demoCompletedRefetch,
	} = useDemoEventsListQuery("completed", {
		enabled: Boolean(demoList) && demoNeedsCompleted,
		initialData: demoList?.completed,
	});

	const events = useMemo(() => {
		// demo 源：投影选段 + hostType 客户端过滤（端点无该参数，登记依赖 M）
		if (demoList) {
			const sourceEvents =
				filters.selectedStatus === "completed"
					? demoCompletedEvents
					: demoActiveEvents;

			const sortedSourceEvents =
				filters.selectedHostType === "all"
					? prioritizeOrganizationHostedEvents(sourceEvents)
					: sourceEvents;

			return filterEventsByHostType(
				sortedSourceEvents,
				filters.selectedHostType,
			);
		}

		const sourceEvents = shouldUseClientHostTypeFallback
			? fallbackEvents
			: hostTypeEvents;

		const sortedSourceEvents =
			filters.selectedHostType === "all"
				? prioritizeOrganizationHostedEvents(sourceEvents)
				: sourceEvents;

		if (!shouldUseClientHostTypeFallback) {
			return sortedSourceEvents;
		}

		if (filters.selectedHostType === "organization") {
			return sortedSourceEvents.filter((event) =>
				Boolean(event.organization),
			);
		}

		if (filters.selectedHostType === "individual") {
			return sortedSourceEvents.filter((event) => !event.organization);
		}

		return sortedSourceEvents;
	}, [
		demoActiveEvents,
		demoCompletedEvents,
		demoList,
		fallbackEvents,
		filters.selectedHostType,
		filters.selectedStatus,
		hostTypeEvents,
		shouldUseClientHostTypeFallback,
	]);

	const eventsLoading = demoList
		? // demo：SSR initialData 直接渲染，不闪骨架
			demoActiveLoading
		: hostTypeEventsLoading ||
			(shouldUseClientHostTypeFallback && fallbackEventsLoading);

	// F-06：两段查询都失败且无降级数据时，给重试态而不是静默空白
	// demo：场景读取故障（read-fail）或 demo 端点失败且无卡可渲染 → 同一重试语言
	const listError = demo
		? demoSceneFailed ||
			((demoActiveError || demoCompletedError) && events.length === 0)
		: shouldUseClientHostTypeFallback
			? fallbackEventsError
			: hostTypeEventsError;

	const refetchListError = () => {
		if (demo) {
			// demo 场景读取故障 → 重跑 SSR 投影（SubmissionReadFail 同口径）
			if (demoSceneFailed) {
				router.refresh();
				return;
			}
			void demoActiveRefetch();
			void demoCompletedRefetch();
			return;
		}
		if (shouldUseClientHostTypeFallback) {
			fallbackEventsRefetch();
			return;
		}
		hostTypeEventsRefetch();
	};

	const isActiveInsufficient =
		!eventsLoading &&
		events.length < 3 &&
		filters.selectedStatus === "active";

	const { data: pastEventsRaw = [], isLoading: pastEventsLoading } =
		useEventsListQuery(
			{
				status: "COMPLETED",
				showExpired: true,
				hostType: shouldUseClientHostTypeFallback
					? undefined
					: eventsQueryParams.hostType,
			},
			{ enabled: !demo && isActiveInsufficient },
		);

	const pastEvents = useMemo(() => {
		// demo 源：往期投影 + hostType 客户端过滤（近期不足三场补位用）
		if (demoList) {
			const sortedPastEvents =
				filters.selectedHostType === "all"
					? prioritizeOrganizationHostedEvents(demoCompletedEvents)
					: demoCompletedEvents;

			return filterEventsByHostType(
				sortedPastEvents,
				filters.selectedHostType,
			);
		}

		const sortedPastEvents =
			filters.selectedHostType === "all"
				? prioritizeOrganizationHostedEvents(pastEventsRaw)
				: pastEventsRaw;

		if (!shouldUseClientHostTypeFallback) {
			return sortedPastEvents;
		}

		if (filters.selectedHostType === "organization") {
			return sortedPastEvents.filter((event) =>
				Boolean(event.organization),
			);
		}

		if (filters.selectedHostType === "individual") {
			return sortedPastEvents.filter((event) => !event.organization);
		}

		return sortedPastEvents;
	}, [
		demoCompletedEvents,
		demoList,
		filters.selectedHostType,
		pastEventsRaw,
		shouldUseClientHostTypeFallback,
	]);

	const statusOptions = [
		{ value: "active", label: t("events.status.active") },
		{ value: "completed", label: t("events.status.completed") },
	];

	const hostTypeOptions = [
		{ value: "all", label: t("events.filters.hostAll") },
		{ value: "organization", label: t("events.filters.hostOrganizations") },
		{ value: "individual", label: t("events.filters.hostIndividuals") },
	];

	const handleHostTypeChange = (value: string) => {
		updateFilter("selectedHostType", value);
	};

	const showPastFallback = isActiveInsufficient && pastEvents.length > 0;
	const pastFillCount = Math.max(0, 3 - events.length);
	const recentPastEvents = pastEvents.slice(0, pastFillCount);

	return (
		<div className="space-y-4">
			{/* 筛选 pills（.pills 语言，flex-wrap 换行 → 390 不溢出） */}
			<div className="flex flex-wrap items-center gap-2">
				{statusOptions.map((option) => (
					<FilterPill
						key={option.value}
						selected={filters.selectedStatus === option.value}
						onClick={() => handleStatusChange(option.value)}
					>
						{option.label}
					</FilterPill>
				))}
				<span
					aria-hidden="true"
					className="mx-1 hidden h-[18px] w-px bg-hh-line sm:block"
				/>
				{hostTypeOptions.map((option) => (
					<FilterPill
						key={option.value}
						selected={filters.selectedHostType === option.value}
						onClick={() => handleHostTypeChange(option.value)}
					>
						{option.label}
					</FilterPill>
				))}
			</div>

			{eventsLoading ? (
				<LoadingSkeleton />
			) : listError && events.length === 0 ? (
				<QueryErrorState
					kicker={errorCopy.kicker}
					title={errorCopy.title}
					description={t("events.emptyState.tryAdjustFilters")}
					retryLabel={errorCopy.retry}
					onRetry={refetchListError}
				/>
			) : events.length === 0 ? (
				<EmptyState
					icon={<CalendarIcon className="h-8 w-8" />}
					title={t("events.emptyState.title")}
					description={
						filters.selectedStatus !== "active"
							? t("events.emptyState.tryAdjustFilters")
							: t("events.emptyState.noEventsYet")
					}
				/>
			) : (
				<>
					{/* 桌面：卡片栅格（值表 .grid gap 16px） */}
					<div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
						{events.map((event: Event) => (
							<EventCard key={event.id} event={event} />
						))}
					</div>
					{/* 移动：紧凑列表 */}
					<div className="flex flex-col gap-3 sm:hidden">
						{events.map((event: Event) => (
							<EventCardCompact key={event.id} event={event} />
						))}
					</div>
				</>
			)}

			{/* 往期补位：近期不足三场时给已结束场次 */}
			{showPastFallback && (
				<div className="space-y-4">
					<div className="flex items-center justify-between gap-3">
						<p className="text-sm text-hh-muted">
							{t("events.pastEventsFallback.title")}
						</p>
						<button
							type="button"
							onClick={() => handleStatusChange("completed")}
							className={cn(
								FILTER_PILL_BASE,
								"bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-none",
							)}
						>
							{t("events.pastEventsFallback.viewAll")}
						</button>
					</div>
					{pastEventsLoading ? (
						<LoadingSkeleton />
					) : (
						<>
							<div className="hidden gap-4 sm:grid sm:grid-cols-2 lg:grid-cols-3">
								{recentPastEvents.map((event: Event) => (
									<EventCard key={event.id} event={event} />
								))}
							</div>
							<div className="flex flex-col gap-3 sm:hidden">
								{recentPastEvents.map((event: Event) => (
									<EventCardCompact
										key={event.id}
										event={event}
									/>
								))}
							</div>
						</>
					)}
				</div>
			)}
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
