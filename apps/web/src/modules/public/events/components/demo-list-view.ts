import type { DemoEventDetail, DemoEventSummary } from "@/server/demo/types";
import type { EventListItem } from "@community/lib-shared/api/api-fetchers";
import { useQuery } from "@tanstack/react-query";

/**
 * P088 demo 列表数据面 · 工单 FIX-R1-02（QA-02 FAIL-1）
 *
 * DEMO_JSON 开启时 /events 列表切到 demo 投影；DEMO_JSON 关闭时本模块不参与
 * 渲染（`loadDemoEventsList` 返回 null），列表保持真实 GET /api/events 路径，
 * 行为零变化。
 *
 * 数据口径（与 P070 `load-home-data.ts` 的「列表投影 + 详情投影补齐」一致）：
 * - `GET /api/demo/events` 列表投影（DemoEventSummary）不含主办方名称、地点与
 *   报名数，因此每条摘要再经详情投影补齐：SSR 用 `reader.getEvent`（events/
 *   page.tsx），客户端 refetch 用 `GET /api/demo/events/:id`——两条路径共用同一
 *   mapper，首屏与刷新形状一致（ISOLATE）；
 * - 报名数取公开口径 `approvedRegistrationCount`（demo 投影无 `_count`）；
 * - 详情投影不可得时退回摘要投影：保留活动本体字段与「组织主办」归属标记
 *   （hostType 客户端筛选依赖 `organization` 存在性），主办方名称/报名数留空，
 *   不伪造数值。
 *
 * 本模块同时被 server 组件（events/page.tsx）与 client 组件（EventListWithFilters）
 * 导入，只允许客户端安全依赖（react-query / fetch / 纯类型）。
 */

/** demo 源下列表视图模型：active=未结束、completed=已结束（/api/demo/events 同名 status 口径） */
export interface DemoEventsListData {
	active: EventListItem[];
	completed: EventListItem[];
}

/**
 * P088 收到的 demo 列表载荷（events/page.tsx 投影）。
 * - `ready`：投影成功，`active`/`completed` 为 SSR 初始数据；
 * - `error`：demo 场景读取故障（read-fail 场景等）→ 列表区渲染重试态，
 *   不折叠成 404 / 空白（P081/P086/P084 读取故障同口径）。
 */
export type DemoEventsListPayload =
	| ({ status: "ready" } & DemoEventsListData)
	| { status: "error" };

/** 详情投影 → P088 活动卡（EventCard/EventCardCompact 消费字段全集） */
export function demoEventDetailToCardEvent(
	detail: DemoEventDetail,
): EventListItem {
	return {
		id: detail.id,
		shortId: detail.shortId ?? undefined,
		title: detail.title,
		description: detail.description ?? detail.shortDescription ?? "",
		type: detail.type,
		status: detail.status,
		startTime: detail.startTime,
		endTime: detail.endTime,
		isOnline: detail.isOnline,
		address: detail.location ?? undefined,
		isExternalEvent: false,
		coverImage: detail.coverImage ?? undefined,
		tags: [],
		featured: false,
		viewCount: 0,
		createdAt: detail.startTime,
		organizer: {
			id: detail.organization?.id ?? detail.id,
			name: detail.organization?.name ?? "主办方",
		},
		organization: detail.organization
			? {
					id: detail.organization.id,
					name: detail.organization.name,
					slug: detail.organization.slug,
					logo: detail.organization.logo ?? undefined,
				}
			: undefined,
		_count: { registrations: detail.approvedRegistrationCount },
	};
}

/** 摘要投影兜底（详情不可得）：保留归属标记，主办方名称/报名数留空不伪造 */
export function demoEventSummaryToCardEvent(
	summary: DemoEventSummary,
): EventListItem {
	return {
		id: summary.id,
		shortId: summary.shortId ?? undefined,
		title: summary.title,
		description: summary.shortDescription ?? "",
		type: summary.type,
		status: summary.status,
		startTime: summary.startTime,
		endTime: summary.endTime,
		isOnline: false,
		isExternalEvent: false,
		coverImage: summary.coverImage ?? undefined,
		tags: [],
		featured: false,
		viewCount: 0,
		createdAt: summary.startTime,
		organizer: { id: summary.organizationId ?? summary.id, name: "" },
		organization: summary.organizationId
			? { id: summary.organizationId, name: "", slug: "" }
			: undefined,
		_count: { registrations: 0 },
	};
}

async function fetchDemoJson<T>(url: string): Promise<T> {
	const response = await fetch(url, { credentials: "include" });
	if (!response.ok) {
		throw new Error(`GET ${url} -> ${response.status}`);
	}
	const payload = (await response.json()) as { data?: T };
	return payload.data as T;
}

/**
 * demo 源列表查询：`GET /api/demo/events?status=…` + 逐场详情补齐。
 *
 * `initialData` 来自 SSR 投影（同一 reader/mapper），`staleTime: 0` 使客户端
 * 在挂载后立即用 /api/demo/* 复核一次（EventDetailsWrapper 同口径），保证
 * 「首屏投影」与「客户端查询」都走 demo 端点、零次 /api/events（FAIL-1 修复点）。
 */
export function useDemoEventsListQuery(
	status: "active" | "completed",
	options?: { enabled?: boolean; initialData?: EventListItem[] },
) {
	return useQuery<EventListItem[]>({
		queryKey: ["demo-events-list", status],
		queryFn: async () => {
			const list = await fetchDemoJson<{ events: DemoEventSummary[] }>(
				`/api/demo/events?status=${status}`,
			);
			const summaries = list.events ?? [];
			return Promise.all(
				summaries.map(async (summary): Promise<EventListItem> => {
					try {
						const detail = await fetchDemoJson<DemoEventDetail>(
							`/api/demo/events/${summary.id}`,
						);
						return demoEventDetailToCardEvent(detail);
					} catch {
						return demoEventSummaryToCardEvent(summary);
					}
				}),
			);
		},
		initialData: options?.initialData,
		enabled: options?.enabled ?? true,
		staleTime: 0,
		refetchOnWindowFocus: true,
		refetchOnReconnect: true,
	});
}
