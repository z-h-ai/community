import { EventsTabs } from "@/modules/public/events/components/EventsTabs";
import {
	type DemoEventsListPayload,
	demoEventDetailToCardEvent,
	demoEventSummaryToCardEvent,
} from "@/modules/public/events/components/demo-list-view";
import {
	SITE_FALLBACK_OG_IMAGE,
	getSiteUrl,
} from "@/modules/public/shared/lib/og-metadata";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// 禁用缓存，确保活动列表始终展示最新数据
export const dynamic = "force-dynamic";
export const revalidate = 0;

// SEOP-3（SEO-05）：列表页补 OG（原列表页完全无 og: 标签，社交分享无预览）
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations();
	const title = t("tab_nav.events");
	const description = "发现社区活动，报名参与线上线下共创";

	return {
		title,
		description,
		openGraph: {
			title,
			description,
			url: `${getSiteUrl()}/events`,
			type: "website",
			images: [SITE_FALLBACK_OG_IMAGE],
		},
		twitter: {
			card: "summary",
			title,
			description,
			images: [SITE_FALLBACK_OG_IMAGE],
		},
	};
}

/**
 * demo 源列表投影（工单 FIX-R1-02 / QA-02 FAIL-1）。
 *
 * DEMO_JSON 开启：列表数据面切 demo 投影——`listEvents({status})` 取摘要，
 * 再逐场 `getEvent` 补齐列表投影缺失的主办方/地点/报名数（P070 load-home-data
 * 同口径，demo ID ev-lab 等与真实 ID 同一渲染路径）；投出的是 SSR 初始数据，
 * 客户端复核走 `/api/demo/*`（见 demo-list-view.ts），全程零次 /api/events。
 * DEMO_JSON 关闭：返回 null，页面保持真实 /api/events 路径（demo-off 零变化）。
 * 场景读取故障（read-fail）：返回 `status:"error"`，列表区落重试态，不进错误边界。
 */
function loadDemoEventsList(): DemoEventsListPayload | null {
	if (!isDemoModeEnabled()) return null;

	try {
		const reader = createDemoReader();
		if (!reader) return null;

		const toCardEvents = (status: "active" | "completed") =>
			reader.listEvents({ status }).events.map((summary) => {
				try {
					return demoEventDetailToCardEvent(
						reader.getEvent(summary.id),
					);
				} catch {
					return demoEventSummaryToCardEvent(summary);
				}
			});

		return {
			status: "ready",
			active: toCardEvents("active"),
			completed: toCardEvents("completed"),
		};
	} catch (error) {
		console.error("[P088] demo events list projection failed:", error);
		return { status: "error" };
	}
}

/**
 * P088 活动发现入口 · 工单 IMPL-R1-01 任务 4–5
 *
 * 版心：值表 §3 `.page` max-width 1040px 居中、桌面 padding 36px 32px、
 * 移动 12px 上距 + 16px 侧距（lg=901px，C-03）。
 */
export default async function EventsPage() {
	const session = await getSession();
	const demoEvents = loadDemoEventsList();

	return (
		<div className="mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
			<EventsTabs
				isAuthenticated={!!session?.user}
				demo={demoEvents ?? undefined}
			/>
		</div>
	);
}
