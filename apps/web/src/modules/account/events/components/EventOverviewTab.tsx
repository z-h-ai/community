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
import { format } from "date-fns";
import { useTranslations } from "next-intl";

interface EventOverviewTabProps {
	event: {
		richContent: string;
		shortDescription?: string | null;
		startTime: string;
		endTime: string;
		isOnline: boolean;
		address?: string;
		maxAttendees?: number;
		questions: Array<{
			id: string;
			question: string;
			type: string;
			required: boolean;
			options: string[];
			order: number;
		}>;
	};
	confirmedCount: number;
}

export function EventOverviewTab({
	event,
	confirmedCount,
}: EventOverviewTabProps) {
	const t = useTranslations("events.manage");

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
								{format(new Date(event.startTime), "PPp")}
							</p>
						</div>
						<div>
							<div className="text-xs font-semibold text-hh-muted">
								{t("overview.endTime")}
							</div>
							<p className="mt-1 text-sm text-hh-ink">
								{format(new Date(event.endTime), "PPp")}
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
							count: event.questions.length,
						})}
					</CardDescription>
				</CardHeader>
				<CardContent className="max-h-64 overflow-y-auto px-4 py-6 md:max-h-96 md:px-6">
					{event.questions.length === 0 ? (
						<p className="text-[13px] leading-[1.6] text-hh-muted">
							{t("overview.noQuestionsConfigured")}
						</p>
					) : (
						<div className="space-y-2 md:space-y-3">
							{event.questions
								.sort((a, b) => a.order - b.order)
								.map((question, index) => (
									<div
										key={question.id}
										className="rounded-[14px] border border-hh-line bg-hh-bg p-2 md:p-3"
									>
										<div className="flex items-start justify-between">
											<div className="flex-1">
												<p className="text-[15px] font-semibold text-hh-ink">
													{index + 1}.{" "}
													{question.question}
													{question.required && (
														<span className="ml-1 text-hh-orange-d">
															{t(
																"overview.required",
															)}
														</span>
													)}
												</p>
												<p className="text-[13px] leading-[1.6] text-hh-muted capitalize">
													{question.type
														.toLowerCase()
														.replace("_", " ")}
												</p>
												{question.options.length >
													0 && (
													<div className="mt-1 md:mt-2">
														<p className="text-[13px] leading-[1.6] text-hh-muted">
															{t(
																"overview.options",
															)}
														</p>
														<ul className="ml-2 text-[13px] leading-[1.6] text-hh-muted">
															{question.options.map(
																(option, i) => (
																	<li key={i}>
																		•{" "}
																		{option}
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
		</div>
	);
}
