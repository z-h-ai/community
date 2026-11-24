import { describe, expect, test } from "vitest";

import { evaluateRegistrationSubmissionGate } from "../registration-submission-gate";

// DEF-EVENTS-032（B3）：报名/兑换旁路投稿链与主链投稿门同口径闸单测。
// 主链口径锚点：routes/event-projects.ts ensureParticipant（APPROVED-only，
// DEF-EVENTS-007）+ endTime 硬闸（DEF-EVENTS-027）+ submissionsOpen +
// isEventSubmissionsEnabled。

const baseEvent = {
	submissionsOpen: true,
	endTime: null,
	type: "HACKATHON",
	requireProjectSubmission: true,
	submissionsEnabled: null,
};

describe("evaluateRegistrationSubmissionGate", () => {
	test("APPROVED + 开闸 + 未结束 → 放行（快捷流保留）", () => {
		const gate = evaluateRegistrationSubmissionGate(baseEvent, "APPROVED");
		expect(gate).toEqual({ allowed: true });
	});

	test("PENDING 报名 → 拦截 REGISTRATION_NOT_APPROVED（旁路不得绕过 APPROVED-only）", () => {
		const gate = evaluateRegistrationSubmissionGate(baseEvent, "PENDING");
		expect(gate).toEqual({
			allowed: false,
			reason: "REGISTRATION_NOT_APPROVED",
		});
	});

	test("WAITLISTED / CANCELLED 报名 → 拦截", () => {
		for (const status of ["WAITLISTED", "CANCELLED", "REJECTED"]) {
			const gate = evaluateRegistrationSubmissionGate(baseEvent, status);
			expect(gate).toEqual({
				allowed: false,
				reason: "REGISTRATION_NOT_APPROVED",
			});
		}
	});

	test("endTime 已过 → 拦截 EVENT_ALREADY_ENDED（DEF-EVENTS-027 同口径）", () => {
		const ended = new Date(Date.now() - 60_000);
		const gate = evaluateRegistrationSubmissionGate(
			{ ...baseEvent, endTime: ended },
			"APPROVED",
		);
		expect(gate).toEqual({ allowed: false, reason: "EVENT_ALREADY_ENDED" });
	});

	test("endTime 未到 → 放行", () => {
		const future = new Date(Date.now() + 60_000);
		const gate = evaluateRegistrationSubmissionGate(
			{ ...baseEvent, endTime: future },
			"APPROVED",
		);
		expect(gate).toEqual({ allowed: true });
	});

	test("submissionsOpen=false → 拦截 SUBMISSIONS_CLOSED", () => {
		const gate = evaluateRegistrationSubmissionGate(
			{ ...baseEvent, submissionsOpen: false },
			"APPROVED",
		);
		expect(gate).toEqual({ allowed: false, reason: "SUBMISSIONS_CLOSED" });
	});

	test("非 HACKATHON 且无投稿能力标记 → 拦截 SUBMISSIONS_DISABLED", () => {
		const gate = evaluateRegistrationSubmissionGate(
			{
				...baseEvent,
				type: "MEETUP",
				requireProjectSubmission: false,
			},
			"APPROVED",
		);
		expect(gate).toEqual({
			allowed: false,
			reason: "SUBMISSIONS_DISABLED",
		});
	});

	test("submissionsEnabled=false 显式关闭优先于 HACKATHON 默认开 → 拦截", () => {
		const gate = evaluateRegistrationSubmissionGate(
			{ ...baseEvent, submissionsEnabled: false },
			"APPROVED",
		);
		expect(gate).toEqual({
			allowed: false,
			reason: "SUBMISSIONS_DISABLED",
		});
	});
});
