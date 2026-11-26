"use client";

import {
	type SubmissionCta,
	stageOf,
} from "@/modules/public/events/lib/event-stage";
import { formatEventDateShort } from "@/modules/shared/lib/format-event-date";
import { cn } from "@community/lib-shared/utils";
import { Card } from "@community/ui/ui/card";
import { SettingsIcon, UploadIcon, UsersIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { GradientCover } from "./GradientCover";

/**
 * P088 活动卡（花火形态）· 工单 IMPL-R1-01 任务 4
 *
 * 视觉（值表）：卡片语言 `.gcard`（events.html:29 —— padding 0、overflow hidden、
 * 圆角 24px、海报 4:3、body `16px 18px 18px` gap 8px）；hover 升 --shadow-lg 并
 * -2px；海报上的类型标签用 `.tag ink`（ink 底白字）、精选标签用 `.tag hot` 的
 * 实底橙语言（C-05：primary=orange 只用于主行动/高亮，选中态才禁橙）；状态标签
 * 不再使用 green/blue/red 旧色板（花火无 success/error token，C-13），映射为
 * hot / tag / tag.warn 三种花火状态色。
 * 整卡唯一主链接（.stretch 语言）→ `/events/{shortId||id}`（任务 7 可达性）。
 */

export interface EventCardEvent {
	id: string;
	shortId?: string;
	title: string;
	description: string;
	/** 服务端实际返回 shortDescription/richContent，description 键运行时恒缺省 */
	shortDescription?: string;
	type: string;
	status: string;
	startTime: string;
	endTime: string;
	isOnline: boolean;
	address?: string;
	isExternalEvent: boolean;
	externalUrl?: string;
	coverImage?: string;
	photos?: Array<{
		id: string;
		imageUrl: string;
		caption?: string;
	}>;
	tags: string[];
	featured: boolean;
	viewCount: number;
	createdAt: string;
	/** 席位上限；null = 不限席（「剩 N 席」降级为不显示） */
	maxAttendees?: number | null;
	/** 报名截止时刻；null = 开放到开始 */
	registrationDeadline?: string | null;
	timezone?: string | null;
	organizer?: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	organization?: {
		id: string;
		name: string;
		slug: string;
		logo?: string;
	};
	series?: {
		id: string;
		slug: string;
		title: string;
	} | null;
	_count: {
		registrations: number;
	};
}

interface EventCardProps {
	event: EventCardEvent;
	/** Registration status badge for "my events" tab */
	registrationStatus?: string;
	/** URL to manage page for "manage" tab */
	manageUrl?: string;
	/**
	 * DEF-CROSS-02（B1）：卡片层「提交作品」直达入口。判定在调用方经
	 * event-stage.eventSubmissionCta（APPROVED + 投稿开放），传入即渲染
	 * CTA 行（z-2 压过整卡链接）；缺省不渲染，游客语义零变化。
	 * DEF-EVENTS-034（G03）：升级为 { href, labelKey }——无作品「提交作品」
	 * → /new，有作品「修改作品」→ /edit（原版卡片语义）。
	 */
	submissionCta?: SubmissionCta;
}

/** 报名状态 → 花火状态标签底色（值表 §10.5：hot/tag/tag.warn；shared badge-styles 禁改） */
const REGISTRATION_TAG_CLASS: Record<string, string> = {
	APPROVED: "bg-hh-orange-soft text-hh-orange-d",
	PENDING: "bg-hh-warn-bg text-hh-warn-text",
	WAITLISTED: "bg-hh-fill text-hh-muted",
	REJECTED: "bg-hh-fill text-hh-muted",
	CANCELLED: "bg-hh-fill text-hh-muted",
};

/**
 * DEF-EVENTS-029：报名状态徽章中文文案——对齐详情页现存中文口径
 * （useEventDetailsState.ts：PENDING=审核中 / WAITLISTED=等待中）。
 * APPROVED 用状态语义「已报名」（详情页同态 CTA 为「查看须知」动作词，
 * 不适合作徽章文案）；REJECTED/CANCELLED 对齐 zh.json 报名域语义。
 * 不引死代码组件（EventRegistrationCard 已删）文案；未收录枚举回退原值。
 */
const REGISTRATION_TAG_LABEL: Record<string, string> = {
	APPROVED: "已报名",
	PENDING: "审核中",
	WAITLISTED: "等待中",
	REJECTED: "已拒绝",
	CANCELLED: "已取消",
};

/** 报名状态徽章文案：已知枚举出中文，未知枚举回退原值（诚实显示） */
export function getRegistrationStatusLabel(status: string) {
	return REGISTRATION_TAG_LABEL[status] ?? status;
}

export function getEventTypeLabel(value: string, t: (key: string) => string) {
	const typeLabels: Record<string, string> = {
		MEETUP: t("events.types.meetup"),
		HACKATHON: t("events.types.hackathon"),
	};
	return typeLabels[value] || value;
}

/**
 * 活动状态标签（值表三种花火状态色；文案走 events.status.* 词表）
 * @returns `null` = 无需展示状态（如报名中的 PUBLISHED）
 */
export function getStatusStyle(
	status: string,
	t: (key: string) => string,
): { label: string; className: string } | null {
	const map: Record<string, { label: string; className: string }> = {
		ONGOING: {
			label: t("events.status.ongoing"),
			className: "bg-hh-orange-soft text-hh-orange-d",
		},
		REGISTRATION_CLOSED: {
			label: t("events.status.registration_closed"),
			className: "bg-hh-fill text-hh-muted",
		},
		COMPLETED: {
			label: t("events.status.completed"),
			className: "bg-hh-fill text-hh-muted",
		},
		CANCELLED: {
			label: t("events.status.cancelled"),
			className: "bg-hh-warn-bg text-hh-warn-text",
		},
	};
	return map[status] ?? null;
}

const TAG_BASE =
	"inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 阶段徽章色（值表 §10.5）：hot=报名/进行中（高亮），tag=即将开放/已结束（弱化） */
const STAGE_BADGE_CLASS = {
	hot: "bg-hh-orange-soft text-hh-orange-d",
	tag: "bg-hh-fill text-hh-muted",
} as const;

/**
 * G-17（T-EVENTS-V31-01）列表卡状态徽章 · 推导口径（登记）：
 *
 * 1. status 终态例外优先 —— getStatusStyle 的 DB 状态映射
 *    （CANCELLED/COMPLETED/ONGOING/REGISTRATION_CLOSED 为管理/运营语义）。
 * 2. 其余（PUBLISHED/DRAFT 等）按花火原型 STAGE_TAG 时间驱动口径派生
 *    （events.html:63 + app.js:133：徽章由 stageOf 决定，而非 status 字段），
 *    修复「status=PUBLISHED 但时间已结束」的漏标：
 *    - signup → 报名中（hot）
 *    - soon  → 即将开放（tag）
 *    - live  → 进行中（hot）
 *    - result → 已结束（tag）
 * 3. DRAFT 永远显示「草稿」（warn）——管理列表场景（GAP-41 后 org 管理页可见）。
 */
export function getStageBadge(
	event: Pick<
		EventCardEvent,
		| "status"
		| "startTime"
		| "endTime"
		| "registrationDeadline"
		| "maxAttendees"
		| "_count"
	>,
	t: (key: string) => string,
	now: Date = new Date(),
): { label: string; className: string } {
	if (event.status === "DRAFT") {
		return {
			label: t("events.status.draft"),
			className: "bg-hh-warn-bg text-hh-warn-text",
		};
	}
	const stage = stageOf(
		{
			status: event.status,
			startTime: event.startTime,
			endTime: event.endTime,
			registrationDeadline: event.registrationDeadline,
			maxAttendees: event.maxAttendees,
			_count: event._count,
		},
		now,
	);
	switch (stage) {
		case "signup":
			return {
				label: t("events.list.stage.signup"),
				className: STAGE_BADGE_CLASS.hot,
			};
		case "live":
			return {
				label: t("events.list.stage.live"),
				className: STAGE_BADGE_CLASS.hot,
			};
		case "soon":
			return {
				label: t("events.list.stage.soon"),
				className: STAGE_BADGE_CLASS.tag,
			};
		case "result":
			return {
				label: t("events.list.stage.result"),
				className: STAGE_BADGE_CLASS.tag,
			};
	}
}

export function EventCard({
	event,
	registrationStatus,
	manageUrl,
	submissionCta,
}: EventCardProps) {
	const t = useTranslations();
	const locale = useLocale();

	// 挂载时固定：阶段徽章在整列表渲染内自洽，避免 SSR/CSR 时间差抖动
	const [now] = useState(() => new Date());

	const coverImage = event.coverImage || event.photos?.[0]?.imageUrl;

	const venue = event.isOnline
		? t("events.onlineEvent")
		: event.address || t("events.addressTBD");

	const statusStyle =
		getStatusStyle(event.status, t) ?? getStageBadge(event, t, now);

	return (
		<Card
			className={cn(
				"group relative flex w-full cursor-pointer flex-col overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh",
				"transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg",
				"focus-within:ring-[3px] focus-within:ring-hh-primary/40",
			)}
			tabIndex={0}
			role="article"
			aria-label={`${event.title} - ${getEventTypeLabel(event.type, t)}`}
		>
			{/* 整卡唯一主链接（.stretch 语言） */}
			<Link
				href={`/events/${event.shortId || event.id}`}
				aria-label={event.title}
				className="absolute inset-0 z-[1] rounded-[24px] outline-none"
			/>

			{/* 海报（4:3，值表 .gcard） */}
			<div className="relative aspect-[4/3] overflow-hidden bg-hh-fill">
				{/* EV-2（T-EVENTS-V32-01）：封面统一走 GradientCover——无封面或加载
					失败时按活动 id hash 稳定渐变 + 首字（原型 .cover.auto 语言） */}
				<GradientCover
					id={event.id}
					title={event.title}
					coverImage={coverImage}
					alt={event.title}
					className="absolute inset-0 transition-transform duration-500 ease-hh group-hover:scale-[1.04]"
				/>
				{/* 类型标签（.tag ink） */}
				<span
					className={cn(
						TAG_BASE,
						"absolute bottom-2 left-2 z-[2] bg-hh-ink text-hh-white",
					)}
				>
					{getEventTypeLabel(event.type, t)}
				</span>
				{/* 精选标签（实底橙 = 主推高亮） */}
				{event.featured ? (
					<span
						className={cn(
							TAG_BASE,
							"absolute top-2 left-2 z-[2] bg-hh-primary text-hh-white shadow-[var(--hh-shadow-poster-feat)]",
						)}
					>
						{t("events.card.featured")}
					</span>
				) : null}
				{/* 报名状态标签（DEF-EVENTS-029：文案出中文，不再直出英文枚举） */}
				{registrationStatus ? (
					<span
						className={cn(
							TAG_BASE,
							"absolute top-2 right-2 z-[2]",
							REGISTRATION_TAG_CLASS[registrationStatus] ??
								REGISTRATION_TAG_CLASS.CANCELLED,
						)}
					>
						{getRegistrationStatusLabel(registrationStatus)}
					</span>
				) : null}
			</div>

			{/* 内容（body 16px 18px 18px） */}
			<div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
				<div className="flex items-start justify-between gap-2">
					<h3 className="line-clamp-2 text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
						{event.title}
					</h3>
					{statusStyle ? (
						<span className={cn(TAG_BASE, statusStyle.className)}>
							{statusStyle.label}
						</span>
					) : null}
				</div>

				<p className="text-[13px] text-hh-muted">
					{formatEventDateShort(event.startTime, locale)} · {venue}
				</p>

				{event.series ? (
					<span
						className={cn(
							TAG_BASE,
							"bg-hh-fill text-hh-muted self-start",
						)}
					>
						{event.series.title}
					</span>
				) : null}

				{/* Footer */}
				<div className="mt-auto flex items-center justify-between gap-2 border-t border-hh-line pt-2 text-[13px]">
					<span className="truncate text-hh-muted">
						{event.organization?.name || event.organizer?.name}
					</span>
					<span className="flex shrink-0 items-center gap-1 font-semibold text-hh-muted">
						<UsersIcon className="h-3.5 w-3.5" />
						{event._count.registrations}
					</span>
				</div>
			</div>

			{/* DEF-CROSS-02（B1）：投稿入口行（z-2 压过整卡链接；判定在调用方
				event-stage.eventSubmissionCta，与详情页 Sidebar/MobileCTA 同口径） */}
			{submissionCta ? (
				<div className="relative z-[2] border-t border-hh-line px-3 pt-2 pb-1">
					<Link
						href={submissionCta.href}
						className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-hh-orange-soft px-3.5 text-[13px] font-semibold text-hh-orange-d outline-none transition-shadow duration-200 ease-hh hover:shadow-hh focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
						onClick={(e) => e.stopPropagation()}
					>
						<UploadIcon className="h-3.5 w-3.5" />
						{t(submissionCta.labelKey)}
					</Link>
				</div>
			) : null}

			{/* 管理入口（.btn-ghost .btn-sm 语言；z-2 压过整卡链接） */}
			{manageUrl ? (
				<div className="relative z-[2] border-t border-hh-line px-3 py-2">
					<Link
						href={manageUrl}
						className="flex h-8 items-center justify-center gap-1.5 rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh outline-none transition-shadow duration-200 ease-hh hover:shadow-hh-lg focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
						onClick={(e) => e.stopPropagation()}
					>
						<SettingsIcon className="h-3.5 w-3.5" />
						{t("eventManagement.manage")}
					</Link>
				</div>
			) : null}
		</Card>
	);
}
