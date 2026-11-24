import { describe, expect, it } from "vitest";
import type { EventCardEvent } from "../../components/EventCard";
import {
	eventCountLine,
	eventCta,
	eventSubmissionCta,
	remainingSeats,
	stageOf,
} from "../event-stage";

/** 固定「现在」，测试可复现 */
const NOW = new Date("2026-11-20T12:00:00.000Z");

function makeEvent(overrides: Partial<EventCardEvent> = {}): EventCardEvent {
	return {
		id: "demo-ev-1",
		shortId: "ev00001",
		title: "测试活动",
		description: "",
		type: "MEETUP",
		status: "PUBLISHED",
		startTime: "2026-11-25T10:00:00.000Z", // 未来 → 报名期
		endTime: "2026-11-25T12:00:00.000Z",
		isOnline: false,
		isExternalEvent: false,
		tags: [],
		featured: false,
		viewCount: 0,
		createdAt: "2026-11-01T00:00:00.000Z",
		maxAttendees: null,
		registrationDeadline: null,
		_count: { registrations: 5 },
		...overrides,
	};
}

describe("stageOf", () => {
	it("已结束状态（COMPLETED）→ result", () => {
		expect(stageOf(makeEvent({ status: "COMPLETED" }), NOW)).toBe("result");
	});

	it("已取消 → result", () => {
		expect(stageOf(makeEvent({ status: "CANCELLED" }), NOW)).toBe("result");
	});

	it("now ≥ endTime → result（即使 status 仍 PUBLISHED）", () => {
		expect(
			stageOf(
				makeEvent({
					startTime: "2026-11-19T08:00:00.000Z",
					endTime: "2026-11-19T10:00:00.000Z",
				}),
				NOW,
			),
		).toBe("result");
	});

	it("now ≥ startTime 且未结束 → live", () => {
		expect(
			stageOf(
				makeEvent({
					startTime: "2026-11-20T10:00:00.000Z",
					endTime: "2026-11-20T14:00:00.000Z",
				}),
				NOW,
			),
		).toBe("live");
	});

	it("未开始且报名开放（无截止）→ signup", () => {
		expect(stageOf(makeEvent(), NOW)).toBe("signup");
	});

	it("未开始且过了报名截止 → soon", () => {
		expect(
			stageOf(
				makeEvent({ registrationDeadline: "2026-11-19T00:00:00.000Z" }),
				NOW,
			),
		).toBe("soon");
	});

	it("未开始且在报名截止前 → signup", () => {
		expect(
			stageOf(
				makeEvent({ registrationDeadline: "2026-11-21T00:00:00.000Z" }),
				NOW,
			),
		).toBe("signup");
	});

	it("REGISTRATION_CLOSED 状态 → soon（未开始）", () => {
		expect(stageOf(makeEvent({ status: "REGISTRATION_CLOSED" }), NOW)).toBe(
			"soon",
		);
	});

	it("registrationOpen=false → soon", () => {
		expect(
			stageOf(
				makeEvent({
					registrationOpen: false,
				} as Partial<EventCardEvent>),
				NOW,
			),
		).toBe("soon");
	});
});

describe("remainingSeats", () => {
	it("maxAttendees 为数字 → 返回剩余席位", () => {
		expect(remainingSeats(makeEvent({ maxAttendees: 30 }), NOW)).toBe(25);
	});

	it("超报 → 不为负", () => {
		expect(remainingSeats(makeEvent({ maxAttendees: 3 }), NOW)).toBe(0);
	});

	it("maxAttendees null → null（不限席降级）", () => {
		expect(
			remainingSeats(makeEvent({ maxAttendees: null }), NOW),
		).toBeNull();
	});

	it("maxAttendees 缺省（demo 源）→ null", () => {
		const { maxAttendees: _omitted, ...ev } = makeEvent();
		expect(remainingSeats(ev, NOW)).toBeNull();
	});
});

describe("eventCta", () => {
	const hrefFor = (ev: EventCardEvent) => `/events/${ev.shortId || ev.id}`;

	it("signup + 有限席位 → primary「报名 · 剩 N 席」", () => {
		const ev = makeEvent({ maxAttendees: 30 });
		const cta = eventCta(ev, null, (k) => k, NOW);
		expect(cta?.variant).toBe("primary");
		expect(cta?.href).toBe(hrefFor(ev));
	});

	it("signup + 不限席 → primary 报名（无席位段）", () => {
		const cta = eventCta(makeEvent(), null, (k) => k, NOW);
		expect(cta?.variant).toBe("primary");
	});

	it("已报名 → ghost 已报名态", () => {
		const cta = eventCta(makeEvent(), "APPROVED", (k) => k, NOW);
		expect(cta?.variant).toBe("ghost");
	});

	it("已报名但活动已结束 → ghost 看回顾（优先回顾）", () => {
		const ev = makeEvent({ status: "COMPLETED" });
		const cta = eventCta(ev, "APPROVED", (k) => k, NOW);
		expect(cta?.variant).toBe("ghost");
	});

	it("soon → ghost 看详情", () => {
		const ev = makeEvent({
			registrationDeadline: "2026-11-19T00:00:00.000Z",
		});
		const cta = eventCta(ev, null, (k) => k, NOW);
		expect(cta?.variant).toBe("ghost");
	});

	it("live → ghost 进行中", () => {
		const ev = makeEvent({
			startTime: "2026-11-20T10:00:00.000Z",
			endTime: "2026-11-20T14:00:00.000Z",
		});
		const cta = eventCta(ev, null, (k) => k, NOW);
		expect(cta?.variant).toBe("ghost");
	});

	it("result → ghost 看回顾", () => {
		const cta = eventCta(
			makeEvent({ status: "COMPLETED" }),
			null,
			(k) => k,
			NOW,
		);
		expect(cta?.variant).toBe("ghost");
	});

	it("待审核报名 → ghost 待确认", () => {
		const cta = eventCta(makeEvent(), "PENDING", (k) => k, NOW);
		expect(cta?.variant).toBe("ghost");
	});

	it("候补报名 → ghost 候补中", () => {
		const cta = eventCta(makeEvent(), "WAITLISTED", (k) => k, NOW);
		expect(cta?.variant).toBe("ghost");
	});
});

describe("eventCountLine", () => {
	it("soon → 题目定下来就开放报名", () => {
		const ev = makeEvent({
			registrationDeadline: "2026-11-19T00:00:00.000Z",
		});
		expect(eventCountLine(ev, (k) => k, NOW)).toBe("events.list.countSoon");
	});

	it("有人报名 → 已有 N 人报名", () => {
		expect(eventCountLine(makeEvent(), (k) => k, NOW)).toBe(
			"events.list.countJoined",
		);
	});

	it("没人报名 → 还没人报名", () => {
		const ev = makeEvent();
		ev._count.registrations = 0;
		expect(eventCountLine(ev, (k) => k, NOW)).toBe("events.list.countNone");
	});
});

describe("eventSubmissionCta", () => {
	it("APPROVED + 投稿开放 → 直达 /submissions/new", () => {
		const ev = makeEvent({ type: "HACKATHON" });
		expect(eventSubmissionCta(ev, "APPROVED")).toEqual({
			href: `/events/${ev.shortId}/submissions/new`,
			labelKey: "events.list.cta.submitWork",
		});
	});

	it("非 APPROVED（PENDING/WAITLISTED/未报名）→ 不渲染（PENDING 不放开，DEF-EVENTS-007 属 B2）", () => {
		const ev = makeEvent({ type: "HACKATHON" });
		expect(eventSubmissionCta(ev, "PENDING")).toBeNull();
		expect(eventSubmissionCta(ev, "WAITLISTED")).toBeNull();
		expect(eventSubmissionCta(ev, null)).toBeNull();
	});

	it("投稿插件未开（非 HACKATHON 且无 requireProjectSubmission）→ 不渲染", () => {
		const ev = makeEvent({ type: "MEETUP" });
		expect(eventSubmissionCta(ev, "APPROVED")).toBeNull();
	});

	it("submissionsOpen 闸关闭 → 不渲染", () => {
		const ev = makeEvent({
			type: "HACKATHON",
			submissionsOpen: false,
		});
		expect(eventSubmissionCta(ev, "APPROVED")).toBeNull();
	});

	it("显式 submissionsEnabled=true 开插件（非 HACKATHON 也可投）", () => {
		const ev = makeEvent({ submissionsEnabled: true });
		expect(eventSubmissionCta(ev, "APPROVED")?.href).toBe(
			"/events/ev00001/submissions/new",
		);
	});

	// DEF-EVENTS-034（G03）：有作品分流 /edit（原版卡片语义）
	it("有作品（mySubmission）→ 「修改作品」/submissions/:id/edit", () => {
		const ev = makeEvent({ type: "HACKATHON" });
		expect(eventSubmissionCta(ev, "APPROVED", { id: "sub_1" })).toEqual({
			href: `/events/${ev.shortId}/submissions/sub_1/edit`,
			labelKey: "events.list.cta.editWork",
		});
	});

	it("无作品 → 「提交作品」/submissions/new（labelKey）", () => {
		const ev = makeEvent({ type: "HACKATHON" });
		expect(eventSubmissionCta(ev, "APPROVED")).toEqual({
			href: `/events/${ev.shortId}/submissions/new`,
			labelKey: "events.list.cta.submitWork",
		});
		expect(eventSubmissionCta(ev, "APPROVED", null)).toEqual({
			href: `/events/${ev.shortId}/submissions/new`,
			labelKey: "events.list.cta.submitWork",
		});
	});

	it("有作品但插件关/闸关/PENDING → 仍不渲染（分流不越过闸门）", () => {
		expect(
			eventSubmissionCta(makeEvent({ type: "MEETUP" }), "APPROVED", {
				id: "sub_1",
			}),
		).toBeNull();
		expect(
			eventSubmissionCta(
				makeEvent({ type: "HACKATHON", submissionsOpen: false }),
				"APPROVED",
				{ id: "sub_1" },
			),
		).toBeNull();
		expect(
			eventSubmissionCta(makeEvent({ type: "HACKATHON" }), "PENDING", {
				id: "sub_1",
			}),
		).toBeNull();
	});
});
