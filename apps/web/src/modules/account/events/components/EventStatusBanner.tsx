"use client";

import { HH_BTN_PRIMARY } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_NOTICE,
} from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Card, CardContent } from "@community/ui/ui/card";
import { ExclamationTriangleIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";

interface EventStatusBannerProps {
	event: {
		status: string;
	};
}

export function EventStatusBanner({ event }: EventStatusBannerProps) {
	const t = useTranslations("events.manage");

	if (event.status === "PUBLISHED") {
		return null;
	}

	// Define status styles and icons（花火语义条：警示 warn、提示/关闭 notice、
	// 中性态 fill 底 muted，值表 §10.3/§11.1）
	const statusConfig = {
		DRAFT: {
			barClass:
				"rounded-[24px] border border-hh-warn-bg bg-hh-warn-bg text-hh-warn-text",
			iconClass: "text-hh-warn-text",
			textClass: "text-hh-warn-text",
		},
		REGISTRATION_CLOSED: {
			barClass: cn(HH_NOTICE, "rounded-[24px]"),
			iconClass: "text-hh-orange-d",
			textClass: "text-hh-orange-d",
		},
		ONGOING: {
			barClass: cn(HH_NOTICE, "rounded-[24px]"),
			iconClass: "text-hh-orange-d",
			textClass: "text-hh-orange-d",
		},
		COMPLETED: {
			barClass:
				"rounded-[24px] border border-hh-line bg-hh-fill text-hh-muted",
			iconClass: "text-hh-muted",
			textClass: "text-hh-muted",
		},
		CANCELLED: {
			barClass:
				"rounded-[24px] border border-hh-line bg-hh-fill text-hh-muted",
			iconClass: "text-hh-muted",
			textClass: "text-hh-muted",
		},
	};

	const config =
		statusConfig[event.status as keyof typeof statusConfig] ||
		statusConfig.DRAFT;

	return (
		<Card
			className={cn("mb-3 border md:mb-6 shadow-none", config.barClass)}
		>
			<CardContent className="p-2 md:p-4">
				<div className="flex items-center gap-2">
					<ExclamationTriangleIcon
						className={cn("w-5 h-5", config.iconClass)}
					/>
					<span
						className={cn(
							"text-[13px] leading-[1.6] font-medium",
							config.textClass,
						)}
					>
						{event.status === "REGISTRATION_CLOSED" && "报名已关闭"}
						{event.status === "DRAFT" &&
							t(`eventStatus.${event.status.toLowerCase()}`)}
						{event.status === "ONGOING" && "活动进行中"}
						{event.status === "COMPLETED" && "活动已结束"}
						{event.status === "CANCELLED" && "活动已取消"}
					</span>
					{event.status === "DRAFT" && (
						<Button
							size="sm"
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM, "ml-auto")}
						>
							{t("eventStatus.publishEvent")}
						</Button>
					)}
				</div>
			</CardContent>
		</Card>
	);
}
