/**
 * Registration Deadline Schema Tests
 *
 * 报名截止时间可以是活动开始或结束之后的任意时间，只要求是合法日期。
 */

import { describe, expect, it } from "vitest";
import {
	optionalRegistrationDeadlineSchema,
	registrationDeadlineSchema,
} from "../../events/registration-deadline";

const ISO = "2026-12-20T12:00:00.000Z";
const AFTER_EVENT_END = "2026-12-06T12:00:00.000Z";

describe("registrationDeadlineSchema (update event)", () => {
	it("keeps the current deadline when the field is omitted", () => {
		const result = registrationDeadlineSchema.parse(undefined);

		expect(result).toBeUndefined();
	});

	it("clears the deadline when null or an empty string is sent", () => {
		expect(registrationDeadlineSchema.parse(null)).toBeNull();
		expect(registrationDeadlineSchema.parse("")).toBeNull();
	});

	it("accepts a deadline later than the event end", () => {
		const result = registrationDeadlineSchema.parse(AFTER_EVENT_END);

		expect(result?.toISOString()).toBe(AFTER_EVENT_END);
	});

	it("rejects a value that is not a valid date", () => {
		const result = registrationDeadlineSchema.safeParse("not-a-date");

		expect(result.success).toBe(false);
		if (!result.success) {
			expect(result.error.issues[0].message).toBe(
				"Registration deadline must be a valid date",
			);
		}
	});
});

describe("optionalRegistrationDeadlineSchema (create event)", () => {
	it("treats omitted, null and empty values as no deadline", () => {
		expect(
			optionalRegistrationDeadlineSchema.parse(undefined),
		).toBeUndefined();
		expect(optionalRegistrationDeadlineSchema.parse(null)).toBeUndefined();
		expect(optionalRegistrationDeadlineSchema.parse("")).toBeUndefined();
	});

	it("accepts a valid date", () => {
		const result = optionalRegistrationDeadlineSchema.parse(ISO);

		expect(result?.toISOString()).toBe(ISO);
	});

	it("rejects a value that is not a valid date", () => {
		expect(
			optionalRegistrationDeadlineSchema.safeParse("not-a-date").success,
		).toBe(false);
	});
});
