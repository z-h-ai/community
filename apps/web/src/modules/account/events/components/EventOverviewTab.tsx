"use client";

import { HH_CARD } from "@/modules/account/events/components/huahuo-events";

import { cn } from "@community/lib-shared/utils";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Switch } from "@community/ui/ui/switch";
import { format } from "date-fns";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface EventOverviewTabProps {
	eventId: string;
	event: {
		richContent: string;
		shortDescription?: string | null;
		startTime: string;
		endTime: string;
		isOnline: boolean;
		address?: string;
		maxAttendees?: number;
		/** DEF-EVENTS-004（B2）：非 HACKATHON 投稿/投票闸门读写通道 */
		type?: string;
		submissionsEnabled?: boolean | null;
		submissionsOpen?: boolean | null;
		votingOpen?: boolean | null;
		// 接口数据异常时列表字段可能缺失或字段不全，按可空处理
		questions?: Array<{
			id: string;
			question: string;
			type?: string | null;
			required?: boolean | null;
			options?: string[] | null;
			order?: number | null;
		}> | null;
	};
	confirmedCount: number;
}

// 日期无效时显示原值而不是抛错，避免整个管理页崩溃
const formatEventTime = (value: string) => {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : format(date, "PPp");
};

/**
 * DEF-EVENTS-004（B2）：非 HACKATHON 活动的投稿/投票闸门开关卡。
 * E2E ND2-2 实证 MEETUP 创建即双闸默认关且无任何改变通道（通用 PUT 静默
 * 剥离 + /controls 类型闸双向 400）；端点放开后此处提供管理台开关 UI。
 * HACKATHON 活动走黑客松 Tab 的完整控制面，不重复渲染。
 */
function EventGatesCard({
	eventId,
	event,
}: { eventId: string; event: EventOverviewTabProps["event"] }) {
	const [gates, setGates] = useState({
		submissionsEnabled: event.submissionsEnabled === true,
		submissionsOpen: event.submissionsOpen !== false,
		votingOpen: event.votingOpen === true,
	});
	const [savingKey, setSavingKey] = useState<string | null>(null);

	// 活动数据刷新（外部 fetchEvent）后同步闸门展示值
	useEffect(() => {
		setGates({
			submissionsEnabled: event.submissionsEnabled === true,
			submissionsOpen: event.submissionsOpen !== false,
			votingOpen: event.votingOpen === true,
		});
	}, [event.submissionsEnabled, event.submissionsOpen, event.votingOpen]);

	const updateGate = async (
		key: "submissionsEnabled" | "submissionsOpen" | "votingOpen",
		value: boolean,
	) => {
		const next = { ...gates, [key]: value };
		setGates(next);
		setSavingKey(key);
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ [key]: value }),
			});
			if (!response.ok) {
				const error = await response.json().catch(() => null);
				throw new Error(error?.error || `HTTP ${response.status}`);
			}
			toast.success("闸门状态已更新");
		} catch (error) {
			setGates(gates);
			toast.error(
				error instanceof Error ? error.message : "更新失败，请重试",
			);
		} finally {
			setSavingKey(null);
		}
	};

	const gateItems: Array<{
		key: "submissionsEnabled" | "submissionsOpen" | "votingOpen";
		label: string;
		description: string;
	}> = [
		{
			key: "submissionsEnabled",
			label: "作品提交",
			description: "开启后活动开放作品提交入口与作品 Tab",
		},
		{
			key: "submissionsOpen",
			label: "投稿窗口",
			description: "关闭后参与者暂不能提交新作品",
		},
		{
			key: "votingOpen",
			label: "投票窗口",
			description: "开启后参与者可对作品投票",
		},
	];

	return (
		<Card className={cn(HH_CARD, "p-0")}>
			<CardHeader className="border-b border-hh-line px-4 py-4 md:px-6">
				<CardTitle className="text-base leading-[1.4] font-bold text-hh-ink">
					投稿与投票
				</CardTitle>
				<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
					非黑客松活动的投稿/投票闸门开关
				</CardDescription>
			</CardHeader>
			<CardContent className="space-y-3 px-4 py-6 md:px-6">
				{gateItems.map((item) => (
					<div
						key={item.key}
						className="flex items-center justify-between gap-4"
					>
						<div className="min-w-0">
							<p className="text-[15px] font-semibold text-hh-ink">
								{item.label}
							</p>
							<p className="text-[13px] leading-[1.6] text-hh-muted">
								{item.description}
							</p>
						</div>
						<Switch
							checked={gates[item.key]}
							disabled={savingKey === item.key}
							onCheckedChange={(checked) =>
								updateGate(item.key, checked)
							}
						/>
					</div>
				))}
			</CardContent>
		</Card>
	);
}

export function EventOverviewTab({
	eventId,
	event,
	confirmedCount,
}: EventOverviewTabProps) {
	const t = useTranslations("events.manage");
	const showGatesCard = event.type !== "HACKATHON";
	const questions = [...(event.questions ?? [])].sort(
		(a, b) => (a.order ?? 0) - (b.order ?? 0),
	);

	return (
		<div className="grid grid-cols-1 xl:grid-cols-2 gap-3 md:gap-6">
			<Card className={cn(HH_CARD, "p-0")}>
				<CardHeader className="border-b border-hh-line px-4 py-4 md:px-6">
					<CardTitle className="text-base leading-[1.4] font-bold text-hh-ink">
						{t("overview.eventDetails")}
					</CardTitle>
				</CardHeader>
				<CardContent className="space-y-3 px-4 py-6 md:space-y-4 md:px-6">
					<div className="grid grid-cols-1 gap-2 sm:grid-cols-2 md:gap-4">
						<div>
							<div className="text-xs font-semibold text-hh-muted">
								{t("overview.startTime")}
							</div>
							<p className="mt-1 text-sm text-hh-ink">
								{formatEventTime(event.startTime)}
							</p>
						</div>
						<div>
							<div className="text-xs font-semibold text-hh-muted">
								{t("overview.endTime")}
							</div>
							<p className="mt-1 text-sm text-hh-ink">
								{formatEventTime(event.endTime)}
							</p>
						</div>
					</div>
					<div>
						<div className="text-xs font-semibold text-hh-muted">
							{t("overview.location")}
						</div>
						<p className="mt-1 text-sm text-hh-ink">
							{event.isOnline
								? t("overview.onlineEvent")
								: event.address}
						</p>
					</div>
					{event.maxAttendees && (
						<div>
							<div className="text-xs font-semibold text-hh-muted">
								{t("overview.capacity")}
							</div>
							<p className="mt-1 text-sm text-hh-ink tabular-nums">
								{confirmedCount} / {event.maxAttendees}{" "}
								{t("overview.attendees")}
							</p>
						</div>
					)}
					<div>
						<div className="text-xs font-semibold text-hh-muted">
							{t("overview.description")}
						</div>
						<p className="mt-1 text-sm line-clamp-3 text-hh-ink">
							{event.shortDescription || "暂无描述"}
						</p>
					</div>
				</CardContent>
			</Card>

			<Card className={cn(HH_CARD, "p-0")}>
				<CardHeader className="border-b border-hh-line px-4 py-4 md:px-6">
					<CardTitle className="text-base leading-[1.4] font-bold text-hh-ink">
						{t("overview.registrationQuestions")}
					</CardTitle>
					<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
						{t("overview.questionsConfigured", {
							count: questions.length,
						})}
					</CardDescription>
				</CardHeader>
				<CardContent className="max-h-64 overflow-y-auto px-4 py-6 md:max-h-96 md:px-6">
					{questions.length === 0 ? (
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							{t("overview.noQuestionsConfigured")}
						</p>
					) : (
						<div className="space-y-2 md:space-y-3">
							{questions.map((question, index) => (
								<div
									key={question.id}
									className="rounded-[14px] border border-hh-line bg-hh-bg p-2 md:p-3"
								>
									<div className="flex items-start justify-between">
										<div className="flex-1">
											<p className="text-[15px] font-semibold text-hh-ink">
												{index + 1}. {question.question}
												{question.required && (
													<span className="ml-1 text-hh-orange-d">
														{t("overview.required")}
													</span>
												)}
											</p>
											<p className="text-[13px] leading-[1.6] text-hh-muted capitalize">
												{(question.type ?? "")
													.toLowerCase()
													.replace("_", " ")}
											</p>
											{(question.options?.length ?? 0) >
												0 && (
												<div className="mt-1 md:mt-2">
													<p className="text-[13px] leading-[1.6] text-hh-muted">
														{t("overview.options")}
													</p>
													<ul className="ml-2 text-[13px] leading-[1.6] text-hh-muted">
														{question.options?.map(
															(option, i) => (
																<li key={i}>
																	• {option}
																</li>
															),
														)}
													</ul>
												</div>
											)}
										</div>
									</div>
								</div>
							))}
						</div>
					)}
				</CardContent>
			</Card>

			{showGatesCard && (
				<EventGatesCard eventId={eventId} event={event} />
			)}
		</div>
	);
}
