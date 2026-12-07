import {
	HH_CARD_DASHED,
	HH_H3,
	HH_PAGE_SHELL,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@/modules/account/events/components/huahuo-events";
import { SectionCard } from "@/modules/public/events/detail/components/common/SectionCard";
import { HH_CARD } from "@/modules/public/events/detail/hh-style";
import { SubmissionReadFail } from "@/modules/public/events/submissions/SubmissionReadFail";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { createDemoReader, isDemoModeEnabled } from "@/server/demo";
import { DemoNotFoundError } from "@/server/demo/errors";
import type { DemoSeriesDetail } from "@/server/demo/types";
import type { EventSeriesDetail } from "@community/lib-shared/api/api-fetchers";
import { cn } from "@community/lib-shared/utils";
import {
	getEventSeriesDetailByIdentifier,
	getEventSeriesSummaryByIdentifier,
} from "@community/lib-server/database/prisma/queries/event-series";
import { EventSeriesSubscriptionButton } from "@community/ui/shared/EventSeriesSubscriptionButton";
import { Badge } from "@community/ui/ui/badge";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { demoSeriesDetailToEventSeriesDetail } from "../demo-view";
import { SeriesSubscriptionReadOnlyGate } from "./SeriesSubscriptionReadOnlyGate";

export const revalidate = 60;

interface EventSeriesDetailPageProps {
	params: Promise<{
		slug: string;
	}>;
}

/**
 * 订阅 CTA 作用域覆写（值表 §10.1 .btn-primary：40px 胶囊橙底白字 + 两档投影）。
 * EventSeriesSubscriptionButton（packages/ui/shared，禁改）内部 Button 固定
 * className，这里按 HH_PHONE_FIELD 的 data-slot 作用域选择器模式整卡换肤：
 * 特异性 (0,3,0) 高于共享 Button 基类/变体 (0,1,0)-(0,2,0)，不触碰共享文件。
 */
const HH_SERIES_CTA_SCOPE =
	"[&_[data-slot=button]]:h-10 [&_[data-slot=button]]:w-full [&_[data-slot=button]]:rounded-full [&_[data-slot=button]]:border-transparent [&_[data-slot=button]]:bg-none [&_[data-slot=button]]:bg-hh-primary [&_[data-slot=button]]:text-sm [&_[data-slot=button]]:font-semibold [&_[data-slot=button]]:text-hh-white [&_[data-slot=button]]:shadow-hh-primary [&_[data-slot=button]]:transition-[box-shadow,transform,opacity] [&_[data-slot=button]]:duration-200 [&_[data-slot=button]]:ease-hh [&_[data-slot=button]]:outline-none [&_[data-slot=button]]:disabled:pointer-events-auto [&_[data-slot=button]]:disabled:cursor-not-allowed [&_[data-slot=button]]:disabled:opacity-40 [&_[data-slot=button]]:disabled:shadow-none [&_[data-slot=button]:hover]:bg-hh-primary [&_[data-slot=button]:hover]:text-hh-white [&_[data-slot=button]:hover]:shadow-[var(--hh-shadow-primary-hover)] [&_[data-slot=button]:active]:scale-[0.97] [&_[data-slot=button]:focus-visible]:border-hh-orange [&_[data-slot=button]:focus-visible]:ring-[3px] [&_[data-slot=button]:focus-visible]:ring-hh-orange/15 [&_[data-slot=button]:focus-visible]:ring-offset-0 [&_[data-slot=button]:focus-visible]:shadow-none [&_[data-slot=button]_svg]:size-4 [&>p]:mt-2 [&>p]:text-xs [&>p]:text-hh-muted";

/** 系列内活动行卡（§11 .work 语言：20px 圆角 + hover 抬升） */
const HH_SERIES_EVENT_ITEM =
	"group block rounded-[20px] border border-hh-line bg-hh-surface p-4 shadow-hh outline-none transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";

function toPlainText(value: string) {
	return value
		.replace(/<[^>]*>/g, " ")
		.replace(/&nbsp;/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

function formatEventDate(value: string) {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) {
		return "时间待定";
	}
	return date.toLocaleString("zh-CN", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
	});
}

export async function generateMetadata({
	params,
}: EventSeriesDetailPageProps): Promise<Metadata> {
	const { slug } = await params;

	// DEMO_JSON 开启 → 元数据与页面共用同一 demo 投影（对齐 P081 已签收结构）；
	// 场景读取故障 → 回落默认元数据，不让 metadata 生成 500
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		demoReader = null;
	}
	if (demoReader) {
		let demoDetail: DemoSeriesDetail | null = null;
		try {
			demoDetail = demoReader.getSeries(slug);
		} catch {
			demoDetail = null;
		}
		if (!demoDetail) {
			return {
				title: "系列活动不存在",
			};
		}
		return {
			title: `${demoDetail.title} · 系列活动`,
			description:
				demoDetail.description ||
				`查看 ${demoDetail.title} 的即将开始与历史活动。`,
		};
	}

	// HH-ITER-R1-A4：SSR 直连 Prisma（self-fetch 依赖站点端口，断连会让
	// metadata 生成一并 500）；读取失败回落默认元数据。
	try {
		const series = await getEventSeriesSummaryByIdentifier(slug);
		if (!series || !series.isActive) {
			return {
				title: "系列活动不存在",
			};
		}
		return {
			title: `${series.title} · 系列活动`,
			description:
				series.description ||
				`查看 ${series.title} 的即将开始与历史活动。`,
		};
	} catch {
		return {
			title: "系列活动",
		};
	}
}

/**
 * P089 系列详情（花火形态）· 工单 IMPL-R1-05
 *
 * 视觉真值：值表 + P081 详情页已签收语言（不自造）：
 * - 页头层级（P081 EventDetailsClient 同构）：标签行（.tag hot/默认/警告）→
 *   `.h1` 30px/800/-.01em（移动 26px）→ 摘要 15px muted。
 * - 封面（P081 同构）：16:9 视区 + .card 外形（24px 圆角 + line 边 + shadow-hh）。
 * - 主办方/CTA 行（§10.2 .card.soft）：头像 + 归属文案 + 订阅主操作（橙胶囊）。
 * - 区块（B01 已签收 SectionCard 复用不改）：.card + .sec-title 语言。
 * - 系列内活动卡（§11 .work 语言）：20px 圆角行卡 + hover 抬升。
 * - 空态（§10.2 .card.dashed）：虚线容器 + 居中说明。
 * - 数据分支（工单 IMPL-R1-07）：demo-on 走 DemoReader.getSeries（reader
 *   直读，对齐 P081 已签收模式），归档系列非管理者 / 未知 slug 同真实口径
 *   notFound()；demo-off 直连 Prisma getEventSeriesDetailByIdentifier
 *   （HH-ITER-R1-A4：self-fetch 依赖站点端口不可靠，读取失败回落 read-fail）。
 */
export default async function EventSeriesDetailPage({
	params,
}: EventSeriesDetailPageProps) {
	const { slug } = await params;

	// DEMO_JSON 开启 → demo 投影；关闭 → 真实 API 路径保持原样（ISOLATE）。
	// 场景读取故障（read-fail）→ 统一状态组件（可重试），不折叠成 404。
	let demoReader: ReturnType<typeof createDemoReader> = null;
	try {
		demoReader = isDemoModeEnabled() ? createDemoReader() : null;
	} catch {
		return (
			<SubmissionReadFail
				eventId={slug}
				title="系列详情暂时读不到"
				description="数据服务没有响应。可以稍后重试，或先回系列列表。"
				backHref="/events/series"
				backLabel="返回系列列表"
			/>
		);
	}

	let detail: EventSeriesDetail | null = null;
	if (demoReader) {
		try {
			detail = demoSeriesDetailToEventSeriesDetail(
				demoReader.getSeries(slug),
			);
		} catch (error) {
			if (error instanceof DemoNotFoundError) {
				// 归档系列非管理者不可见 / 未知 identifier → 404 形态
				notFound();
			}
			return (
				<SubmissionReadFail
					eventId={slug}
					title="系列详情暂时读不到"
					description="数据服务没有响应。可以稍后重试，或先回系列列表。"
					backHref="/events/series"
					backLabel="返回系列列表"
				/>
			);
		}
	} else {
		// HH-ITER-R1-A4：SSR 直连 Prisma——原 fetchEventSeriesDetail 走
		// NEXT_PUBLIC_SITE_URL self-fetch，站点端口不符/内部回环不通时
		// ECONNREFUSED → 整页 500。归档/未知 slug 与匿名 API 同口径
		// notFound()（isActive 闸在 try 外判，不吞 notFound 的控制流标记）；
		// 库不可达回落上方 read-fail 状态组件，不再折叠成 500。
		try {
			const series = await getEventSeriesDetailByIdentifier(slug);
			detail =
				series && series.isActive
					? (series as unknown as EventSeriesDetail)
					: null;
		} catch {
			return (
				<SubmissionReadFail
					eventId={slug}
					title="系列详情暂时读不到"
					description="数据服务没有响应。可以稍后重试，或先回系列列表。"
					backHref="/events/series"
					backLabel="返回系列列表"
				/>
			);
		}
	}
	if (!detail) {
		notFound();
	}

	// demo 订阅 CTA 走只读门（405 DEMO_READ_ONLY 口径的 toast 反馈），
	// live 路径不渲染门组件，行为与视觉零变化
	const isDemoSource = demoReader !== null;

	const now = new Date();
	const events = detail.events || [];
	const upcomingEvents = events
		.filter((event) => new Date(event.startTime) >= now)
		.sort(
			(a, b) =>
				new Date(a.startTime).getTime() -
				new Date(b.startTime).getTime(),
		);
	const historyEvents = events
		.filter((event) => new Date(event.startTime) < now)
		.sort(
			(a, b) =>
				new Date(b.startTime).getTime() -
				new Date(a.startTime).getTime(),
		);
	const ownerName = detail.organization?.name || detail.organizer?.name;
	const ownerAvatar = detail.organization?.logo || detail.organizer?.image;
	const tags = detail.tags || [];
	const descriptionText =
		detail.description || "订阅这个系列，第一时间获取新的活动场次与动态。";
	const richContentText = detail.richContent
		? toPlainText(detail.richContent)
		: "";

	return (
		<div className={HH_PAGE_SHELL}>
			{/* 面包屑（§2.2 .crumb） */}
			<div className="mb-3.5">
				<Link
					href="/events/series"
					className="text-[13px] text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
				>
					返回系列列表
				</Link>
			</div>

			{/* 页头（P081 同构：标签行 → .h1 → 摘要） */}
			<div className="pb-1">
				<div className="mb-3 flex flex-wrap items-center gap-2">
					<Badge className={HH_TAG_HOT}>系列活动</Badge>
					<Badge className={HH_TAG_MUTED}>/{detail.slug}</Badge>
					{!detail.isActive ? (
						<Badge className={HH_TAG_WARN}>已归档</Badge>
					) : null}
					{tags.slice(0, 3).map((tag) => (
						<Badge key={tag} className={HH_TAG_MUTED}>
							{tag}
						</Badge>
					))}
				</div>
				<h1 className="mb-2.5 font-brand text-[26px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink lg:text-[30px]">
					{detail.title}
				</h1>
				<p className="max-w-2xl text-[15px] leading-[1.6] text-hh-muted">
					{descriptionText}
				</p>
			</div>

			{/* 封面（P081 同构：16:9 视区 + .card 外形） */}
			{detail.coverImage ? (
				<div className="mt-4 overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh">
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={detail.coverImage}
						alt={detail.title}
						className="aspect-video w-full object-cover"
					/>
				</div>
			) : null}

			{/* 主办方 + 订阅 CTA（§10.2 .card.soft） */}
			<div className="mt-4 rounded-[24px] bg-hh-fill p-4">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
					<div className="flex items-center gap-3">
						<UserAvatar
							name={ownerName || "系列活动"}
							avatarUrl={ownerAvatar}
							className="h-10 w-10 border border-hh-line bg-hh-surface"
							userId={detail.organizer?.id}
						/>
						<div>
							<p className="text-sm font-bold text-hh-ink">
								{ownerName || "社区官方"}
							</p>
							<p className="text-xs text-hh-muted">
								{detail.organization
									? "组织发起系列"
									: "个人发起系列"}
							</p>
						</div>
					</div>
					<div className={cn("w-full sm:w-72", HH_SERIES_CTA_SCOPE)}>
						{isDemoSource ? (
							<SeriesSubscriptionReadOnlyGate>
								<EventSeriesSubscriptionButton
									seriesId={detail.id}
									seriesName={detail.title}
								/>
							</SeriesSubscriptionReadOnlyGate>
						) : (
							<EventSeriesSubscriptionButton
								seriesId={detail.id}
								seriesName={detail.title}
							/>
						)}
					</div>
				</div>
			</div>

			{/* 主栏 + 侧栏（值表详情版型：minmax(0,1fr) + 320px，gap 20px） */}
			<div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
				<div className="min-w-0 space-y-5">
					<SectionCard id="intro" title="系列介绍">
						{richContentText ? (
							<p className="text-[15px] leading-[1.7] whitespace-pre-wrap text-hh-muted">
								{richContentText}
							</p>
						) : (
							<p className="text-[15px] leading-[1.6] text-hh-muted">
								暂无详细介绍
							</p>
						)}
					</SectionCard>

					<SectionCard
						id="upcoming"
						title={`即将开始 · ${upcomingEvents.length}`}
					>
						{upcomingEvents.length === 0 ? (
							<div className={HH_CARD_DASHED}>
								<p className="text-[13px] leading-[1.6] text-hh-muted">
									暂无即将开始的活动
								</p>
							</div>
						) : (
							<div className="flex flex-col gap-3">
								{upcomingEvents.map((event) => (
									<Link
										key={event.id}
										href={`/events/${event.shortId || event.id}`}
										className={HH_SERIES_EVENT_ITEM}
									>
										<h3
											className={cn(
												"line-clamp-1 text-[15px] leading-[1.4] font-bold text-hh-ink",
												HH_H3,
											)}
										>
											{event.title}
										</h3>
										<p className="mt-1.5 text-[13px] leading-[1.6] text-hh-muted">
											{formatEventDate(event.startTime)} ·{" "}
											{event.isOnline
												? "线上"
												: event.address || "线下待定"}
										</p>
										<p className="mt-2 flex items-center gap-1 text-xs text-hh-muted tabular-nums">
											报名人数{" "}
											{event._count?.registrations ?? 0}
										</p>
									</Link>
								))}
							</div>
						)}
					</SectionCard>

					<SectionCard
						id="history"
						title={`历史活动 · ${historyEvents.length}`}
					>
						{historyEvents.length === 0 ? (
							<div className={HH_CARD_DASHED}>
								<p className="text-[13px] leading-[1.6] text-hh-muted">
									暂无历史活动
								</p>
							</div>
						) : (
							<div className="flex flex-col gap-3">
								{historyEvents.map((event) => (
									<Link
										key={event.id}
										href={`/events/${event.shortId || event.id}`}
										className={HH_SERIES_EVENT_ITEM}
									>
										<h3
											className={cn(
												"line-clamp-1 text-[15px] leading-[1.4] font-bold text-hh-ink",
												HH_H3,
											)}
										>
											{event.title}
										</h3>
										<p className="mt-1.5 text-[13px] leading-[1.6] text-hh-muted">
											{formatEventDate(event.startTime)} ·{" "}
											{event.isOnline
												? "线上"
												: event.address || "线下待定"}
										</p>
										<p className="mt-2 flex items-center gap-1 text-xs text-hh-muted tabular-nums">
											报名人数{" "}
											{event._count?.registrations ?? 0}
										</p>
									</Link>
								))}
							</div>
						)}
					</SectionCard>
				</div>

				{/* 侧栏（值表 .rail：桌面 sticky top 20px） */}
				<div className="lg:sticky lg:top-5 lg:self-start">
					<div className={cn(HH_CARD, "p-6")}>
						<h2 className="mb-4 border-b border-hh-line pb-3 font-brand text-base font-bold tracking-[-0.01em] text-hh-ink">
							系列数据
						</h2>
						<dl className="flex flex-col gap-3 text-sm">
							<div className="flex items-center justify-between">
								<dt className="text-[13px] text-hh-muted">
									活动总数
								</dt>
								<dd className="font-brand text-base leading-none font-bold text-hh-ink tabular-nums">
									{events.length}
								</dd>
							</div>
							<div className="flex items-center justify-between">
								<dt className="text-[13px] text-hh-muted">
									即将开始
								</dt>
								<dd className="font-brand text-base leading-none font-bold text-hh-ink tabular-nums">
									{upcomingEvents.length}
								</dd>
							</div>
							<div className="flex items-center justify-between">
								<dt className="text-[13px] text-hh-muted">
									历史活动
								</dt>
								<dd className="font-brand text-base leading-none font-bold text-hh-ink tabular-nums">
									{historyEvents.length}
								</dd>
							</div>
						</dl>
						{tags.length > 0 ? (
							<div className="mt-4 border-t border-hh-line pt-4">
								<p className="mb-2 text-xs text-hh-muted">
									标签
								</p>
								<div className="flex flex-wrap gap-2">
									{tags.map((tag) => (
										<span
											key={tag}
											className={HH_TAG_MUTED}
										>
											{tag}
										</span>
									))}
								</div>
							</div>
						) : null}
					</div>
				</div>
			</div>
		</div>
	);
}
