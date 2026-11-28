import type { RegistrationStatus } from "@community/lib-shared/prisma-enums";
import type { SubmissionStatus } from "@prisma/client";

// DEF-EVENTS-022（B4）：报名状态全集单一事实源（对齐 Prisma RegistrationStatus
// 六值：PENDING_PAYMENT/PENDING/APPROVED/WAITLISTED/REJECTED/CANCELLED）。
// 此前主链（routes/events/registrations.ts 的 update/get zod 枚举）与
// user/registrations.ts GET 查询枚举各自手写，后者漂移缺 PENDING_PAYMENT，
// `?status=PENDING_PAYMENT` 会被 400。两处 zod 枚举统一引用本常量，
// 集合以 Prisma 枚举为准（只对齐，不放宽）。
export const REGISTRATION_STATUSES = [
	"PENDING_PAYMENT",
	"PENDING",
	"APPROVED",
	"WAITLISTED",
	"REJECTED",
	"CANCELLED",
] as const satisfies readonly RegistrationStatus[];

export const ACTIVE_REGISTRATION_STATUSES: RegistrationStatus[] = [
	"APPROVED",
	"PENDING",
];

const ACTIVE_STATUS_SET = new Set(ACTIVE_REGISTRATION_STATUSES);

export function isActiveRegistrationStatus(status?: RegistrationStatus | null) {
	if (!status) return false;
	return ACTIVE_STATUS_SET.has(status);
}

// 作品隔离（F2）：公开投稿状态集合单一事实源。活动作品「对外可见」的投稿状态由
// 这些地方共用，此前画廊（routes/event-projects.ts）自持一份常量、活动页作品集合
// 与首页作品墙各抄一份字面量，状态集一改就漂移：
// - 公开活动画廊 GET /api/events/:eventId/submissions、投票统计
// - 活动页作品集合 getEventProjectSubmissions、首页作品墙
// - 活动作品能否被直接打开 canViewProjectOutsideEvent
// REJECTED 不在其中：被审核驳回的作品不出现在画廊里，直接查看同样不放开。
export const PUBLIC_SUBMISSION_STATUSES: SubmissionStatus[] = [
	"SUBMITTED",
	"UNDER_REVIEW",
	"APPROVED",
	"AWARDED",
];
