"use client";

import { useState } from "react";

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
import { useRouter } from "next/navigation";
import { toast } from "sonner";

interface EventStatusBannerProps {
	event: {
		status: string;
	};
	/** DRAFT 态「发布活动」按钮的目标活动 id；未传时不渲染按钮（避免死按钮） */
	eventId?: string;
	/** 发布成功后的页面侧回调（如重新拉取活动数据） */
	onPublished?: () => void;
}

export function EventStatusBanner({
	event,
	eventId,
	onPublished,
}: EventStatusBannerProps) {
	const t = useTranslations("events.manage");
	const router = useRouter();
	const [isPublishing, setIsPublishing] = useState(false);

	// 快速发布：仅置状态（status-only PUT，部分更新 schema 已支持），
	// 不携带表单字段；成功后回调页面刷新数据并刷新 server 组件
	const handlePublish = async () => {
		if (!eventId || isPublishing) return;
		setIsPublishing(true);
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status: "PUBLISHED" }),
			});
			if (!response.ok) {
				const error = await response.json().catch(() => null);
				throw new Error(error?.error || `HTTP ${response.status}`);
			}
			toast.success("活动已发布");
			router.refresh();
			onPublished?.();
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "发布失败，请重试",
			);
		} finally {
			setIsPublishing(false);
		}
	};

	if (event.status === "PUBLISHED") {
		return null;
	}

	// Define status styles and icons（花火语义条：警示 warn、提示/关闭 notice、
	// 中性态 fill 底 muted，值表 §10.3/§11.1）
	const statusConfig = {
		DRAFT: {
			barClass:
				"rounded-[20px] border border-hh-warn-bg bg-hh-warn-bg text-hh-warn-text",
			iconClass: "text-hh-warn-text",
			textClass: "text-hh-warn-text",
		},
		REGISTRATION_CLOSED: {
			barClass: cn(HH_NOTICE, "rounded-[20px]"),
			iconClass: "text-hh-orange-d",
			textClass: "text-hh-orange-d",
		},
		ONGOING: {
			barClass: cn(HH_NOTICE, "rounded-[20px]"),
			iconClass: "text-hh-orange-d",
			textClass: "text-hh-orange-d",
		},
		COMPLETED: {
			barClass:
				"rounded-[20px] border border-hh-line bg-hh-fill text-hh-muted",
			iconClass: "text-hh-muted",
			textClass: "text-hh-muted",
		},
		CANCELLED: {
			barClass:
				"rounded-[20px] border border-hh-line bg-hh-fill text-hh-muted",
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
					{/* 值表 §10.3 banner：.dot 10px orange pulse 1.6s（style.css:250），ONGOING 用现场态点替代警示三角 */}
					{event.status === "ONGOING" ? (
						<>
							<style>
								{
									"@keyframes hh-status-pulse { 70% { box-shadow: 0 0 0 10px rgba(217,119,87,0) } 100% { box-shadow: 0 0 0 0 rgba(217,119,87,0) } }"
								}
							</style>
							<span
								aria-hidden="true"
								className="h-2.5 w-2.5 shrink-0 rounded-full bg-hh-orange"
								style={{
									animation: "hh-status-pulse 1.6s infinite",
									boxShadow: "0 0 0 0 rgba(217,119,87,0.6)",
								}}
							/>
						</>
					) : (
						<ExclamationTriangleIcon
							className={cn("w-5 h-5", config.iconClass)}
						/>
					)}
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
					{event.status === "DRAFT" && eventId && (
						<Button
							size="sm"
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM, "ml-auto")}
							disabled={isPublishing}
							onClick={handlePublish}
						>
							{isPublishing
								? "发布中..."
								: t("eventStatus.publishEvent")}
						</Button>
					)}
				</div>
			</CardContent>
		</Card>
	);
}
