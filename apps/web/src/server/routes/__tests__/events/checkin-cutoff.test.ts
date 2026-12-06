import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * EVT-CHECKIN-R1：签到截止口径测试。
 *
 * 签到窗口 = [startTime - 2h, endTime]，registrationDeadline 不参与签到判定：
 * fa793f0f 曾把 GET /status 的 endTime 检查换成 getRegistrationCloseReason
 * （报名截止口径），deadline 早于 startTime 的活动（生产 1205/1219 实锤）
 * 活动当天签到窗口成空集——报名已截止但活动未结束，用户到场却签不上。
 * 本文件锁定：截止口径恢复为 endTime；POST 自助路径同口径补 endTime 上限；
 * 管理代签不限时（活动结束后补签全靠管理端）。
 */

const { authMock, dbQueriesMock, permMock, badgeMock, contribMock } =
	vi.hoisted(() => ({
		authMock: {
			auth: {
				api: {
					getSession: vi.fn(),
				},
			},
		},
		dbQueriesMock: {
			getEventById: vi.fn(),
			getUserRegistration: vi.fn(),
			getUserCheckIn: vi.fn(),
			checkIntoEvent: vi.fn(),
			getEventCheckIns: vi.fn(),
			cancelEventCheckIn: vi.fn(),
		},
		permMock: {
			canViewEventManagementData: vi.fn(),
		},
		badgeMock: {
			checkAndAwardAutoBadges: vi.fn(),
		},
		contribMock: {
			CP_VALUES: { EVENT_CHECKIN: 5 },
			recordContribution: vi.fn(),
		},
	}));

vi.mock("@community/lib-server/auth", () => authMock);
vi.mock("@community/lib-server/database", () => dbQueriesMock);
vi.mock("@/features/permissions/events", () => permMock);
vi.mock(
	"@community/lib-server/database/prisma/queries/badges",
	() => badgeMock,
);
vi.mock(
	"@community/lib-server/database/prisma/queries/contributions",
	() => contribMock,
);
vi.mock("@prisma/client", () => ({
	ContributionType: { EVENT_CHECKIN: "EVENT_CHECKIN" },
}));

const SELF_ID = "self-user";
const OTHER_ID = "other-user";

// now 固定在 2026-06-01T12:00:00Z
const NOW = new Date("2026-06-01T12:00:00Z");

const buildEvent = (overrides: Record<string, unknown> = {}) => ({
	id: "event-1",
	title: "签到口径测试活动",
	organizationId: null,
	startTime: new Date("2026-06-01T10:00:00Z"), // 窗口 08:00 起
	endTime: new Date("2026-06-01T18:00:00Z"),
	registrationDeadline: null,
	...overrides,
});

const approvedRegistration = { id: "reg-1", status: "APPROVED" };

// checkin 路由在生产中挂载于父 router 的 "/:eventId/checkin" 下，eventId 由父级
// 注入；单测须重建同样的父上下文，否则 c.req.param("eventId") 为空直接 400。
const loadRouter = async () => {
	const { default: checkinRouter } = await import("../../events/checkin");
	const { Hono } = await import("hono");
	return new Hono().route("/:eventId/checkin", checkinRouter);
};

const getSessionHeaders = () =>
	new Headers({ "x-test": "1", "Content-Type": "application/json" });

beforeEach(async () => {
	vi.useFakeTimers();
	vi.setSystemTime(NOW);
	vi.clearAllMocks();
	authMock.auth.api.getSession.mockResolvedValue({
		user: { id: SELF_ID },
	});
	dbQueriesMock.getUserCheckIn.mockResolvedValue(null);
	dbQueriesMock.getUserRegistration.mockResolvedValue(approvedRegistration);
	dbQueriesMock.checkIntoEvent.mockResolvedValue({ id: "checkin-1" });
	dbQueriesMock.getEventCheckIns.mockResolvedValue([]);
	dbQueriesMock.cancelEventCheckIn.mockResolvedValue({ id: "checkin-1" });
	permMock.canViewEventManagementData.mockResolvedValue(false);
	badgeMock.checkAndAwardAutoBadges.mockResolvedValue(undefined);
	contribMock.recordContribution.mockResolvedValue(undefined);
});

afterEach(() => {
	vi.useRealTimers();
});

describe("GET /status 签到截止口径", () => {
	it("断言1：registrationDeadline 已过但 endTime 未过 → canCheckIn=true（生产 1205 场景）", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(
			buildEvent({
				registrationDeadline: new Date("2026-06-01T08:00:00Z"), // 已过，早于 startTime
			}),
		);
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin/status", {
			headers: getSessionHeaders(),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body, JSON.stringify(body)).toHaveProperty("success", true);
		expect(body.data.canCheckIn).toBe(true);
		expect(body.data.statusCode).toBe("READY");
	});

	it("断言2：endTime 已过 → canCheckIn=false statusCode=EVENT_ENDED", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(
			buildEvent({
				endTime: new Date("2026-06-01T10:00:00Z"), // 已过
			}),
		);
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin/status", {
			headers: getSessionHeaders(),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.data.canCheckIn).toBe(false);
		expect(body.data.statusCode).toBe("EVENT_ENDED");
		expect(body.data.message).toBe(
			"Event has already ended. Check-in is no longer available.",
		);
	});

	it("断言4a：无 deadline 活动，startTime-2h 前 → CHECKIN_NOT_STARTED（回归不变）", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(
			buildEvent({
				startTime: new Date("2026-06-01T20:00:00Z"), // 窗口 18:00 起，now 12:00 未到
				endTime: new Date("2026-06-01T22:00:00Z"),
			}),
		);
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin/status", {
			headers: getSessionHeaders(),
		});
		const body = await res.json();
		expect(body.data.canCheckIn).toBe(false);
		expect(body.data.statusCode).toBe("CHECKIN_NOT_STARTED");
	});

	it("断言4b：无 deadline 活动，窗口内 → canCheckIn=true（回归不变）", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(buildEvent());
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin/status", {
			headers: getSessionHeaders(),
		});
		const body = await res.json();
		expect(body.data.canCheckIn).toBe(true);
		expect(body.data.statusCode).toBe("READY");
	});
});

describe("POST / 自助与管理代签口径", () => {
	it("断言2b：endTime 已过，自助签到（不带 userId）→ 400", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(
			buildEvent({
				endTime: new Date("2026-06-01T10:00:00Z"), // 已过
			}),
		);
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin", {
			method: "POST",
			headers: getSessionHeaders(),
			body: JSON.stringify({ eventId: "event-1" }),
		});
		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body.success).toBe(false);
		expect(body.error).toBe("Event has already ended");
		expect(dbQueriesMock.checkIntoEvent).not.toHaveBeenCalled();
	});

	it("断言3：endTime 已过，管理代签（userId≠self+权限）→ 仍成功", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(
			buildEvent({
				endTime: new Date("2026-06-01T10:00:00Z"), // 已过
			}),
		);
		permMock.canViewEventManagementData.mockResolvedValue(true);
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin", {
			method: "POST",
			headers: getSessionHeaders(),
			body: JSON.stringify({ eventId: "event-1", userId: OTHER_ID }),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.success).toBe(true);
		expect(dbQueriesMock.checkIntoEvent).toHaveBeenCalledWith(
			expect.objectContaining({ eventId: "event-1", userId: OTHER_ID }),
		);
	});

	it("回归：endTime 未过，自助签到 → 成功", async () => {
		dbQueriesMock.getEventById.mockResolvedValue(
			buildEvent({
				registrationDeadline: new Date("2026-06-01T08:00:00Z"), // deadline 已过不影响自助 POST
			}),
		);
		const app = await loadRouter();
		const res = await app.request("/event-1/checkin", {
			method: "POST",
			headers: getSessionHeaders(),
			body: JSON.stringify({ eventId: "event-1" }),
		});
		expect(res.status).toBe(200);
		const body = await res.json();
		expect(body.success).toBe(true);
	});
});
