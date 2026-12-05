/**
 * Event Registration Close Reason Tests
 *
 * 活动详情页、报名卡片和报名页共用的报名关闭判断。
 */

import { describe, expect, it } from "vitest";
import { getEventRegistrationCloseReason } from "../registrationCloseReason";

const END = new Date("2026-12-05T10:00:00Z");
const DEADLINE = new Date("2026-12-05T16:00:00Z");
const DURING_EVENT = new Date("2026-12-05T09:00:00Z");
const AFTER_EVENT_BEFORE_DEADLINE = new Date("2026-12-05T12:00:00Z");
const AFTER_DEADLINE = new Date("2026-12-05T17:00:00Z");

const buildEvent = (overrides: Record<string, unknown> = {}) => ({
	status: "PUBLISHED",
	registrationDeadline: undefined as string | undefined,
	endTime: END.toISOString(),
	...overrides,
});

describe("getEventRegistrationCloseReason", () => {
	it("keeps registration open while the event is running", () => {
		expect(
			getEventRegistrationCloseReason(buildEvent(), DURING_EVENT),
		).toBeNull();
	});

	it("keeps registration open after the event ends when the deadline is later", () => {
		const event = buildEvent({
			registrationDeadline: DEADLINE.toISOString(),
		});

		expect(
			getEventRegistrationCloseReason(event, AFTER_EVENT_BEFORE_DEADLINE),
		).toBeNull();
	});

	it("reports the deadline once it has passed", () => {
		const event = buildEvent({
			registrationDeadline: DEADLINE.toISOString(),
		});

		expect(getEventRegistrationCloseReason(event, AFTER_DEADLINE)).toBe(
			"deadline",
		);
	});

	it("reports the event end when no deadline is set and the event is over", () => {
		expect(
			getEventRegistrationCloseReason(
				buildEvent(),
				AFTER_EVENT_BEFORE_DEADLINE,
			),
		).toBe("eventEnded");
	});

	it("always treats an event marked COMPLETED as ended", () => {
		const event = buildEvent({
			status: "COMPLETED",
			registrationDeadline: DEADLINE.toISOString(),
		});

		expect(getEventRegistrationCloseReason(event, DURING_EVENT)).toBe(
			"eventEnded",
		);
	});

	it("does not judge by time before the client clock is available", () => {
		expect(getEventRegistrationCloseReason(buildEvent(), null)).toBeNull();
		expect(
			getEventRegistrationCloseReason(
				buildEvent({ registrationDeadline: END.toISOString() }),
				null,
			),
		).toBeNull();
	});
});
