/**
 * registerForEvent Cutoff Tests
 *
 * registerForEvent 是所有报名入口共用的函数，截止规则在这里统一兜底：
 * 设了截止时间以它为准（可以晚于活动开始或结束），否则到活动结束。
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { dbMock, txMock } = vi.hoisted(() => {
	const txMock = {
		eventRegistration: {
			create: vi.fn(),
			update: vi.fn(),
		},
		eventAnswer: {
			deleteMany: vi.fn(),
			create: vi.fn(),
			createMany: vi.fn(),
		},
	};
	const dbMock = {
		eventRegistration: {
			findUnique: vi.fn(),
		},
		event: {
			findUnique: vi.fn(),
		},
		$transaction: vi.fn(),
	};

	return { dbMock, txMock };
});

vi.mock("@community/lib-server/database", () => ({ db: dbMock }));
vi.mock("@community/lib-server/storage", () => ({
	getPublicStorageUrl: (value: string) => value,
}));

import { registerForEvent } from "@community/lib-server/database/prisma/queries/events";

const END = new Date("2026-06-01T10:00:00Z");
const DEADLINE = new Date("2026-06-01T16:00:00Z");

const buildEvent = (overrides: Record<string, unknown> = {}) => ({
	requireApproval: false,
	maxAttendees: null,
	registrationDeadline: null,
	endTime: END,
	ticketTypes: [],
	_count: { registrations: 0 },
	...overrides,
});

const args = { eventId: "event-1", userId: "user-1" };

beforeEach(() => {
	vi.clearAllMocks();
	dbMock.eventRegistration.findUnique.mockResolvedValue(null);
	dbMock.$transaction.mockImplementation(async (callback) =>
		callback(txMock),
	);
	txMock.eventRegistration.create.mockResolvedValue({ id: "registration-1" });
});

afterEach(() => {
	vi.useRealTimers();
});

describe("registerForEvent cutoff guard", () => {
	it("rejects after the event ends when no deadline is set", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
		dbMock.event.findUnique.mockResolvedValue(buildEvent());

		await expect(registerForEvent(args)).rejects.toThrow("Event has ended");
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});

	it("still allows registration after the event end while the deadline is in the future", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-06-01T12:00:00Z"));
		dbMock.event.findUnique.mockResolvedValue(
			buildEvent({ registrationDeadline: DEADLINE }),
		);

		await expect(registerForEvent(args)).resolves.toEqual({
			id: "registration-1",
		});
	});

	it("rejects once the deadline has passed", async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-06-01T17:00:00Z"));
		dbMock.event.findUnique.mockResolvedValue(
			buildEvent({ registrationDeadline: DEADLINE }),
		);

		await expect(registerForEvent(args)).rejects.toThrow(
			"Registration deadline has passed",
		);
		expect(dbMock.$transaction).not.toHaveBeenCalled();
	});
});
