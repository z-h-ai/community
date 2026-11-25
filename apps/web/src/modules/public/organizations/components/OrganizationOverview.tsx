"use client";

import { cn } from "@community/lib-shared/utils";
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

			{/* GAP-43：me.html pstats 口径——介绍卡底部 1px line 分隔，4 格横排（.num 30/800/1.1 + 12px muted 标签），移动端 gap 收窄 */}
			<div className="mt-6 flex flex-wrap gap-6 border-t border-hh-line pt-5 lg:gap-10">
				<div>
					<p className={HH_STAT_NUM}>{organization.membersCount}</p>
					<p className="mt-1 text-xs text-hh-muted">{t("members")}</p>
				</div>
				<div>
					<p className={HH_STAT_NUM}>{organization.eventsCount}</p>
					<p className="mt-1 text-xs text-hh-muted">{t("events")}</p>
				</div>
				<div>
					<p className={HH_STAT_NUM}>{organization.tags.length}</p>
					<p className="mt-1 text-xs text-hh-muted">标签</p>
				</div>
				<div className="min-w-0 max-w-[180px]">
					<p className="truncate text-sm font-semibold text-hh-ink">
						{organization.location || "未填写"}
					</p>
					<p className="mt-1 text-xs text-hh-muted">位置</p>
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
					{/* M1b（T-ORG-V31-03）：命中区 ≥44px 触控标准——py-3 撑高
						命中区（13px 文本行高 ~21px + 24px = 45px）+ 同值负 my 抵消，
						视觉密度零变化；px/-mx 给横向余量 */}
					<Link
						href={`/orgs/${organization.slug}?tab=events`}
						className="-mx-2 -my-3 inline-flex items-center rounded-full px-2 py-3 text-[13px] font-semibold text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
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
