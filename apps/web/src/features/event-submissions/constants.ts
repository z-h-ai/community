import type { RegistrationStatus } from "@community/lib-shared/prisma-enums";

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

/**
 * 队伍规模硬上限。TEAM-QR-01 起由本常量单一来源（此前只在
 * routes/event-projects.ts 内私有，扫码入队的容量判定也要引用同一值）：
 * - 投稿接口 / 表单：teamMemberIds 数组长度上限（不含队长，「最多添加 10 位队员」）；
 * - 扫码入队：活动未配置 hackathonConfig 时的队伍容量（1 队长 + 队员的总人数），
 *   见 utils/team-join-policy.ts resolveTeamMaxSize。
 */
export const MAX_TEAM_MEMBERS = 10;
