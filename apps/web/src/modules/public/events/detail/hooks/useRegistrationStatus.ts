"use client";
import { useEffect, useMemo, useState } from "react";
import { getEventRegistrationCloseReason } from "../../components/registrationCloseReason";

type User = { id: string } | null | undefined;

type Registration = {
	id: string;
	status: string;
	registeredAt: string;
	user: {
		id: string;
		name: string;
		image?: string;
		username?: string;
		userRoleString?: string;
		currentWorkOn?: string;
		bio?: string;
	};
};

type EventLike = {
	id: string;
	status: string;
	startTime: string;
	endTime: string;
	isExternalEvent: boolean;
	registrationDeadline?: string;
	maxAttendees?: number;
	organizer: { id: string };
	_count: { registrations: number };
	registrations?: Registration[];
};

export function useRegistrationStatus(event: EventLike, user: User) {
	// 使用 state 来存储当前时间，避免 hydration mismatch
	// 初始值设为 null，在客户端 mount 后才设置真实时间
	const [now, setNow] = useState<Date | null>(null);
	// G14-F3：详情 payload 的 registrations 只带 APPROVED/PENDING/WAITLISTED
	// （DEF-EVENTS-003 口径，避免公开泄漏被拒者 profile），被拒报名者因此
	// existingRegistration 判空、CTA 退回「立即报名」。mount 后用单查端点
	// （GET /api/events/:id/registration，无状态过滤、仅本人）补齐自己的记录。
	const [myRegistration, setMyRegistration] = useState<Registration | null>(
		null,
	);

	useEffect(() => {
		// 客户端 mount 后设置当前时间
		setNow(new Date());
	}, []);

	useEffect(() => {
		if (!user) return;
		let cancelled = false;
		fetch(`/api/events/${event.id}/registration`)
			.then((res) => (res.ok ? res.json() : null))
			.then((data) => {
				if (!cancelled && data?.success && data.data) {
					setMyRegistration({
						...data.data,
						user: { ...data.data.user, id: user.id },
					});
				}
			})
			.catch(() => {});
		return () => {
			cancelled = true;
		};
	}, [event.id, user]);

	const existingRegistration = useMemo(
		() =>
			event.registrations?.find((reg) => reg.user.id === user?.id) ??
			myRegistration,
		[event.registrations, user?.id, myRegistration],
	);

	// 双重状态判断：时间判断 + 状态判断
	// 在客户端 mount 前，只依赖 status 判断，避免 hydration mismatch
	const isEventEnded = useMemo(() => {
		const isStatusCompleted = event.status === "COMPLETED";
		// 如果 now 还没设置（SSR 或首次渲染），只用 status 判断
		if (!now) return isStatusCompleted;
		const isTimePassed = new Date(event.endTime) < now;
		return isTimePassed || isStatusCompleted;
	}, [event.endTime, event.status, now]);

	// 为了向后兼容，保留原名称但使用新逻辑
	const isEventPast = isEventEnded;

	// 报名关闭的原因："deadline" 截止时间已过，"eventEnded" 活动已结束
	const registrationCloseReason = useMemo(
		() => getEventRegistrationCloseReason(event, now),
		[event, now],
	);

	const isRegistrationClosed = registrationCloseReason !== null;

	const isEventFull = useMemo(
		() =>
			event.maxAttendees
				? event._count.registrations >= event.maxAttendees
				: false,
		[event._count.registrations, event.maxAttendees],
	);

	const canRegister = useMemo(() => {
		return (
			!event.isExternalEvent &&
			event.status === "PUBLISHED" &&
			!isRegistrationClosed &&
			!isEventFull &&
			(!existingRegistration ||
				existingRegistration.status === "CANCELLED") &&
			!!user
		);
	}, [
		event.isExternalEvent,
		event.status,
		isRegistrationClosed,
		isEventFull,
		existingRegistration,
		user,
	]);

	const getRegistrationStatusText = (t: (key: string) => string) => {
		if (!user) return t("events.loginToRegister");
		if (event.isExternalEvent) return t("events.goToExternalPlatform");
		if (existingRegistration) {
			switch (existingRegistration.status) {
				case "APPROVED":
					return t("events.youAreRegistered");
				case "PENDING":
					return t("events.registrationPending");
				case "WAITLISTED":
					return t("events.youAreWaitlisted");
				case "REJECTED":
					return t("events.registrationRejectedMessage");
				case "CANCELLED":
					return t("events.registrationCancelled");
				default:
					return t("events.registrationStatusUnknown");
			}
		}
		if (registrationCloseReason) {
			return registrationCloseReason === "deadline"
				? t("events.registrationClosed")
				: t("events.eventEnded");
		}
		if (isEventFull) return t("events.eventFull");
		if (event.status !== "PUBLISHED") return t("events.eventNotAvailable");
		return t("events.registerNow");
	};

	return {
		existingRegistration,
		isEventPast,
		isEventEnded, // 新增：明确的活动结束状态
		isRegistrationClosed,
		registrationCloseReason,
		isEventFull,
		canRegister,
		getRegistrationStatusText,
	} as const;
}
