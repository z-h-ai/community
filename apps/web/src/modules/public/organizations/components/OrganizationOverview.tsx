"use client";

import { cn } from "@community/lib-shared/utils";
import { Calendar, MapPin, Users } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import {
	HH_CARD,
	HH_CARD_DASHED,
	HH_H3,
	HH_MUTED_TEXT,
	HH_SEC_TITLE,
	HH_STAT_NUM,
	HH_TAG_MUTED,
} from "./huahuo-organizations";

interface OrganizationOverviewEvent {
	id: string;
	title: string;
	startTime: string;
	type: string;
}

interface OrganizationOverviewData {
	name: string;
	slug: string;
	summary: string | null;
	description: string | null;
	location: string | null;
	tags: string[];
	membersCount: number;
	eventsCount: number;
	events: OrganizationOverviewEvent[];
}

interface OrganizationOverviewProps {
	organization: OrganizationOverviewData;
}

/**
 * P098 overview tab · 工单 IMPL-R1-09（花火形态）
 *
 * 视觉（值表 huahuo-derived-v1.md）：介绍/标签/最近活动三块 = §10.2 `.card`
 * （24px 圆角 / 1px line / surface / shadow-hh / 内距 24px）；统计三格 =
 * `.num` 30/800/1.1 var(--en) + 12px muted 标签；标签行 = §10.5 `.tag` 默认
 * fill/muted；最近活动行 = 行卡语言（12px 圆角 / 1px line / bg 画布）；
 * 空态 = §10.2 `.card.dashed` 空态标准容器。
 * 行为零变化：数据字段消费、recentEvents 截取 3 条、链接去向全部保持。
 */
export function OrganizationOverview({
	organization,
}: OrganizationOverviewProps) {
	const t = useTranslations("organizations.public");
	const recentEvents = organization.events.slice(0, 3);

	return (
		<div className="space-y-6">
			<div className={HH_CARD}>
				<h2 className={cn(HH_SEC_TITLE, "mb-2")}>
					{organization.name}
				</h2>
				{organization.summary && (
					<p className={cn(HH_MUTED_TEXT, "mb-3")}>
						{organization.summary}
					</p>
				)}
				<p className="text-[15px] leading-[1.7] whitespace-pre-wrap text-hh-ink">
					{organization.description ||
						t("joinCommunity", { name: organization.name })}
				</p>
			</div>

			<div className="grid grid-cols-3 gap-2 sm:gap-3">
				<div className="rounded-[24px] border border-hh-line bg-hh-surface p-3 shadow-hh sm:p-4">
					<div className="flex items-center gap-1.5 text-xs text-hh-muted sm:gap-2">
						<Users className="h-3.5 w-3.5" />
						{t("members")}
					</div>
					<p className={cn(HH_STAT_NUM, "mt-1.5 sm:mt-2")}>
						{organization.membersCount}
					</p>
				</div>
				<div className="rounded-[24px] border border-hh-line bg-hh-surface p-3 shadow-hh sm:p-4">
					<div className="flex items-center gap-1.5 text-xs text-hh-muted sm:gap-2">
						<Calendar className="h-3.5 w-3.5" />
						{t("events")}
					</div>
					<p className={cn(HH_STAT_NUM, "mt-1.5 sm:mt-2")}>
						{organization.eventsCount}
					</p>
				</div>
				<div className="min-w-0 rounded-[24px] border border-hh-line bg-hh-surface p-3 shadow-hh sm:p-4">
					<div className="flex items-center gap-1.5 text-xs text-hh-muted sm:gap-2">
						<MapPin className="h-3.5 w-3.5" />
						位置
					</div>
					<p className="mt-1.5 truncate text-xs font-medium text-hh-ink sm:mt-2 sm:text-sm">
						{organization.location || "未填写"}
					</p>
				</div>
			</div>

			{organization.tags.length > 0 && (
				<div className={HH_CARD}>
					<h3 className={cn(HH_H3, "mb-3")}>标签</h3>
					<div className="flex flex-wrap gap-2">
						{organization.tags.map((tag) => (
							<span key={tag} className={HH_TAG_MUTED}>
								{tag}
							</span>
						))}
					</div>
				</div>
			)}

			<div className={HH_CARD}>
				<div className="mb-3 flex items-center justify-between gap-3">
					<h3 className={HH_H3}>最近活动</h3>
					<Link
						href={`/orgs/${organization.slug}?tab=events`}
						className="text-[13px] font-semibold text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
					>
						查看全部
					</Link>
				</div>

				{recentEvents.length === 0 ? (
					<div className={cn(HH_CARD_DASHED, "px-6 py-8")}>
						<p className="text-sm text-hh-muted">暂无活动</p>
					</div>
				) : (
					<div className="space-y-2">
						{recentEvents.map((event) => (
							<div
								key={event.id}
								className="rounded-[12px] border border-hh-line bg-hh-bg px-4 py-3"
							>
								<p className="line-clamp-1 text-sm font-semibold text-hh-ink">
									{event.title}
								</p>
								<p className="mt-1 font-brand text-xs tabular-nums text-hh-muted">
									{new Date(
										event.startTime,
									).toLocaleDateString()}
								</p>
							</div>
						))}
					</div>
				)}
			</div>
		</div>
	);
}
