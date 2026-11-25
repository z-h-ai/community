"use client";

import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { formatEventDateShort } from "@/modules/shared/lib/format-event-date";
import { cn } from "@community/lib-shared/utils";
import { format } from "date-fns";
import { Calendar, Eye, Users } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
	HH_CARD_DASHED,
	HH_MUTED_TEXT,
	HH_PILL,
	HH_TAB_ITEM_SELECTED,
	HH_TAB_ITEM_UNSELECTED,
} from "./huahuo-organizations";

interface Event {
	id: string;
	shortId?: string;
	title: string;
	description: string;
	shortDescription?: string | null;
	type: string;
	status: string;
	startTime: string;
	endTime: string;
	isOnline: boolean;
	address?: string;
	tags: string[];
	featured: boolean;
	viewCount: number;
	organizer: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	_count: {
		registrations: number;
	};
}

interface OrganizationEventsProps {
	organizationId: string;
	organizationSlug: string;
}

/**
 * 活动状态标签（值表 §10.5 三色口径，与已签收 B01 EventCard 同映射：
 * 花火无 green/red 色板，报名/进行中 → .tag.hot；已截止/已结束 → 默认 .tag；
 * 已取消 → .tag.warn 唯一警告色对。
 * M1a（T-ORG-V31-03）：文案对齐原型语言——英文 Open/Live/Closed/Ended/
 * Cancelled 改为与 EVENTS 已验收 EventCard/zh.json 同值的中文
 * （报名中/进行中/报名已截止/已结束/已取消）；zh.json 禁改，按派单授权
 * 直接写字符串字面量。
 */
const statusStyles: Record<string, { label: string; className: string }> = {
	PUBLISHED: {
		label: "报名中",
		className: "bg-hh-orange-soft text-hh-orange-d",
	},
	ONGOING: {
		label: "进行中",
		className: "bg-hh-orange-soft text-hh-orange-d",
	},
	REGISTRATION_CLOSED: {
		label: "报名已截止",
		className: "bg-hh-fill text-hh-muted",
	},
	COMPLETED: {
		label: "已结束",
		className: "bg-hh-fill text-hh-muted",
	},
	CANCELLED: {
		label: "已取消",
		className: "bg-hh-warn-bg text-hh-warn-text",
	},
};

/**
 * PV-ORG-011（T-ORG-V32-03 OR-4）：PUBLISHED 只是上架口径，不代表「报名中」
 * ——已过期的 PUBLISHED 活动卡仍亮橙标误导用户。卡片 chip 按时间推导：
 * end < now → 已结束；start ≤ now ≤ end → 进行中；否则按 DB status 映射。
 * 非 PUBLISHED 状态（COMPLETED/CANCELLED 等服务端口径）不参与推导。
 */
function resolveEventChip(event: {
	status: string;
	startTime: string;
	endTime: string;
}): { label: string; className: string } | undefined {
	if (event.status !== "PUBLISHED") {
		return statusStyles[event.status];
	}
	const now = Date.now();
	const start = new Date(event.startTime).getTime();
	const end = new Date(event.endTime).getTime();
	if (Number.isFinite(end) && end < now) {
		return statusStyles.COMPLETED;
	}
	if (
		Number.isFinite(start) &&
		start <= now &&
		Number.isFinite(end) &&
		now <= end
	) {
		return statusStyles.ONGOING;
	}
	return statusStyles.PUBLISHED;
}

function getEventTypeLabel(
	value: string,
	t: ReturnType<typeof useTranslations>,
) {
	const typeLabels: Record<string, string> = {
		MEETUP: t("events.types.meetup"),
		HACKATHON: t("events.types.hackathon"),
	};
	return typeLabels[value] || value;
}

const TAG_BASE =
	"inline-flex h-6 shrink-0 items-center rounded-full px-2 text-[10px] font-bold whitespace-nowrap";

/**
 * P098 events tab · 工单 IMPL-R1-09（花火形态）
 *
 * 视觉：活动行卡 = §10.2 作品卡语言（20px 圆角 / 1px line / surface /
 * shadow-hh）+ 可点卡 hover（-2px / shadow-lg）；日期块 = fill 底 + 月份
 * 10px muted var(--en) + 日 18px/800 var(--en)（.num 缩档）；精选 =
 * 实底橙主推高亮（M1a 前为 `.tag.ink` 黑档）；筛选开关 = 页签选中语言
 * （选中 ink 底白字，C-05）；空态 = §10.2 `.card.dashed`；骨架 = fill 底
 * shimmer。
 * 行为零变化：fetchEvents/toggleExpiredEvents/分页状态机与 /api/events 参数、
 * 链接去向全部保持原实现。
 */
export function OrganizationEvents({
	organizationId,
	organizationSlug,
}: OrganizationEventsProps) {
	const [events, setEvents] = useState<Event[]>([]);
	const [loading, setLoading] = useState(true);
	const [currentPage, setCurrentPage] = useState(1);
	const [totalPages, setTotalPages] = useState(1);
	const [showExpired, setShowExpired] = useState(false);
	const t = useTranslations();
	const locale = useLocale();

	const limit = 6;

	useEffect(() => {
		fetchEvents();
	}, [currentPage, showExpired, organizationId]);

	const fetchEvents = async () => {
		setLoading(true);
		try {
			const params = new URLSearchParams({
				organizationId,
				page: currentPage.toString(),
				limit: limit.toString(),
				status: "PUBLISHED",
			});

			if (showExpired) {
				params.append("showExpired", "true");
			}

			const response = await fetch(`/api/events?${params.toString()}`);
			if (response.ok) {
				const data = await response.json();
				setEvents(data.data.events || []);
				setTotalPages(Math.ceil((data.data.total || 0) / limit));
			}
		} catch (error) {
			console.error("Error fetching organization events:", error);
		} finally {
			setLoading(false);
		}
	};

	const toggleExpiredEvents = () => {
		setShowExpired(!showExpired);
		setCurrentPage(1);
	};

	const formatEventDate = (dateString: string) =>
		formatEventDateShort(dateString, locale);

	const skeletonRow = (
		<div className="rounded-[20px] border border-hh-line bg-hh-surface p-3 shadow-hh">
			<div className="flex gap-3">
				<div className="size-14 shrink-0 animate-pulse rounded-[12px] bg-hh-fill" />
				<div className="flex-1 space-y-2">
					<div className="h-4 w-3/4 animate-pulse rounded-full bg-hh-fill" />
					<div className="h-3 w-1/2 animate-pulse rounded-full bg-hh-fill" />
				</div>
			</div>
		</div>
	);

	if (loading && currentPage === 1) {
		return (
			<div className="space-y-3">
				{[1, 2, 3].map((i) => (
					<div key={i}>{skeletonRow}</div>
				))}
			</div>
		);
	}

	if (!loading && events.length === 0 && currentPage === 1 && !showExpired) {
		return (
			<div className={cn(HH_CARD_DASHED, "py-8")}>
				<Calendar className="mx-auto mb-3 h-8 w-8 text-hh-muted" />
				<p className="mb-3 text-xs text-hh-muted">暂无即将到来的活动</p>
				<button
					type="button"
					onClick={toggleExpiredEvents}
					className={cn(HH_PILL, "mx-auto")}
				>
					查看所有活动
				</button>
			</div>
		);
	}

	return (
		<div className="space-y-3">
			{/* Filter toggle（选中语言 = ink 底白字，值表 §1.3 seg/页签） */}
			<div className="mb-3 flex items-center gap-2">
				<button
					type="button"
					onClick={toggleExpiredEvents}
					className={cn(
						"inline-flex h-8 cursor-pointer items-center rounded-full px-3.5 text-[13px] font-semibold transition-colors duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
						showExpired
							? HH_TAB_ITEM_SELECTED
							: cn(
									HH_TAB_ITEM_UNSELECTED,
									"bg-hh-surface shadow-hh",
								),
					)}
				>
					{showExpired ? "仅显示未来活动" : "显示所有活动"}
				</button>
			</div>

			{/* Event list */}
			{loading ? (
				<div className="space-y-3">
					{[1, 2, 3].map((i) => (
						<div key={i}>{skeletonRow}</div>
					))}
				</div>
			) : events.length === 0 ? (
				<div className={cn(HH_CARD_DASHED, "py-8")}>
					<Calendar className="mx-auto mb-3 h-8 w-8 text-hh-muted" />
					<p className={cn(HH_MUTED_TEXT, "text-xs")}>没有找到活动</p>
				</div>
			) : (
				<div className="space-y-2">
					{events.map((event) => {
						const status = resolveEventChip(event);
						const venue = event.isOnline
							? "线上活动"
							: event.address || "地点待定";

						return (
							<Link
								key={event.id}
								href={`/events/${event.shortId || event.id}`}
								className="group block"
							>
								<div className="cursor-pointer rounded-[20px] border border-hh-line bg-hh-surface p-3 shadow-hh transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg">
									<div className="flex items-start gap-3">
										{/* Date block（fill 底 + var(--en) 数字语言） */}
										<div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-[12px] border border-hh-line bg-hh-fill">
											<span className="font-brand text-[10px] tracking-wide text-hh-muted uppercase">
												{format(
													new Date(event.startTime),
													"MMM",
												)}
											</span>
											<span className="font-brand text-lg leading-none font-extrabold text-hh-ink">
												{format(
													new Date(event.startTime),
													"d",
												)}
											</span>
										</div>

										{/* Content */}
										<div className="min-w-0 flex-1">
											<div className="mb-1 flex items-start justify-between gap-2">
												<h4 className="line-clamp-1 text-sm leading-[1.4] font-bold text-hh-ink">
													{event.title}
												</h4>
												<div className="flex shrink-0 items-center gap-1.5">
													{event.featured && (
														// M1a：精选 = 实底橙主推高亮（B01 EventCard 精选
														// 同值复写：bg-hh-primary text-hh-white；海报阴影档
														// 属海报叠层语境，行卡内不搬）
														<span
															className={cn(
																TAG_BASE,
																"bg-hh-primary text-hh-white",
															)}
														>
															精选
														</span>
													)}
													{status && (
														<span
															className={cn(
																TAG_BASE,
																status.className,
															)}
														>
															{status.label}
														</span>
													)}
												</div>
											</div>

											{/* Meta */}
											<div className="mb-1.5 font-brand text-[11px] tabular-nums text-hh-muted">
												{formatEventDate(
													event.startTime,
												)}{" "}
												· {venue}
											</div>

											{/* Footer stats */}
											<div className="flex items-center gap-3 text-[10px] text-hh-muted">
												<span className="flex items-center gap-1 font-bold">
													<Users className="h-3 w-3" />
													{event._count.registrations}
												</span>
												<span className="flex items-center gap-1">
													<Eye className="h-3 w-3" />
													{event.viewCount}
												</span>
												<span className="flex items-center gap-1">
													<UserAvatar
														name={
															event.organizer.name
														}
														avatarUrl={
															event.organizer
																.image
														}
														className="h-3.5 w-3.5"
														userId={
															event.organizer.id
														}
													/>
													<span className="max-w-[80px] truncate">
														{event.organizer.name}
													</span>
												</span>
											</div>
										</div>
									</div>
								</div>
							</Link>
						);
					})}
				</div>
			)}

			{/* Pagination（§10.4 .pill 胶囊 + disabled opacity .4） */}
			{totalPages > 1 && (
				<div className="flex items-center justify-center gap-2 pt-3">
					<button
						type="button"
						disabled={currentPage === 1}
						onClick={() => setCurrentPage(currentPage - 1)}
						className={HH_PILL}
					>
						上一页
					</button>
					<span className="font-brand text-[11px] tabular-nums text-hh-muted">
						{currentPage} / {totalPages}
					</span>
					<button
						type="button"
						disabled={currentPage === totalPages}
						onClick={() => setCurrentPage(currentPage + 1)}
						className={HH_PILL}
					>
						下一页
					</button>
				</div>
			)}
		</div>
	);
}
