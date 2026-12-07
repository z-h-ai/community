import {
	HH_CARD_DASHED,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_INK,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import type { EventSeriesSummary } from "@community/lib-shared/api/api-fetchers";
import { cn } from "@community/lib-shared/utils";
import { listEventSeries } from "@community/lib-server/database/prisma/queries/event-series";
import type { Metadata } from "next";
import Link from "next/link";
import { demoSeriesSummaryToEventSeriesSummary } from "./demo-view";

export const revalidate = 60;

export const metadata: Metadata = {
	title: "系列活动",
	description: "浏览社区系列活动，查看即将开始与历史活动。",
};

/**
 * P090 系列列表（花火形态）· 工单 IMPL-R1-05
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（下称「值表」），
 * 壳常量/tag 三色复用 B06 已签收 huahuo-events.ts（只 import 不改）：
 * - 版心（§正文 .main/.page）：HH_PAGE_SHELL 1040px 居中；页头（§2.2 .page-head）
 *   `.h1` 30px/800/-.01em + 14px muted 副文；面包屑（§2.2 .crumb）13px muted。
 * - 卡片（§10.2 .gcard 语言）：去内距 + 24px 圆角 + 1px line + shadow-hh，
 *   封面 4:3；hover 升 shadow-hh-lg 并 -2px（可点卡 lift 按组件）。
 * - 标签（§10.5）：封面上类型标签 .tag ink；slug 用 .tag 默认（fill/muted）。
 * - 空态（§10.2 .card.dashed）：虚线容器 + 居中说明（HH_CARD_DASHED 口径）。
 * - 数据分支（工单 IMPL-R1-07）：demo-on 走 DemoReader.listSeries（reader
 *   直读，对齐 P081/P084 已签收模式），demo-off 直连 Prisma listEventSeries
 *   （HH-ITER-R1-A4：self-fetch 依赖站点端口不可靠，读取失败回落空态）；
 *   JSX 与真实路径共用同一份，视觉零改动。
 */
export default async function EventSeriesListPage() {
	// DEMO_JSON 开启 → demo 投影；关闭 → 真实 API 路径保持原样（ISOLATE）。
	// 场景读取故障（read-fail）→ 统一状态组件（可重试），不折叠成 500。
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		// eventId 仅在缺省 backHref 时使用；这里显式给回跳，传空串即可
		return (
			<SubmissionReadFail
				eventId=""
				title="系列列表暂时读不到"
				description="数据服务没有响应。可以稍后重试，或先回活动列表。"
				backHref="/events"
				backLabel="返回活动列表"
			/>
		);
	}

	let seriesList: EventSeriesSummary[] = [];
	if (demoReader) {
		try {
			// 参数对齐真实调用（limit 100、默认不含归档）：
			// 归档系列按投影口径默认不在列表（includeInactive 才可见）
			const demoList = demoReader.listSeries({ limit: 100 });
			seriesList = demoList.series.map(
				demoSeriesSummaryToEventSeriesSummary,
			);
		} catch {
			return (
				<SubmissionReadFail
					eventId=""
					title="系列列表暂时读不到"
					description="数据服务没有响应。可以稍后重试，或先回活动列表。"
					backHref="/events"
					backLabel="返回活动列表"
				/>
			);
		}
	} else {
		// HH-ITER-R1-A4：SSR 直连 Prisma——原 fetchEventSeriesList 走
		// NEXT_PUBLIC_SITE_URL self-fetch，站点端口不符/内部回环不通时
		// ECONNREFUSED → 整页 500。数据与 GET /api/event-series 同一查询
		// （listEventSeries 原样出参，匿名口径只看 isActive: true），
		// 读取失败回落下方空态卡片而非错误页。
		try {
			const result = await listEventSeries({
				page: 1,
				limit: 100,
				isActive: true,
			});
			seriesList = (result.series ?? []) as EventSeriesSummary[];
		} catch {
			seriesList = [];
		}
	}

	return (
		<div className={HH_PAGE_SHELL}>
			{/* 面包屑（§2.2 .crumb：13px muted，hover ink） */}
			<div className="mb-3.5">
				<Link
					href="/events"
					className="text-[13px] text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
				>
					返回活动列表
				</Link>
			</div>

			{/* 页头（§2.2 .page-head：.h1 + 14px muted 副文，下距 24px） */}
			<div className="mb-6">
				<h1 className={HH_PAGE_TITLE}>系列活动</h1>
				<p className={HH_PAGE_SUB}>
					订阅你关心的长期活动主题，及时获取最新场次更新。
				</p>
			</div>

			{/* 汇总行（§10.2 .card.soft + §2.2 .meta dt/dd） */}
			<div className="mb-6 rounded-[24px] bg-hh-fill px-5 py-4">
				<dl className="flex items-center gap-9">
					<div>
						<dt className="text-xs text-hh-muted">系列数</dt>
						<dd className="font-brand text-base leading-none font-bold text-hh-ink tabular-nums">
							{seriesList.length}
						</dd>
					</div>
				</dl>
			</div>

			{seriesList.length === 0 ? (
				<div className={HH_CARD_DASHED}>
					<p className="text-[13px] leading-[1.6] text-hh-muted">
						暂时还没有公开的系列活动
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
					{seriesList.map((series) => {
						const ownerName =
							series.organization?.name ||
							series.organizer?.name ||
							"社区官方";
						const ownerAvatar =
							series.organization?.logo ||
							series.organizer?.image;
						return (
							<Link
								key={series.id}
								href={`/events/series/${series.slug}`}
								aria-label={series.title}
								className={cn(
									"group relative flex w-full flex-col overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh outline-none",
									HH_CARD_INTERACTIVE,
									"focus-within:ring-[3px] focus-within:ring-hh-primary/40",
								)}
							>
								{/* 封面（§10.2 .gcard 海报 4:3；缺图走 paper 占位 + 装饰形） */}
								<div className="relative aspect-[4/3] overflow-hidden bg-hh-fill">
									{series.coverImage ? (
										// eslint-disable-next-line @next/next/no-img-element
										<img
											src={series.coverImage}
											alt={series.title}
											loading="lazy"
											className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-hh group-hover:scale-[1.04]"
										/>
									) : (
										<div className="absolute inset-0 bg-hh-paper">
											<span
												aria-hidden="true"
												className="absolute top-[-26%] right-[-14%] aspect-square w-[64%] rounded-full bg-hh-orange-soft"
											/>
										</div>
									)}
									{/* 类型标签（§10.5 .tag ink） */}
									<span
										className={cn(
											"absolute bottom-2 left-2 z-[2]",
											HH_TAG_INK,
										)}
									>
										系列
									</span>
								</div>

								{/* 内容（§10.2 .gcard body：16px 18px 18px、gap 8px） */}
								<div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
									<div className="flex items-start justify-between gap-2">
										<h2
											className={cn(
												"line-clamp-1 text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink",
												HH_H3,
											)}
										>
											{series.title}
										</h2>
										<span className={HH_TAG_MUTED}>
											/{series.slug}
										</span>
									</div>

									<p className="line-clamp-3 text-[13px] leading-[1.6] text-hh-muted">
										{series.description ||
											"点击查看该系列下的即将开始与历史活动。"}
									</p>

									{/* 主办方行（§10.2 .card.soft 行内语言） */}
									<div className="flex items-center gap-2.5 self-start rounded-[14px] bg-hh-fill p-2 pr-3">
										<UserAvatar
											name={ownerName}
											avatarUrl={ownerAvatar}
											className="h-6 w-6 border border-hh-line"
											userId={series.organizer?.id}
										/>
										<span className="max-w-[160px] truncate text-[13px] font-semibold text-hh-ink">
											{ownerName}
										</span>
										<span className="text-xs text-hh-muted">
											{series.organizationId
												? "组织系列"
												: "个人系列"}
										</span>
									</div>

									{/* 统计（§10.7 行尾 meta：13px muted） */}
									<div className="mt-auto flex items-center gap-4 border-t border-hh-line pt-2 text-[13px] text-hh-muted">
										<span className="tabular-nums">
											活动 {series._count?.events ?? 0}
										</span>
										<span className="tabular-nums">
											订阅{" "}
											{series._count?.subscriptions ?? 0}
										</span>
									</div>
								</div>
							</Link>
						);
					})}
				</div>
			)}
		</div>
	);
}
