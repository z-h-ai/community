"use client";

import { HH_CARD_SOFT } from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import {
	ChatBubbleLeftIcon,
	ClockIcon,
	EyeIcon,
	UsersIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";

interface EventQuickStatsProps {
	event: {
		viewCount: number;
		startTime: string;
		_count: {
			feedbacks?: number;
		};
	};
	confirmedCount: number;
	pendingCount: number;
}

export function EventQuickStats({
	event,
	confirmedCount,
	pendingCount,
}: EventQuickStatsProps) {
	const t = useTranslations("events.manage");

	const stats = [
		{
			icon: UsersIcon,
			value: confirmedCount,
			label: t("stats.confirmed"),
		},
		{
			icon: ClockIcon,
			value: pendingCount,
			label: t("stats.pending"),
		},
		{
			icon: EyeIcon,
			value: event.viewCount,
			label: t("stats.views"),
		},
		{
			icon: ChatBubbleLeftIcon,
			value: event._count?.feedbacks || 0,
			label: t("stats.feedback"),
		},
	];

	return (
		<div className={cn(HH_CARD_SOFT, "mb-4 lg:mb-6 lg:p-3")}>
			<div className="grid grid-cols-4 gap-1.5 lg:gap-3">
				{stats.map((stat) => (
					<div
						key={stat.label}
						className="flex min-w-0 flex-col items-center gap-1 rounded-[14px] bg-hh-bg px-1.5 py-2 text-center"
					>
						<stat.icon className="h-4 w-4 shrink-0 text-hh-orange-d" />
						<span className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink tabular-nums">
							{stat.value}
						</span>
						<span className="w-full truncate text-[13px] leading-tight text-hh-muted">
							{stat.label}
						</span>
					</div>
				))}
			</div>
		</div>
	);
}
