import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EVT-CHECKIN-R1-A2：更新侧报名截止 guard 口径测试。
 *
 * fa793f0f 确立「报名截止可晚于活动开始或结束」（创建侧
 * optionalRegistrationDeadlineSchema 已放行、前端文案已改、
 * lib-shared/registration-cutoff.ts 注释已写），但更新侧 guard
 * （8f2fe460 T-EV2-03，早于新口径）仍要求 deadline ≤ startTime——
 * 活动已开始（ONGOING）后任何新 deadline 都 > startTime，保存必吃
 * 400 INVALID_REGISTRATION_DEADLINE，永不生效（生产「修改报名时间」
 * 报障场景本体）。本票删除该 guard；本文件锁定：
 * 1. ONGOING 活动仅改 registrationDeadline（晚于 startTime）→ 200 落库生效；
 * 2. PUT 缺省 registrationDeadline → 不误清空库内值（schema 缺省契约）；
 * 3. 显式 null 清空仍是合法操作（registrationDeadlineSchema 契约）；
 * 4. endTime 成对校验（VFY-EVENTS-03）不受本票影响，回归不变。
 */

const { authMock, dbQueriesMock, permMock, mailMock, notifyMock } = vi.hoisted(
	() => ({
		authMock: {
			auth: {
				api: {
					getSession: vi.fn(),
				},
			},
		},
		dbQueriesMock: {
			createEvent: vi.fn(),
			deleteEvent: vi.fn(),
			findEventByIdOrShortId: vi.fn(),
			getActiveEventHostSubscribers: vi.fn(),
			getEventById: vi.fn(),
			getEventPublicById: vi.fn(),
			getEventSeriesForEventAssociation: vi.fn(),
			getEventSeriesSubscribers: vi.fn(),
			getEvents: vi.fn(),
			getOrganizationMembership: vi.fn(),
			incrementEventViewCount: vi.fn(),
			updateEvent: vi.fn(),
		},
		permMock: {
			canManageEvent: vi.fn(),
			canViewEventManagementData: vi.fn(),
		},
		mailMock: {
			isSendableEmail: vi.fn(),
			sendEventHostNewEventAnnouncement: vi.fn(),
			sendEventSeriesNewEventAnnouncement: vi.fn(),
			sendEventUpdate: vi.fn(),
		},
		notifyMock: {
			notifyEventTimeChange: vi.fn(),
		},
	}),
);

vi.mock("@community/lib-server/auth", () => authMock);
vi.mock("@community/lib-server/database", () => dbQueriesMock);
vi.mock("@community/lib-server/database/prisma", () => ({
	db: new Proxy(
		{ eventRegistration: { findMany: vi.fn(async () => []) } },
		{
			get: (target, prop) =>
				prop in target
					? target[prop as keyof typeof target]
					: {
							findMany: vi.fn(async () => []),
							findFirst: vi.fn(async () => null),
						},
		},
	),
}));
vi.mock("@/features/permissions", () => ({
	RestrictedAction: { VIEW: "VIEW" },
	canUserDoAction: vi.fn(),
	canManageEvent: permMock.canManageEvent,
}));
vi.mock("@/features/permissions/events", () => ({
	canViewEventManagementData: permMock.canViewEventManagementData,
}));
vi.mock("@community/lib-shared/auth/permissions", () => ({
	isAdmin: vi.fn(() => false),
}));
vi.mock("@community/lib-server/content-moderation", () => ({
	ContentType: {
		EVENT_TITLE: "EVENT_TITLE",
		EVENT_SHORT_DESCRIPTION: "EVENT_SHORT_DESCRIPTION",
		EVENT_RICH_CONTENT: "EVENT_RICH_CONTENT",
	},
	createContentValidator: () => async () => ({ isValid: true, errors: [] }),
	ensureImageSafe: vi.fn(async () => ({
		isApproved: true,
		reason: null,
		result: {},
	})),
}));
vi.mock("@/features/notifications/service", () => ({
	NotificationService: {
		notifyEventTimeChange: notifyMock.notifyEventTimeChange,
	},
}));
vi.mock("@community/lib-server/mail/address", () => ({
	isSendableEmail: mailMock.isSendableEmail,
}));
vi.mock("@community/lib-server/mail/events", () => mailMock);

// now 固定在 2026-06-01T12:00:00Z
const NOW = new Date("2026-06-01T12:00:00Z");

// ONGOING 活动：已开始（startTime = now-1h），原 deadline 早于 startTime
//（生产「活动进行中改报名时间」场景还原）
const buildEvent = (overrides: Record<string, unknown> = {}) => ({
	id: "event-1",
	shortId: "ev0001",
	title: "更新侧 deadline 口径测试活动",
	status: "ONGOING",
	type: "MEETUP",
	organizerId: "user-1",
	organizationId: null,
	seriesId: null,
	startTime: new Date("2026-06-01T11:00:00Z"), // now-1h，已开始
	endTime: new Date("2026-06-01T15:00:00Z"), // now+3h，未结束
	registrationDeadline: new Date("2026-06-01T10:30:00Z"), // 早于 startTime（历史遗留数据）
	requireProjectSubmission: false,
	...overrides,
});

const loadRouter = async () => {
	const { default: eventsApp } = await import("../../events");
	return eventsApp;
};

beforeEach(async () => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	vi.clearAllMocks();
	authMock.auth.api.getSession.mockResolvedValue({
		user: { id: "user-1" },
	});
	permMock.canManageEvent.mockResolvedValue(true);
	dbQueriesMock.getEventById.mockImplementation(async () => buildEvent());
	dbQueriesMock.updateEvent.mockImplementation(
		async (_id: string, data: Record<string, unknown>) => ({
			...buildEvent(),
			...data,
		}),
	);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("PUT /:id 更新侧报名截止口径（EVT-CHECKIN-R1-A2）", () => {
	it("用例1：ONGOING 仅改 registrationDeadline（晚于 startTime）→ 200 且落库生效", async () => {
		const app = await loadRouter();
		const res = await app.request("/event-1", {
			method: "PUT",
			headers: new Headers({
				"x-test": "1",
				"Content-Type": "application/json",
			}),
			body: JSON.stringify({
				registrationDeadline: "2026-06-01T14:00:00Z", // 晚于 startTime 11:00，修复前必吃 400
			}),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body, JSON.stringify(body)).toHaveProperty("success", true);
		expect(dbQueriesMock.updateEvent).toHaveBeenCalledTimes(1);
		const [, updateData] = dbQueriesMock.updateEvent.mock.calls[0];
		expect(updateData.registrationDeadline).toEqual(
			new Date("2026-06-01T14:00:00Z"),
		);
		// 响应体回带更新后的 deadline（落库生效）
		expect(body.data.registrationDeadline).toBe("2026-06-01T14:00:00.000Z");
	});

	it("用例2：PUT 缺省 registrationDeadline → 不误清空库内值", async () => {
		const app = await loadRouter();
		const res = await app.request("/event-1", {
			method: "PUT",
			headers: new Headers({
				"x-test": "1",
				"Content-Type": "application/json",
			}),
			body: JSON.stringify({ title: "仅改标题" }),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body).toHaveProperty("success", true);
		const [, updateData] = dbQueriesMock.updateEvent.mock.calls[0];
		// 缺省字段不得进入 update data（undefined 与「不修改」同义，null 才是清空）
		expect(
			Object.keys(updateData).filter(
				(k) =>
					k === "registrationDeadline" &&
					updateData.registrationDeadline === undefined,
			),
		).toEqual([]);
		expect("registrationDeadline" in updateData).toBe(false);
	});

	it("用例3：显式 registrationDeadline=null 清空仍是合法操作（契约保持）", async () => {
		const app = await loadRouter();
		const res = await app.request("/event-1", {
			method: "PUT",
			headers: new Headers({
				"x-test": "1",
				"Content-Type": "application/json",
			}),
			body: JSON.stringify({ registrationDeadline: null }),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body).toHaveProperty("success", true);
		const [, updateData] = dbQueriesMock.updateEvent.mock.calls[0];
		expect(updateData.registrationDeadline).toBeNull();
	});

	it("回归：endTime 成对校验（VFY-EVENTS-03）不受本票影响，仍拦截倒挂区间", async () => {
		const app = await loadRouter();
		const res = await app.request("/event-1", {
			method: "PUT",
			headers: new Headers({
				"x-test": "1",
				"Content-Type": "application/json",
			}),
			body: JSON.stringify({
				endTime: "2026-06-01T10:00:00Z", // 早于 startTime 11:00
			}),
		});
		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body).toHaveProperty("success", false);
		expect(body.code).toBe("INVALID_EVENT_TIME_RANGE");
		expect(body.error).toBe("End time must be after start time");
		expect(dbQueriesMock.updateEvent).not.toHaveBeenCalled();
	});
});
