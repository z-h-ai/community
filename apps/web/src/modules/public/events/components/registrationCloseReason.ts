import { getRegistrationCloseReason } from "@community/lib-shared/events/registration-cutoff";

interface RegistrationStatusSource {
	status: string;
	registrationDeadline?: string | null;
	endTime: string;
}

/**
 * 页面用的报名关闭原因：
 * - "deadline"：截止时间已过
 * - "eventEnded"：活动已结束（没设截止时间，或活动状态本身就是已结束）
 * - null：仍在报名期内
 */
export function getEventRegistrationCloseReason(
	event: RegistrationStatusSource,
	now: Date | null,
): "deadline" | "eventEnded" | null {
	// 活动状态已是「已结束」时一律关闭报名
	if (event.status === "COMPLETED") return "eventEnded";
	// 客户端 mount 前没有当前时间，不做时间判断
	if (!now) return null;
	return getRegistrationCloseReason(event, now);
}
