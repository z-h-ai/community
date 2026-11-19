import type {
	DemoSeriesDetail,
	DemoSeriesEventSummary,
	DemoSeriesSummary,
} from "@/server/demo/types";
import type {
	EventListItem,
	EventSeriesDetail,
	EventSeriesSummary,
} from "@community/lib-shared/api/api-fetchers";

/**
 * demo 投影 → P090/P089 消费的 EventSeriesSummary / EventSeriesDetail。
 *
 * 仅系列页取数层私有（工单 IMPL-R1-07 白名单），demo-on 时由 page.tsx 在
 * RSC 侧调用（对齐 P081/P084 已签收的 reader 直读模式）；demo-off 零调用。
 * 视觉零改动：只换数据来源，页面 JSX 与真实路径共用同一份。
 *
 * 字段口径（IMPL-M-02 登记，fixtures/demo/README.md「系列投影口径」）：
 * - demo DTO 标量与真实 API 逐字段对齐，null → undefined 仅为类型对齐；
 * - EventListItem 上页面未消费的必填字段（description/type/tags/featured/
 *   viewCount 等）以中性值补位，不参与渲染，真实路径不经过本映射。
 */
export function demoSeriesSummaryToEventSeriesSummary(
	raw: DemoSeriesSummary,
): EventSeriesSummary {
	return {
		id: raw.id,
		slug: raw.slug,
		title: raw.title,
		description: raw.description ?? undefined,
		coverImage: raw.coverImage ?? undefined,
		logoImage: raw.logoImage ?? undefined,
		tags: raw.tags,
		isActive: raw.isActive,
		organizerId: raw.organizerId,
		organizationId: raw.organizationId,
		organizer: raw.organizer
			? {
					id: raw.organizer.id,
					name: raw.organizer.name,
					image: raw.organizer.image ?? undefined,
					username: raw.organizer.username ?? undefined,
				}
			: undefined,
		organization: raw.organization
			? {
					id: raw.organization.id,
					name: raw.organization.name,
					slug: raw.organization.slug,
					logo: raw.organization.logo ?? undefined,
				}
			: undefined,
		_count: {
			events: raw._count.events,
			subscriptions: raw._count.subscriptions,
		},
	};
}

/**
 * 系列内活动行（P089 即将开始/历史分组只消费 id/shortId/title/startTime/
 * isOnline/address/_count.registrations）；其余字段为 EventListItem 必填
 * 占位（demo 详情投影不含，真实路径不经此映射）。
 */
function demoSeriesEventToEventListItem(
	raw: DemoSeriesEventSummary,
): EventListItem {
	return {
		id: raw.id,
		shortId: raw.shortId ?? undefined,
		title: raw.title,
		description: "",
		type: "UNKNOWN",
		status: raw.status,
		startTime: raw.startTime,
		endTime: raw.endTime,
		isOnline: raw.isOnline,
		address: raw.address ?? undefined,
		isExternalEvent: false,
		coverImage: raw.coverImage ?? undefined,
		tags: [],
		featured: false,
		viewCount: 0,
		createdAt: raw.startTime,
		organizer: raw.organizer
			? {
					id: raw.organizer.id,
					name: raw.organizer.name,
					image: raw.organizer.image ?? undefined,
					username: raw.organizer.username ?? undefined,
				}
			: { id: raw.id, name: "主办方" },
		organization: raw.organization
			? {
					id: raw.organization.id,
					name: raw.organization.name,
					slug: raw.organization.slug,
					logo: raw.organization.logo ?? undefined,
				}
			: undefined,
		_count: {
			registrations: raw._count.registrations,
		},
	};
}

export function demoSeriesDetailToEventSeriesDetail(
	raw: DemoSeriesDetail,
): EventSeriesDetail {
	return {
		...demoSeriesSummaryToEventSeriesSummary(raw),
		richContent: raw.richContent ?? undefined,
		events: raw.events.map(demoSeriesEventToEventListItem),
	};
}
