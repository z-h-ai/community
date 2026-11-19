"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_HEAD,
	HH_H3,
	HH_TAG_HOT,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";

import type {
	CustomAnswers,
	FeedbackConfig,
} from "@community/lib-server/database/prisma/types/feedback";
import { cn } from "@community/lib-shared/utils";
import { Avatar, AvatarFallback, AvatarImage } from "@community/ui/ui/avatar";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Textarea } from "@community/ui/ui/textarea";
import {
	HeartIcon,
	LightBulbIcon,
	PencilIcon,
	StarIcon,
} from "@heroicons/react/24/outline";
import { StarIcon as StarIconSolid } from "@heroicons/react/24/solid";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface EventFeedback {
	id: string;
	rating: number;
	comment?: string;
	suggestions?: string;
	wouldRecommend: boolean;
	customAnswers?: CustomAnswers;
	createdAt: string;
	user: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
}

interface EventFeedbackProps {
	eventId: string;
	eventStatus: string;
	feedbackConfig?: FeedbackConfig | null;
	userRegistration?: {
		id: string;
		status: string;
		user?: {
			id: string;
		};
		// Add other registration properties as needed
	};
	isEventPast: boolean;
	adminView?: boolean; // New prop to indicate admin/organizer view
	isOrganizer?: boolean; // New prop to indicate if current user is the organizer
}

export function EventFeedback({
	eventId,
	feedbackConfig,
	userRegistration,
	isEventPast,
	adminView = false,
	isOrganizer = false,
}: EventFeedbackProps) {
	const [feedback, setFeedback] = useState<EventFeedback[]>([]);
	const [userFeedback, setUserFeedback] = useState<EventFeedback | null>(
		null,
	);
	const [loading, setLoading] = useState(true);
	const [showFeedbackForm, setShowFeedbackForm] = useState(false);
	const [isEditing, setIsEditing] = useState(false);
	const [submitting, setSubmitting] = useState(false);

	// Form state
	const [rating, setRating] = useState(0);
	const [comment, setComment] = useState("");
	const [suggestions, setSuggestions] = useState("");
	const [wouldRecommend, setWouldRecommend] = useState(false);
	const t = useTranslations("events.feedback");

	const fetchFeedback = async () => {
		try {
			const response = await fetch(`/api/events/${eventId}/feedback`, {
				credentials: "include", // 添加认证cookie
			});
			if (response.ok) {
				const data = await response.json();
				setFeedback(data.data);
			} else {
				console.log("Failed to fetch feedback (organizer only)");
			}
		} catch (error) {
			console.error("Error fetching feedback:", error);
		} finally {
			setLoading(false);
		}
	};

	// Fetch user's own feedback (separate endpoint for non-organizers)
	const fetchUserFeedback = async () => {
		if (!userRegistration) {
			return;
		}

		try {
			const response = await fetch(`/api/events/${eventId}/my-feedback`, {
				credentials: "include", // 添加认证cookie
			});
			if (response.ok) {
				const data = await response.json();
				if (data.data) {
					setUserFeedback(data.data);
					// Also add to the general feedback list if not already present (for organizers)
					setFeedback((prev) => {
						const exists = prev.some(
							(f) => f.user.id === userRegistration.user?.id,
						);
						return exists ? prev : [data.data, ...prev];
					});
				}
			}
		} catch (error) {
			console.error("Error fetching user feedback:", error);
		}
	};

	const handleSubmitFeedback = async () => {
		if (rating === 0) {
			toast.error(t("pleaseProvideRating"));
			return;
		}

		setSubmitting(true);
		try {
			const url = isEditing
				? `/api/events/${eventId}/feedback`
				: `/api/events/${eventId}/feedback`;
			const method = isEditing ? "PUT" : "POST";

			const body = {
				rating,
				comment: comment.trim() || undefined,
				suggestions: suggestions.trim() || undefined,
				wouldRecommend,
			};

			const response = await fetch(url, {
				method,
				headers: {
					"Content-Type": "application/json",
				},
				credentials: "include", // 添加认证cookie
				body: JSON.stringify(body),
			});

			if (response.ok) {
				const responseData = await response.json();
				toast.success(
					isEditing ? t("feedbackUpdated") : t("thankYouForFeedback"),
				);
				setShowFeedbackForm(false);
				setIsEditing(false);
				setRating(0);
				setComment("");
				setSuggestions("");
				setWouldRecommend(false);

				// Update the user feedback directly from response
				if (responseData.data) {
					setUserFeedback(responseData.data);
				}

				fetchFeedback(); // Refresh feedback list
				fetchUserFeedback(); // Refresh user's own feedback
			} else {
				const error = await response.json();
				toast.error(error.error || t("notifications.submitError"));
			}
		} catch (error) {
			console.error("Error submitting feedback:", error);
			toast.error(t("notifications.submitError"));
		} finally {
			setSubmitting(false);
		}
	};

	const handleEditFeedback = (userFeedback: EventFeedback) => {
		console.log("Editing feedback:", userFeedback);
		setRating(userFeedback.rating);
		setComment(userFeedback.comment || "");
		setSuggestions(userFeedback.suggestions || "");
		setWouldRecommend(userFeedback.wouldRecommend);
		setIsEditing(true);
		setShowFeedbackForm(true);
		console.log("Feedback form should now be visible");
	};

	useEffect(() => {
		// Only fetch all feedback if user is organizer or admin
		if (adminView || isOrganizer) {
			fetchFeedback();
		} else {
			// For non-organizers, just set loading to false
			setLoading(false);
		}
		// Always fetch user's own feedback
		fetchUserFeedback();
	}, [eventId, userRegistration, adminView, isOrganizer]);

	const averageRating =
		feedback.length > 0
			? feedback.reduce((sum, f) => sum + f.rating, 0) / feedback.length
			: 0;

	const recommendationRate =
		feedback.length > 0
			? (feedback.filter((f) => f.wouldRecommend).length /
					feedback.length) *
				100
			: 0;

	// User can submit feedback if they are registered and confirmed, and it's not admin view
	// Allow feedback anytime - no time restrictions
	const canSubmitFeedback =
		!adminView &&
		userRegistration &&
		userRegistration.status === "APPROVED";

	// Check if current user has already submitted feedback
	const hasSubmittedFeedback = !!userFeedback;

	if (loading) {
		return (
			<div className="space-y-6">
				<div className="animate-pulse space-y-4">
					{[...Array(3)].map((_, i) => (
						<Card key={i} className={HH_CARD}>
							<CardContent className="p-0">
								<div className="space-y-3">
									<div className="h-4 bg-hh-fill rounded w-1/4" />
									<div className="h-16 bg-hh-fill rounded" />
								</div>
							</CardContent>
						</Card>
					))}
				</div>
			</div>
		);
	}

	return (
		<div className="space-y-6">
			{/* Feedback Stats - Only show to organizers/admins */}
			{(adminView || isOrganizer) && (
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Card className={HH_CARD}>
						<CardContent className="p-0">
							<div className="flex items-center space-x-3">
								<StarIcon className="h-6 w-6 sm:h-8 sm:w-8 text-hh-orange-d flex-shrink-0" />
								<div className="min-w-0 flex-1">
									<p className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink tabular-nums">
										{averageRating.toFixed(1)}
									</p>
									<p className="text-[13px] leading-[1.6] text-hh-muted">
										{t("averageRating")}
									</p>
									<div className="flex mt-1">
										{[1, 2, 3, 4, 5].map((star) => (
											<StarIconSolid
												key={star}
												className={`h-3 w-3 sm:h-4 sm:w-4 ${
													star <= averageRating
														? "text-hh-orange-d"
														: "text-hh-fill"
												}`}
											/>
										))}
									</div>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card className={HH_CARD}>
						<CardContent className="p-0">
							<div className="flex items-center space-x-3">
								<HeartIcon className="h-6 w-6 sm:h-8 sm:w-8 text-hh-orange-d flex-shrink-0" />
								<div className="min-w-0 flex-1">
									<p className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink tabular-nums">
										{Math.round(recommendationRate)}%
									</p>
									<p className="text-[13px] leading-[1.6] text-hh-muted">
										{t("recommendationRate")}
									</p>
								</div>
							</div>
						</CardContent>
					</Card>

					<Card
						className={cn(HH_CARD, "sm:col-span-2 lg:col-span-1")}
					>
						<CardContent className="p-0">
							<div className="flex items-center space-x-3">
								<LightBulbIcon className="h-6 w-6 sm:h-8 sm:w-8 text-hh-orange-d flex-shrink-0" />
								<div className="min-w-0 flex-1">
									<p className="text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink tabular-nums">
										{feedback.length}
									</p>
									<p className="text-[13px] leading-[1.6] text-hh-muted">
										{t("totalReviews")}
									</p>
								</div>
							</div>
						</CardContent>
					</Card>
				</div>
			)}

			{/* User's Own Feedback Display */}
			{canSubmitFeedback &&
				hasSubmittedFeedback &&
				userFeedback &&
				!showFeedbackForm && (
					<Card className={HH_CARD}>
						<CardHeader className={HH_CARD_HEAD}>
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-2">
									<div className="rounded-[12px] bg-hh-fill p-2">
										<HeartIcon className="h-5 w-5 text-hh-orange-d" />
									</div>
									<div>
										<CardTitle className={HH_H3}>
											{t("yourFeedback")}
										</CardTitle>
										<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
											{t("thankYou")}
										</CardDescription>
									</div>
								</div>
								<Button
									onClick={() =>
										handleEditFeedback(userFeedback)
									}
									className={cn(
										HH_BTN_GHOST,
										HH_BTN_SM,
										"flex items-center gap-2",
									)}
								>
									<PencilIcon className="h-4 w-4" />
									{t("edit")}
								</Button>
							</div>
						</CardHeader>
						<CardContent>
							<div className="space-y-4">
								{/* User's rating */}
								<div className="flex items-center gap-2">
									<span className="text-[15px] font-semibold text-hh-ink">
										{t("rating")}
									</span>
									<div className="flex">
										{[1, 2, 3, 4, 5].map((star) => (
											<span
												key={star}
												className={`text-lg ${
													star <= userFeedback.rating
														? "text-hh-orange-d"
														: "text-hh-fill"
												}`}
											>
												★
											</span>
										))}
									</div>
									<span className="text-[13px] leading-[1.6] text-hh-muted">
										({userFeedback.rating}/5)
									</span>
								</div>

								{/* User's comment */}
								{userFeedback.comment && (
									<div>
										<span className="text-[15px] font-semibold text-hh-ink">
											{t("comment")}
										</span>
										<p className="mt-1 rounded-[14px] border border-hh-line bg-hh-bg p-3 text-[13px] leading-[1.6] text-hh-muted">
											{userFeedback.comment}
										</p>
									</div>
								)}

								{/* User's suggestions */}
								{userFeedback.suggestions && (
									<div>
										<span className="text-[15px] font-semibold text-hh-ink">
											{t("suggestions")}
										</span>
										<p className="mt-1 rounded-[14px] border border-hh-line bg-hh-fill p-3 text-[13px] leading-[1.6] text-hh-muted">
											{userFeedback.suggestions}
										</p>
									</div>
								)}

								{/* Recommendation status */}
								<div className="flex items-center gap-2">
									<span className="text-[15px] font-semibold text-hh-ink">
										{t("recommend")}
									</span>
									<Badge
										variant={
											userFeedback.wouldRecommend
												? "default"
												: "secondary"
										}
										className={
											userFeedback.wouldRecommend
												? HH_TAG_HOT
												: HH_TAG_MUTED
										}
									>
										{userFeedback.wouldRecommend
											? t("wouldRecommend")
											: t("wouldNotRecommend")}
									</Badge>
								</div>

								<div className="text-xs leading-[1.6] text-hh-muted pt-2 border-t border-hh-line">
									{t("submittedAt")}
									{new Date(
										userFeedback.createdAt,
									).toLocaleString()}
								</div>
							</div>
						</CardContent>
					</Card>
				)}

			{/* Submit Feedback Form */}
			{canSubmitFeedback && (!hasSubmittedFeedback || isEditing) && (
				<Card className={HH_CARD}>
					<CardHeader className={HH_CARD_HEAD}>
						<div className="flex items-center gap-2">
							<div className="rounded-[12px] bg-hh-fill p-2">
								<HeartIcon className="h-5 w-5 text-hh-orange-d" />
							</div>
							<div>
								<CardTitle className={HH_H3}>
									{isEditing
										? t("editYourFeedback")
										: isEventPast
											? t("shareYourExperience")
											: t("realTimeFeedback")}
								</CardTitle>
								<CardDescription className="text-[13px] leading-[1.6] text-hh-muted">
									{isEditing
										? t("updateYourFeedback")
										: isEventPast
											? t("helpUsImprove")
											: t("shareThoughts")}
								</CardDescription>
							</div>
						</div>
					</CardHeader>
					<CardContent>
						{!showFeedbackForm ? (
							<Button
								onClick={() => setShowFeedbackForm(true)}
								className={cn(
									HH_BTN_PRIMARY,
									"w-full sm:w-auto h-[46px]",
								)}
							>
								{isEventPast
									? t("leaveFeedback")
									: t("shareThoughts")}
							</Button>
						) : (
							<div className="space-y-6">
								{/* Rating */}
								<div>
									<label
										htmlFor="rating-buttons"
										className="mb-3 block text-xs font-semibold text-hh-muted"
									>
										{isEventPast
											? t("eventRatingQuestion")
											: t("currentFeelingsQuestion")}
									</label>
									<div
										id="rating-buttons"
										className="flex space-x-2"
										role="radiogroup"
										aria-labelledby="rating-label"
									>
										{[1, 2, 3, 4, 5].map((star) => (
											<button
												key={star}
												type="button"
												onClick={() => setRating(star)}
												role="radio"
												aria-checked={star === rating}
												aria-label={`评分 ${star} 星`}
												className="p-1 focus:outline-none transition-transform hover:scale-110"
											>
												<StarIconSolid
													className={`h-8 w-8 ${
														star <= rating
															? "text-hh-orange-d"
															: "text-hh-fill"
													} hover:text-hh-orange-d transition-colors`}
												/>
											</button>
										))}
									</div>
								</div>

								{/* Comment */}
								<div>
									<label
										htmlFor="comment-textarea"
										className="mb-2 block text-xs font-semibold text-hh-muted"
									>
										{isEventPast
											? t("eventThoughtsQuestion")
											: t("realTimeFeelings")}
									</label>
									<Textarea
										id="comment-textarea"
										placeholder={
											isEventPast
												? t(
														"shareExperiencePlaceholder",
													)
												: t("shareRealTimePlaceholder")
										}
										value={comment}
										onChange={(e) =>
											setComment(e.target.value)
										}
										rows={4}
										className="resize-none"
									/>
								</div>

								{/* Suggestions */}
								<div>
									<label
										htmlFor="suggestions-textarea"
										className="mb-2 block text-xs font-semibold text-hh-muted"
									>
										{t("improvementSuggestions")}
									</label>
									<Textarea
										id="suggestions-textarea"
										placeholder={t(
											"improvementPlaceholder",
										)}
										value={suggestions}
										onChange={(e) =>
											setSuggestions(e.target.value)
										}
										rows={3}
										className="resize-none"
									/>
								</div>

								{/* Recommendation - Improved interaction */}
								<div
									onClick={() =>
										setWouldRecommend(!wouldRecommend)
									}
									onKeyDown={(e) => {
										if (
											e.key === "Enter" ||
											e.key === " "
										) {
											e.preventDefault();
											setWouldRecommend(!wouldRecommend);
										}
									}}
									tabIndex={0}
									role="button"
									aria-pressed={wouldRecommend}
									className={cn(
										HH_CARD_DASHED,
										"flex cursor-pointer items-center space-x-3 p-4 text-left transition-colors duration-200 hover:border-hh-orange group",
									)}
								>
									<div className="relative">
										<input
											type="checkbox"
											id="recommend"
											checked={wouldRecommend}
											readOnly
											className="h-5 w-5 cursor-pointer rounded border-hh-line accent-hh-orange"
										/>
									</div>
									<div className="flex-1">
										<label
											htmlFor="recommend"
											className="cursor-pointer text-base font-medium text-hh-ink transition-colors group-hover:text-hh-orange-d"
										>
											{t("recommendEvent")}
										</label>
										<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
											{t("clickToRecommend")}
										</p>
									</div>
								</div>

								{/* Actions */}
								<div className="flex space-x-3 pt-2">
									<Button
										onClick={handleSubmitFeedback}
										disabled={submitting || rating === 0}
										className={cn(HH_BTN_PRIMARY, "flex-1")}
									>
										{submitting
											? isEditing
												? t("updating")
												: t("submitting")
											: isEditing
												? t("updateFeedback")
												: t("submitFeedback")}
									</Button>
									<Button
										variant="outline"
										onClick={() => {
											setShowFeedbackForm(false);
											setIsEditing(false);
											setRating(0);
											setComment("");
											setSuggestions("");
											setWouldRecommend(false);
										}}
									>
										{t("cancel")}
									</Button>
								</div>
							</div>
						)}
					</CardContent>
				</Card>
			)}

			{/* Feedback List - Only show to organizers/admins */}
			{(adminView || isOrganizer) && (
				<Card>
					<CardHeader>
						<CardTitle>
							{t("eventReviews", { count: feedback.length })}
						</CardTitle>
						<CardDescription>
							{t("participantReviews")}
						</CardDescription>
					</CardHeader>
					<CardContent>
						{feedback.length === 0 ? (
							<div className={cn(HH_CARD_DASHED, "py-12")}>
								<LightBulbIcon className="mx-auto h-12 w-12 text-hh-muted" />
								<h3 className={cn("mt-2", HH_H3)}>
									{t("noReviews")}
								</h3>
								<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
									{t("reviewsWillAppear")}
								</p>
							</div>
						) : (
							<div className="space-y-6">
								{feedback.map((review) => (
									<div
										key={review.id}
										className="border-b border-hh-line pb-6 last:border-b-0 pb-6 last:pb-0"
									>
										<div className="flex items-start space-x-3">
											<Avatar className="h-10 w-10">
												<AvatarImage
													src={review.user.image}
												/>
												<AvatarFallback>
													{review.user.name?.charAt(
														0,
													) || "U"}
												</AvatarFallback>
											</Avatar>

											<div className="flex-1">
												<div className="flex items-center space-x-2 mb-2">
													<p className="text-[15px] font-semibold text-hh-ink">
														{review.user.name}
													</p>
													<div className="flex">
														{[1, 2, 3, 4, 5].map(
															(star) => (
																<StarIconSolid
																	key={star}
																	className={`h-4 w-4 ${
																		star <=
																		review.rating
																			? "text-hh-orange-d"
																			: "text-hh-fill"
																	}`}
																/>
															),
														)}
													</div>
													{review.wouldRecommend && (
														<Badge
															variant="secondary"
															className="text-xs"
														>
															{t("recommend")}
														</Badge>
													)}
												</div>

												{review.comment && (
													<p className="mb-3 text-[13px] leading-[1.6] text-hh-muted">
														{review.comment}
													</p>
												)}

												{review.suggestions && (
													<div className="mb-3 rounded-[14px] bg-hh-fill p-3">
														<p className="mb-1 text-[13px] font-semibold text-hh-ink">
															{t(
																"improvementSuggestionsLabel",
															)}
														</p>
														<p className="text-[13px] leading-[1.6] text-hh-muted">
															{review.suggestions}
														</p>
													</div>
												)}

												{/* 自定义答案展示 */}
												{review.customAnswers &&
													feedbackConfig && (
														<div className="mt-3 space-y-2 border-t border-hh-line pt-3">
															<p className="mb-2 text-xs font-semibold text-hh-muted">
																活动问卷回答
															</p>
															{Object.entries(
																review.customAnswers,
															).map(
																([
																	questionId,
																	answer,
																]) => {
																	const question =
																		feedbackConfig.questions.find(
																			(
																				q,
																			) =>
																				q.id ===
																				questionId,
																		);
																	if (
																		!question
																	)
																		return null;

																	return (
																		<div
																			key={
																				questionId
																			}
																			className="rounded-[14px] bg-hh-fill p-2 text-sm"
																		>
																			<p className="mb-1 text-xs font-semibold text-hh-muted">
																				{
																					question.label
																				}
																			</p>
																			<p className="text-[13px] leading-[1.6] text-hh-muted">
																				{Array.isArray(
																					answer,
																				)
																					? answer.join(
																							", ",
																						)
																					: typeof answer ===
																							"boolean"
																						? answer
																							? "是"
																							: "否"
																						: String(
																								answer,
																							)}
																			</p>
																		</div>
																	);
																},
															)}
														</div>
													)}

												<p className="text-xs leading-[1.6] text-hh-muted">
													{new Date(
														review.createdAt,
													).toLocaleDateString()}
												</p>
											</div>
										</div>
									</div>
								))}
							</div>
						)}
					</CardContent>
				</Card>
			)}
		</div>
	);
}
