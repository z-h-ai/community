"use client";

import { isSubmissionDeadlinePassed } from "@/features/event-submissions/utils/submission-deadline";
import type { MouseEvent } from "react";
import { toast } from "sonner";
import type { useEventDetailsState } from "./useEventDetailsState";
import { eventKeys } from "./useEventQueries";

type State = ReturnType<typeof useEventDetailsState>;

interface EventLike {
	id: string;
	shortId?: string;
	isExternalEvent: boolean;
	externalUrl?: string;
	organizerContact?: string;
	organizer?: { email?: string };
	projectSubmissionDeadline?: string | null;
	endTime?: string | null;
}

export function useEventActions(event: EventLike, state: State) {
	const {
		t,
		user,
		loaded,
		pathname,
		router,
		searchParams,
		queryClient,
		projectSubmissions,
		existingRegistration,
		isRegistrationClosed,
		registrationCloseReason,
		isEventFull,
		canViewSuccessInfo,
		hasSubmittedFeedback,
		cancelRegistration,
		volunteerApply,
		canContactOrganizer,
		canShowFeedback,
		toggleBookmark,
		toggleLike,
		// Setters
		setShowRegistrationForm,
		setShowSuccessInfo,
		setShowQRGenerator,
		setIsContactDialogOpen,
		setIsFeedbackDialogOpen,
		setLatestRegistration,
		setActiveTab,
		setIsLoginRedirecting,
		loginRedirectTimerRef,
		tabsRef,
		// Helpers
		redirectToLogin,
		handleDataRefresh,
	} = state;

	const handleRegister = (
		openModalOrEvent?:
			| (() => void)
			| MouseEvent<HTMLButtonElement, globalThis.MouseEvent>,
	) => {
		const openModal =
			typeof openModalOrEvent === "function"
				? openModalOrEvent
				: undefined;

		const searchString = searchParams.toString();
		const targetPath = searchString
			? `${pathname}?${searchString}`
			: pathname;

		if (event.isExternalEvent && event.externalUrl) {
			window.open(event.externalUrl, "_blank", "noopener noreferrer");
			return;
		}
		if (!user) {
			if (loginRedirectTimerRef.current) {
				window.clearTimeout(loginRedirectTimerRef.current);
			}
			setIsLoginRedirecting(true);
			loginRedirectTimerRef.current = window.setTimeout(() => {
				setIsLoginRedirecting(false);
			}, 4000);
			redirectToLogin(targetPath);
			return;
		}
		if (
			existingRegistration &&
			existingRegistration.status !== "CANCELLED"
		) {
			if (existingRegistration.status === "APPROVED") {
				setShowSuccessInfo(true);
			} else {
				setShowSuccessInfo(true);
			}
			return;
		}
		if (isRegistrationClosed) {
			toast.error(
				registrationCloseReason === "deadline"
					? "报名已截止"
					: "活动已结束，无法报名",
			);
			return;
		}
		if (isEventFull) {
			toast.error("名额已满");
			return;
		}
		if (openModal) {
			openModal();
			return;
		}
		setShowRegistrationForm(true);
	};

	const handleSubmitWork = () => {
		if (!loaded) return;

		if (!user) {
			const params = new URLSearchParams(searchParams.toString());
			params.set("openRegistration", "true");
			const targetPath = params.toString()
				? `${pathname}?${params.toString()}`
				: pathname;
			redirectToLogin(targetPath);
			return;
		}

		// HH-ITER-R1-A2：报名/提交解耦——投稿不再要求报名 APPROVED，
		// 登录即可走投稿链（服务端 POST 同票已删 APPROVED 硬闸）。
		// SUBMIT-ENTRY-UNCLOSED：补 endTime 收口（与后端 DEF-EVENTS-027
		// 同口径 new Date(endTime) < now）——活动结束后入口关闭。
		if (event.endTime && new Date(event.endTime) < new Date()) {
			toast.error("活动已结束，投稿入口已关闭");
			router.push(`/events/${event.id}/submissions`);
			return;
		}

		const getSubmissionOwnerId = (submission?: any) =>
			submission?.submitter?.id ??
			submission?.user?.id ??
			submission?.submitterId ??
			submission?.userId ??
			null;
		const hasUserSubmitted = projectSubmissions
			? projectSubmissions.some(
					(submission: any) =>
						getSubmissionOwnerId(submission) === user.id,
				)
			: false;
		// DEF-EVENTS-021（B4）：投稿截止前置感知——截止已过且本人尚无作品
		// 时不再引入 create 入口（服务端 POST 会 400 "deadline has passed"，
		// 原行为是用户填完表单才失败）。已有作品仍放行列表页（查看/编辑
		// 语义，服务端对编辑链无截止闸）。
		if (!hasUserSubmitted && isSubmissionDeadlinePassed(event)) {
			toast.error("投稿截止时间已过，无法提交新作品");
			router.push(`/events/${event.id}/submissions`);
			return;
		}
		const route = hasUserSubmitted
			? `/events/${event.id}/submissions`
			: `/events/${event.id}/submissions/new`;
		router.push(route);
	};

	const handleRegistrationComplete = (registration: any) => {
		setLatestRegistration(registration);
		setShowSuccessInfo(true);
		toast.success("报名成功！");
		handleDataRefresh();
	};

	const handleShowSuccessInfo = () => {
		if (!canViewSuccessInfo) {
			toast.error(
				t("events.registrationSuccessInfo.requiresRegistration"),
			);
			return;
		}
		setShowSuccessInfo(true);
	};

	const handleCancelRegistration = () => {
		cancelRegistration(undefined, { onSuccess: handleDataRefresh });
	};

	const handleVolunteerApply = (eventVolunteerRoleId: string) => {
		if (!user) {
			const searchString = searchParams.toString();
			const targetPath = searchString
				? `${pathname}?${searchString}`
				: pathname;
			redirectToLogin(targetPath);
			return;
		}
		volunteerApply(eventVolunteerRoleId, {
			onSuccess: handleDataRefresh,
		});
	};

	const handleFeedbackSubmit = async (feedback: {
		rating: number;
		comment: string;
		suggestions: string;
		wouldRecommend: boolean;
	}) => {
		if (!user) {
			redirectToLogin();
			return;
		}

		try {
			const isUpdating = hasSubmittedFeedback;
			const method = isUpdating ? "PUT" : "POST";
			const url = `/api/events/${event.id}/feedback`;

			const response = await fetch(url, {
				method,
				headers: {
					"Content-Type": "application/json",
				},
				credentials: "include",
				body: JSON.stringify({
					rating: feedback.rating,
					comment: feedback.comment || undefined,
					suggestions: feedback.suggestions || undefined,
					wouldRecommend: feedback.wouldRecommend,
				}),
			});

			if (response.ok) {
				toast.success(isUpdating ? "反馈修改成功" : "反馈提交成功");
				queryClient.invalidateQueries({
					queryKey: eventKeys.detail(event.id),
				});
				queryClient.invalidateQueries({
					queryKey: eventKeys.userFeedback(event.id, user.id),
				});
			} else {
				const errorData = await response.json();
				toast.error(errorData.error || "反馈提交失败");
			}
		} catch (error) {
			console.error("Error submitting feedback:", error);
			toast.error("反馈提交失败，请重试");
		}
	};

	const handleBookmark = () => {
		if (!user) {
			redirectToLogin();
			return;
		}
		toggleBookmark();
	};

	const handleLike = () => {
		if (!user) {
			redirectToLogin();
			return;
		}
		toggleLike();
	};

	const handleOpenContact = () => {
		if (!canContactOrganizer) return;
		setIsContactDialogOpen(true);
	};

	const handleOpenFeedback = () => {
		if (!canShowFeedback) return;
		if (!loaded) return;

		if (!user) {
			toast.error("请先登录再提交反馈", {
				action: {
					label: "去登录",
					onClick: () => redirectToLogin(),
				},
			});
			return;
		}

		if (existingRegistration?.status !== "APPROVED") {
			toast.error("报名通过后才可提交反馈");
			return;
		}

		setIsFeedbackDialogOpen(true);
	};

	const handleViewParticipants = () => {
		if (!user) {
			redirectToLogin();
			return;
		}
		setActiveTab("participants");
		if (tabsRef.current) {
			tabsRef.current.scrollIntoView({
				behavior: "smooth",
				block: "start",
			});
		}
	};

	const handleShareCopyLink = async () => {
		const url =
			typeof window !== "undefined"
				? `${window.location.origin}/events/${event.id}`
				: `/events/${event.id}`;
		try {
			await navigator.clipboard.writeText(url);
			toast.success("链接已复制");
		} catch {
			toast.error("复制失败，请手动复制");
		}
	};

	return {
		handleRegister,
		handleSubmitWork,
		handleRegistrationComplete,
		handleShowSuccessInfo,
		handleCancelRegistration,
		handleVolunteerApply,
		handleFeedbackSubmit,
		handleBookmark,
		handleLike,
		handleOpenContact,
		handleOpenFeedback,
		handleViewParticipants,
		handleShareCopyLink,
	};
}
