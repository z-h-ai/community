import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";

// DEF-EVENTS-032（B3）：报名/兑换旁路投稿链与主链同口径闸。
//
// 既有旁路（DEF-EVENTS-032 根因）：
// - `POST /api/events/:eventId/register`（routes/events/registrations.ts）
// - `POST /api/events/:eventId/orders/invites/:code/redeem`（routes/events/orders.ts）
//   携带 projectId 且活动 requireProjectSubmission 时，会把既有 project 直接
//   挂成 SUBMITTED 投稿，完全不走主链投稿门
//   `POST /api/events/:id/submissions`（routes/event-projects.ts）：
//   * DEF-EVENTS-007 APPROVED-only（ensureParticipant，PENDING 不放行）
//   * DEF-EVENTS-027 endTime 硬闸（活动已结束拒绝投稿）
//   * submissionsOpen / isEventSubmissionsEnabled 双开关闸
//   旁路（尤其 orders 兑换路径）此前零闸。
//
// 本守卫在旁路创建投稿前复算主链同一组闸。语义保留「报名/兑换时携带作品」
// 快捷流（MAIN 口径：合法快捷流但闸门齐全）：任一闸不满足 → 跳过投稿创建，
// 报名/兑换主链结果不变（既有合法请求 100% 兼容），跳过原因随响应返回。

export type RegistrationSubmissionGateInput = {
	type?: string | null;
	submissionsEnabled?: boolean | null;
	requireProjectSubmission?: boolean | null;
	submissionsOpen?: boolean | null;
	endTime?: Date | string | null;
};

export type RegistrationSubmissionGateResult =
	| { allowed: true }
	| { allowed: false; reason: string };

export function evaluateRegistrationSubmissionGate(
	event: RegistrationSubmissionGateInput,
	registrationStatus: string,
): RegistrationSubmissionGateResult {
	// 闸 1：投稿能力开关（HACKATHON/requireProjectSubmission/submissionsEnabled）
	// 与主链 isEventSubmissionsEnabled 同口径。
	if (!isEventSubmissionsEnabled(event)) {
		return { allowed: false, reason: "SUBMISSIONS_DISABLED" };
	}

	// 闸 2：投稿窗口开关，与主链 `!event.submissionsOpen` 400 同口径。
	if (!event.submissionsOpen) {
		return { allowed: false, reason: "SUBMISSIONS_CLOSED" };
	}

	// 闸 3：endTime 硬闸（DEF-EVENTS-027 同口径：new Date(endTime) < now）。
	if (event.endTime && new Date(event.endTime) < new Date()) {
		return { allowed: false, reason: "EVENT_ALREADY_ENDED" };
	}

	// 闸 4：报名态 APPROVED-only（DEF-EVENTS-007 主链 ensureParticipant 同口径，
	// PENDING/WAITLISTED 等不挂投稿）。
	if (registrationStatus !== "APPROVED") {
		return { allowed: false, reason: "REGISTRATION_NOT_APPROVED" };
	}

	return { allowed: true };
}
