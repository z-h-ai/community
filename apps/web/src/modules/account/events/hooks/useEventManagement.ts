"use client";

import type { SubmissionFormConfig } from "@/features/event-submissions/types";
import { useTranslations } from "next-intl";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

interface Event {
	id: string;
	title: string;
	richContent: string;
	type: string;
	status: string;
	startTime: string;
	endTime: string;
	isOnline: boolean;
	onlineUrl?: string;
	address?: string;
	isExternalEvent: boolean;
	externalUrl?: string;
	coverImage?: string;
	tags: string[];
	featured: boolean;
	viewCount: number;
	maxAttendees?: number;
	registrationDeadline?: string;
	requireApproval: boolean;
	requireProjectSubmission?: boolean;
	submissionsEnabled?: boolean | null;
	submissionFormConfig?: SubmissionFormConfig | null;
	createdAt: string;
	organizer: {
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
	// 接口数据异常时可能缺失，按可空处理
	questions?: Array<{
		id: string;
		question: string;
		type: string;
		required: boolean;
		options: string[];
		order: number;
	}> | null;
	volunteerRoles?: Array<{
		id: string;
		recruitCount: number;
		requireApproval: boolean;
		description?: string;
		volunteerRole: {
			id: string;
			name: string;
			description: string;
			iconUrl?: string;
			cpPoints: number;
		};
		registrations: Array<{
			id: string;
			status: "APPLIED" | "APPROVED" | "REJECTED" | "CANCELLED";
			appliedAt: string;
			approvedAt?: string;
			note?: string;
			completed: boolean;
			completedAt?: string;
			cpAwarded: boolean;
			user: {
				id: string;
				name: string;
				image?: string;
				username?: string;
				userRoleString?: string;
				currentWorkOn?: string;
			};
		}>;
	}>;
	_count: {
		registrations: number;
		checkIns?: number;
		hackathonProjects?: number;
		feedbacks?: number;
	};
}

interface Registration {
	id: string;
	status: "PENDING" | "APPROVED" | "WAITLISTED" | "REJECTED" | "CANCELLED";
	eventId: string;
	registeredAt: string;
	note?: string;
	reviewedAt?: string;
	reviewNote?: string;
	user: {
		id: string;
		name: string;
		email: string;
		image?: string;
		username?: string;
		userRole?: string;
		city?: string;
		bio?: string;
		phoneNumber?: string;
		wechatId?: string;
	};
	ticketType?: {
		id: string;
		name: string;
		description?: string;
		price?: number;
	};
	answers: Array<{
		id: string;
		answer: string;
		question: {
			id: string;
			question: string;
			type: string;
			required: boolean;
			options?: string[];
		};
	}>;
	projectSubmission?: {
		id: string;
		title: string;
		description: string;
		status: string;
		project: {
			id: string;
			title: string;
			description?: string;
			screenshots?: string[];
			stage: string;
			projectTags?: string[];
			url?: string;
		};
	} | null;
}

export function useEventManagement() {
	const params = useParams();
	const router = useRouter();
	const t = useTranslations("events.manage");
	const eventId = params.eventId as string;

	const [event, setEvent] = useState<Event | null>(null);
	const [registrations, setRegistrations] = useState<Registration[]>([]);
	const [loading, setLoading] = useState(true);
	const [registrationsLoading, setRegistrationsLoading] = useState(false);
	const [activeTab, setActiveTab] = useState("overview");
	const [statusFilter, setStatusFilter] = useState<string>("all");
	// 请求守卫：丢弃并发下迟到的过期报名列表响应（审核 refetch 与筛选/刷新竞态）
	const registrationsRequestIdRef = useRef(0);

	const safeSetRegistrations = (newRegistrations: unknown) => {
		if (Array.isArray(newRegistrations)) {
			setRegistrations(newRegistrations as Registration[]);
		} else {
			console.warn(
				"Attempted to set non-array value to registrations:",
				newRegistrations,
			);
			setRegistrations([]);
		}
	};

	const fetchEvent = async () => {
		try {
			const controller = new AbortController();
			const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

			const response = await fetch(
				`/api/events/${eventId}?_t=${Date.now()}`,
				{
					signal: controller.signal,
					cache: "no-cache",
					headers: {
						"Cache-Control": "no-cache, no-store, must-revalidate",
						Pragma: "no-cache",
						Expires: "0",
					},
				},
			);

			clearTimeout(timeoutId);

			if (response.ok) {
				const data = await response.json();
				setEvent(data.data);
			} else {
				toast.error(t("actions.fetchError"));
				router.push("/events");
			}
		} catch (error) {
			console.error("Error fetching event:", error);
			if (error instanceof Error && error.name === "AbortError") {
				toast.error(t("actions.timeout"));
			} else {
				toast.error(t("actions.fetchError"));
			}
		} finally {
			setLoading(false);
		}
	};

	const fetchRegistrations = async () => {
		// 每次拉取取新序号；响应回来时序号已过期则整体丢弃（含 loading 复位），
		// 避免并发下旧响应覆盖新状态（DEF-ADM-011 配套修复）
		const reqId = ++registrationsRequestIdRef.current;
		setRegistrationsLoading(true);
		try {
			const params = new URLSearchParams();
			const limit = Math.max(event?._count?.registrations ?? 0, 50);
			params.set("limit", limit.toString());

			const controller = new AbortController();
			const timeoutId = setTimeout(() => controller.abort(), 10000); // 10s timeout

			const response = await fetch(
				`/api/events/${eventId}/registrations?${params.toString()}`,
				{
					signal: controller.signal,
				},
			);

			clearTimeout(timeoutId);

			if (reqId !== registrationsRequestIdRef.current) return;

			if (response.ok) {
				const data = await response.json();
				safeSetRegistrations(data.data?.registrations || []);
			} else {
				console.error(
					"Failed to fetch registrations:",
					response.status,
				);
				safeSetRegistrations([]);
				toast.error(t("actions.fetchRegistrationsError"));
			}
		} catch (error) {
			if (reqId !== registrationsRequestIdRef.current) return;
			console.error("Error fetching registrations:", error);
			safeSetRegistrations([]);
			if (error instanceof Error && error.name === "AbortError") {
				toast.error(t("actions.timeout"));
			} else {
				toast.error(t("actions.fetchRegistrationsError"));
			}
		} finally {
			if (reqId === registrationsRequestIdRef.current) {
				setRegistrationsLoading(false);
			}
		}
	};

	const updateRegistrationStatus = async (
		userId: string,
		status: string,
		reviewNote?: string,
	) => {
		try {
			const response = await fetch(
				`/api/events/${eventId}/registrations/${userId}`,
				{
					method: "PUT",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ status, reviewNote }),
				},
			);

			if (response.ok) {
				toast.success(t("actions.registrationUpdateSuccess"));
				fetchRegistrations();
			} else {
				const error = await response.json();
				toast.error(error.error || t("actions.updateError"));
			}
		} catch (error) {
			console.error("Error updating registration:", error);
			toast.error(t("actions.updateError"));
		}
	};

	const cancelRegistration = async (userId: string, reason: string) => {
		try {
			const response = await fetch(
				`/api/events/${eventId}/registrations/${userId}`,
				{
					method: "DELETE",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ reason }),
				},
			);

			if (response.ok) {
				toast.success(t("actions.cancelSuccess"));
				fetchRegistrations();
			} else {
				const error = await response.json();
				toast.error(error.error || t("actions.cancelError"));
			}
		} catch (error) {
			console.error("Error cancelling registration:", error);
			toast.error(t("actions.cancelError"));
		}
	};

	const exportRegistrations = async () => {
		try {
			const params = new URLSearchParams();
			if (statusFilter !== "all") {
				params.set("status", statusFilter);
			}
			const limit = Math.max(event?._count?.registrations ?? 0, 50);
			params.set("limit", limit.toString());

			const response = await fetch(
				`/api/events/${eventId}/registrations/export?${params.toString()}`,
			);

			if (response.ok) {
				// Create and download the CSV file
				const blob = await response.blob();
				const url = window.URL.createObjectURL(blob);
				const a = document.createElement("a");

				try {
					a.style.display = "none";
					a.href = url;
					a.download = `${event?.title || "event"}-registrations-${statusFilter}.csv`;
					document.body.appendChild(a);
					a.click();
					toast.success(t("actions.exportSuccess"));
				} finally {
					// Always cleanup resources
					window.URL.revokeObjectURL(url);
					document.body.removeChild(a);
				}
			} else {
				const error = await response.json();
				toast.error(error.error || t("actions.exportError"));
			}
		} catch (error) {
			console.error("Error exporting registrations:", error);
			toast.error(t("actions.exportError"));
		}
	};

	const deleteEvent = async () => {
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "DELETE",
			});

			if (response.ok) {
				toast.success(t("actions.deleteSuccess"));
				router.push("/events");
			} else {
				const error = await response.json();
				toast.error(error.error || t("actions.deleteError"));
			}
		} catch (error) {
			console.error("Error deleting event:", error);
			toast.error(t("actions.deleteError"));
		}
	};

	const toggleRegistrationStatus = async (action: "close" | "open") => {
		try {
			const response = await fetch(
				`/api/events/status/${eventId}/registration`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({ action }),
				},
			);

			if (response.ok) {
				const result = await response.json();
				toast.success(
					result.message ||
						`报名已${action === "close" ? "关闭" : "开启"}`,
				);
				// Refresh event data to get updated status
				fetchEvent();
			} else {
				const error = await response.json();
				toast.error(
					error.error ||
						`${action === "close" ? "关闭" : "开启"}报名失败`,
				);
			}
		} catch (error) {
			console.error("Error toggling registration status:", error);
			toast.error(`${action === "close" ? "关闭" : "开启"}报名失败`);
		}
	};

	// DEF-EVENTS-006（B2）：生命周期推进——status-only PUT（服务端迁移守卫
	// 拒非法迁移），成功后刷新活动数据刷新按钮面
	const updateEventStatus = async (status: string) => {
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({ status }),
			});

			if (response.ok) {
				toast.success("活动状态已更新");
				fetchEvent();
			} else {
				const error = await response.json().catch(() => null);
				toast.error(error?.error || "更新活动状态失败");
			}
		} catch (error) {
			console.error("Error updating event status:", error);
			toast.error("更新活动状态失败");
		}
	};

	const handleQRScanSuccess = async (userId: string) => {
		try {
			const response = await fetch(`/api/events/${eventId}/checkin`, {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					eventId,
					userId,
				}),
			});

			const result = await response.json();

			if (response.ok) {
				const attendeeName =
					result.data?.user?.name || t("actions.defaultAttendeeName");
				const checkInTime = new Date().toLocaleTimeString();
				toast.success(
					t("actions.checkInSuccess", { name: attendeeName }),
					{
						description: t("actions.checkInSuccessDescription", {
							time: checkInTime,
						}),
						duration: 5000,
					},
				);
				try {
					const audio = new Audio("/sounds/success.mp3");
					audio.volume = 0.3;
					audio.play().catch(() => {
						// Ignore audio playback failures
					});
				} catch (e) {
					// Ignore audio errors
				}
			} else {
				const rawError =
					typeof result.error === "string" ? result.error : "";
				let errorMessage = rawError || t("actions.checkInFailed");
				let errorType: "error" | "warning" = "error";

				if (rawError.includes("already checked in")) {
					errorMessage = t("actions.checkInAlready");
					errorType = "warning";
				} else if (rawError.includes("not registered")) {
					errorMessage = t("actions.checkInNotRegistered");
				} else if (
					rawError.includes("not confirmed") ||
					rawError.includes("not approved")
				) {
					errorMessage = t("actions.checkInNotConfirmed");
				}

				if (errorType === "warning") {
					toast.warning(errorMessage, {
						description: t("actions.duplicateCheckInDescription"),
						duration: 4000,
					});
				} else {
					toast.error(errorMessage, {
						description: t("actions.checkInFailedDescription"),
						duration: 5000,
					});
				}
			}

			// Refresh relevant data after successful check-in
			if (activeTab === "registrations") {
				fetchRegistrations();
			}
			// Always refresh event data to update check-in counts
			fetchEvent();
		} catch (error) {
			console.error("Error checking in user:", error);
			toast.error(t("actions.checkInFailed"), {
				description: t("actions.networkErrorDescription"),
				duration: 5000,
			});
		}
	};

	useEffect(() => {
		fetchEvent();
	}, [eventId]);

	useEffect(() => {
		if (event) {
			// 全量拉取（不再按 statusFilter 服务端筛选）：概览统计卡与报名 tab
			// 共用同一数据源，筛选改为内存过滤（DEF-ADM-011）
			fetchRegistrations();
		}
	}, [event]);

	// Calculate stats（基于全量 registrations，不随筛选变化）
	const confirmedCount = (registrations || []).filter(
		(r) => r.status === "APPROVED",
	).length;
	const pendingCount = (registrations || []).filter(
		(r) => r.status === "PENDING",
	).length;

	// 展示用筛选：服务端不再收 status，改前端内存过滤
	const filteredRegistrations = useMemo(() => {
		if (!registrations) return [];
		if (statusFilter === "all") return registrations;
		return registrations.filter((r) => r.status === statusFilter);
	}, [registrations, statusFilter]);

	return {
		// State
		event,
		registrations,
		filteredRegistrations,
		loading,
		registrationsLoading,
		activeTab,
		statusFilter,
		eventId,
		confirmedCount,
		pendingCount,

		// Actions
		setActiveTab,
		setStatusFilter,
		fetchEvent,
		fetchRegistrations,
		updateRegistrationStatus,
		cancelRegistration,
		exportRegistrations,
		handleQRScanSuccess,
		deleteEvent,
		toggleRegistrationStatus,
		updateEventStatus,
	};
}
