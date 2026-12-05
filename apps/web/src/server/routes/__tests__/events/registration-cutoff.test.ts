/**
 * Registration Cutoff Tests
 *
 * 报名截止规则：设了截止时间以它为准（可以晚于活动开始或结束），否则到活动结束。
 * 服务端接口和页面共用这组判断。
 */

import {
	getRegistrationCloseReason,
	getRegistrationCutoff,
	isRegistrationOpen,
} from "@community/lib-shared/events/registration-cutoff";
import { describe, expect, it } from "vitest";

const END = new Date("2026-12-05T10:00:00Z");
const DEADLINE = new Date("2026-12-05T16:00:00Z");
const DURING_EVENT = new Date("2026-12-05T09:00:00Z");
const AFTER_EVENT_BEFORE_DEADLINE = new Date("2026-12-05T12:00:00Z");
const AFTER_DEADLINE = new Date("2026-12-05T17:00:00Z");

describe("getRegistrationCutoff", () => {
	it("uses the registration deadline when it is set", () => {
		const cutoff = getRegistrationCutoff({
			registrationDeadline: DEADLINE,
			endTime: END,
		});

		expect(cutoff?.getTime()).toBe(DEADLINE.getTime());
	});

	it("falls back to the event end time when no deadline is set", () => {
		expect(getRegistrationCutoff({ endTime: END })?.getTime()).toBe(
			END.getTime(),
		);
		expect(
			getRegistrationCutoff({
				registrationDeadline: null,
				endTime: END,
			})?.getTime(),
		).toBe(END.getTime());
	});

	it("accepts serialized date strings from the API", () => {
		const cutoff = getRegistrationCutoff({
			registrationDeadline: DEADLINE.toISOString(),
			endTime: END.toISOString(),
		});

		expect(cutoff?.getTime()).toBe(DEADLINE.getTime());
	});

	it("returns null when no usable time is available", () => {
		expect(getRegistrationCutoff({})).toBeNull();
		expect(getRegistrationCutoff({ endTime: "not-a-date" })).toBeNull();
	});
});

describe("isRegistrationOpen", () => {
	it("keeps registration open after the event ends when the deadline is later", () => {
		expect(
			isRegistrationOpen(
				{ registrationDeadline: DEADLINE, endTime: END },
				AFTER_EVENT_BEFORE_DEADLINE,
			),
		).toBe(true);
	});

	it("closes registration once the deadline has passed", () => {
		expect(
			isRegistrationOpen(
				{ registrationDeadline: DEADLINE, endTime: END },
				AFTER_DEADLINE,
			),
		).toBe(false);
	});

	it("closes registration at the event end when no deadline is set", () => {
		expect(isRegistrationOpen({ endTime: END }, DURING_EVENT)).toBe(true);
		expect(
			isRegistrationOpen({ endTime: END }, AFTER_EVENT_BEFORE_DEADLINE),
		).toBe(false);
	});

	it("treats the cutoff moment itself as still open", () => {
		expect(
			isRegistrationOpen(
				{ registrationDeadline: DEADLINE, endTime: END },
				DEADLINE,
			),
		).toBe(true);
		expect(isRegistrationOpen({ endTime: END }, END)).toBe(true);
	});

	it("stays open when no cutoff can be determined", () => {
		expect(isRegistrationOpen({}, AFTER_DEADLINE)).toBe(true);
	});
});

describe("getRegistrationCloseReason", () => {
	it("returns null while registration is open", () => {
		expect(
			getRegistrationCloseReason(
				{ registrationDeadline: DEADLINE, endTime: END },
				AFTER_EVENT_BEFORE_DEADLINE,
			),
		).toBeNull();
		expect(
			getRegistrationCloseReason({ endTime: END }, DURING_EVENT),
		).toBeNull();
	});

	it("reports the deadline when it has passed", () => {
		expect(
			getRegistrationCloseReason(
				{ registrationDeadline: DEADLINE, endTime: END },
				AFTER_DEADLINE,
			),
		).toBe("deadline");
	});

	it("reports the event end when no deadline is set and the event is over", () => {
		expect(
			getRegistrationCloseReason(
				{ endTime: END },
				AFTER_EVENT_BEFORE_DEADLINE,
			),
		).toBe("eventEnded");
	});
});
