/**
 * 报名截止规则（接口与页面共用，保证两边判断一致）：
 * - 设置了报名截止时间：以它为唯一截止点，可以晚于活动开始或结束；
 * - 未设置报名截止时间：活动结束时截止。
 * 活动状态（未发布、已取消等）和名额由各入口自行判断。
 */

export interface RegistrationCutoffSource {
	registrationDeadline?: Date | string | null;
	endTime?: Date | string | null;
}

/** 报名关闭的原因 */
export type RegistrationCloseReason = "deadline" | "eventEnded";

const toDate = (value?: Date | string | null): Date | null => {
	if (value === undefined || value === null) return null;
	const date = value instanceof Date ? value : new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
};

/** 报名截止时间；无法确定时返回 null（视为不截止） */
export function getRegistrationCutoff(
	event: RegistrationCutoffSource,
): Date | null {
	return toDate(event.registrationDeadline) ?? toDate(event.endTime);
}

/** 报名关闭的原因；仍在报名期内返回 null */
export function getRegistrationCloseReason(
	event: RegistrationCutoffSource,
	now: Date = new Date(),
): RegistrationCloseReason | null {
	const cutoff = getRegistrationCutoff(event);
	if (cutoff === null || now <= cutoff) return null;
	// 设置了截止时间时只可能因为截止时间已过而关闭，否则是因为活动已结束
	return toDate(event.registrationDeadline) === null
		? "eventEnded"
		: "deadline";
}

/** 当前时间是否仍可报名（只看截止点，不含活动状态、名额等条件） */
export function isRegistrationOpen(
	event: RegistrationCutoffSource,
	now: Date = new Date(),
): boolean {
	return getRegistrationCloseReason(event, now) === null;
}
