import { describe, expect, it } from "vitest";

import {
	TEAM_JOIN_BLOCK_ERRORS,
	TEAM_JOIN_BLOCK_REASONS,
	buildTeamJoinPath,
	classifyJoinFailure,
	evaluateTeamJoinEligibility,
	getTeamMemberCap,
	isEventEnded,
	resolveTeamMaxSize,
} from "../team-join-policy";

// TEAM-QR-01：扫码入队纯策略单测（容量口径 / 资格判定顺序 / 入队路径 / 错误映射）。
// 预览端点与入队端点共用同一判定函数，保证「页面说能进」=「接口放行」。

const OK = {
	loggedIn: true,
	eventEnded: false,
	hasActiveRegistration: true,
	isMemberOfThisTeam: false,
	isMemberOfOtherTeam: false,
	headcount: 1,
	maxTeamSize: 5,
};

describe("resolveTeamMaxSize（容量口径）", () => {
	it("无 hackathon 配置 → 沿用表单硬上限 MAX_TEAM_MEMBERS（10）", () => {
		expect(resolveTeamMaxSize(null)).toBe(10);
		expect(resolveTeamMaxSize(undefined)).toBe(10);
		expect(resolveTeamMaxSize("garbage")).toBe(10);
	});

	it("有 hackathon 配置 → 取 settings.maxTeamSize", () => {
		expect(resolveTeamMaxSize({ settings: { maxTeamSize: 3 } })).toBe(3);
	});

	it("有 hackathon 配置但未显式配置 maxTeamSize → 与 withHackathonConfigDefaults 同取默认 5", () => {
		expect(resolveTeamMaxSize({})).toBe(5);
		expect(resolveTeamMaxSize({ settings: {} })).toBe(5);
		expect(resolveTeamMaxSize({ settings: { allowSolo: false } })).toBe(5);
	});

	it("maxTeamSize 非法（类型/越界）→ 回落默认 5，不放大容量", () => {
		expect(resolveTeamMaxSize({ settings: { maxTeamSize: "8" } })).toBe(5);
		expect(resolveTeamMaxSize({ settings: { maxTeamSize: 99 } })).toBe(5);
		expect(resolveTeamMaxSize({ settings: { maxTeamSize: 0 } })).toBe(5);
	});
});

describe("getTeamMemberCap（容量换算成队员名额）", () => {
	it("队员名额 = 容量 − 队长，且不为负", () => {
		expect(getTeamMemberCap(1)).toBe(0);
		expect(getTeamMemberCap(5)).toBe(4);
		expect(getTeamMemberCap(10)).toBe(9);
		expect(getTeamMemberCap(20)).toBe(19);
	});

	it("与 resolveTeamMaxSize 口径衔接：未配置容量 10 → 9 个队员", () => {
		expect(getTeamMemberCap(resolveTeamMaxSize(null))).toBe(9);
		expect(
			getTeamMemberCap(
				resolveTeamMaxSize({ settings: { maxTeamSize: 5 } }),
			),
		).toBe(4);
	});
});

describe("isEventEnded", () => {
	it("无 endTime → 未结束", () => {
		expect(isEventEnded(null)).toBe(false);
		expect(isEventEnded(undefined)).toBe(false);
	});

	it("endTime 已过 → 已结束；未到 → 未结束（与投稿闸同口径 endTime < now）", () => {
		const now = new Date("2026-11-28T10:00:00Z");
		expect(isEventEnded(new Date("2026-11-28T09:00:00Z"), now)).toBe(true);
		expect(isEventEnded("2026-11-28T09:00:00.000Z", now)).toBe(true);
		expect(isEventEnded(new Date("2026-11-28T11:00:00Z"), now)).toBe(false);
	});
});

describe("buildTeamJoinPath", () => {
	it("令牌放进路径（不进 query），活动段优先 shortId", () => {
		expect(
			buildTeamJoinPath({
				eventKey: "HgJ4A7Vw",
				submissionId: "sub-1",
				token: "tok_abc",
			}),
		).toBe("/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc");
	});

	it("各段做 URL 编码，特殊字符不破坏路径", () => {
		expect(
			buildTeamJoinPath({
				eventKey: "a/b",
				submissionId: "s ?",
				token: "t#1",
			}),
		).toBe("/events/a%2Fb/submissions/s%20%3F/join/t%231");
	});
});

describe("evaluateTeamJoinEligibility（判定顺序）", () => {
	it("未登录 → login_required（其余条件一律不看）", () => {
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				loggedIn: false,
				eventEnded: true,
				hasActiveRegistration: false,
				isMemberOfOtherTeam: true,
				headcount: 5,
			}),
		).toEqual({ joined: false, canJoin: false, reason: "login_required" });
	});

	it("活动已结束 → event_ended（优先于报名/他队/满员）", () => {
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				eventEnded: true,
				hasActiveRegistration: false,
				isMemberOfOtherTeam: true,
				headcount: 5,
			}),
		).toEqual({ joined: false, canJoin: false, reason: "event_ended" });
	});

	it("无有效报名 → registration_required（优先于他队/满员）", () => {
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				hasActiveRegistration: false,
				isMemberOfOtherTeam: true,
				headcount: 5,
			}),
		).toEqual({
			joined: false,
			canJoin: false,
			reason: "registration_required",
		});
	});

	it("已是本队成员但报名已失效 / 活动已结束 → 仍按前置闸拒绝", () => {
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				isMemberOfThisTeam: true,
				eventEnded: true,
			}),
		).toEqual({ joined: true, canJoin: false, reason: "event_ended" });
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				isMemberOfThisTeam: true,
				hasActiveRegistration: false,
			}),
		).toEqual({
			joined: true,
			canJoin: false,
			reason: "registration_required",
		});
	});

	it("在其它队伍 → already_in_other_team", () => {
		expect(
			evaluateTeamJoinEligibility({ ...OK, isMemberOfOtherTeam: true }),
		).toEqual({
			joined: false,
			canJoin: false,
			reason: "already_in_other_team",
		});
	});

	it("同时在本队与其它队 → already_in_other_team（本队幂等不越过他队闸）", () => {
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				isMemberOfThisTeam: true,
				isMemberOfOtherTeam: true,
			}),
		).toEqual({
			joined: true,
			canJoin: false,
			reason: "already_in_other_team",
		});
	});

	it("已是本队成员 → joined=true 且幂等放行（即使队伍已满）", () => {
		expect(
			evaluateTeamJoinEligibility({
				...OK,
				isMemberOfThisTeam: true,
				headcount: 5,
			}),
		).toEqual({ joined: true, canJoin: true, reason: null });
	});

	it("队伍已满（1 队长 + 队员 ≥ maxTeamSize）→ team_full", () => {
		expect(evaluateTeamJoinEligibility({ ...OK, headcount: 5 })).toEqual({
			joined: false,
			canJoin: false,
			reason: "team_full",
		});
		// 超额数据同样视为满员
		expect(evaluateTeamJoinEligibility({ ...OK, headcount: 7 })).toEqual({
			joined: false,
			canJoin: false,
			reason: "team_full",
		});
	});

	it("最后一个名额（headcount = maxTeamSize - 1）→ 放行", () => {
		expect(evaluateTeamJoinEligibility({ ...OK, headcount: 4 })).toEqual({
			joined: false,
			canJoin: true,
			reason: null,
		});
	});
});

describe("TEAM_JOIN_BLOCK_ERRORS（拒绝原因 → HTTP 契约）", () => {
	it("每个拒绝原因都有状态码与中文文案，键集合与原因常量一致", () => {
		expect(Object.keys(TEAM_JOIN_BLOCK_ERRORS).sort()).toEqual(
			[...TEAM_JOIN_BLOCK_REASONS].sort(),
		);
	});

	it("状态码与文案符合接口约定", () => {
		expect(TEAM_JOIN_BLOCK_ERRORS.login_required.status).toBe(401);
		expect(TEAM_JOIN_BLOCK_ERRORS.event_ended).toEqual({
			status: 400,
			message: "活动已结束，无法加入队伍",
		});
		expect(TEAM_JOIN_BLOCK_ERRORS.registration_required.status).toBe(403);
		// PENDING 报名也允许入队（现场口径），文案不得声称需要「审核通过」
		expect(TEAM_JOIN_BLOCK_ERRORS.registration_required.message).toBe(
			"请先报名活动，再加入队伍",
		);
		expect(
			TEAM_JOIN_BLOCK_ERRORS.registration_required.message,
		).not.toContain("审核通过");
		expect(TEAM_JOIN_BLOCK_ERRORS.already_in_other_team).toEqual({
			status: 409,
			message: "你已在该活动的其他队伍中",
		});
		expect(TEAM_JOIN_BLOCK_ERRORS.team_full).toEqual({
			status: 400,
			message: "队伍已满",
		});
	});
});

describe("classifyJoinFailure（入队接口错误 → 页面终态）", () => {
	it("401 → login_required（重新登录）", () => {
		expect(
			classifyJoinFailure({
				status: 401,
				message: "Authentication required",
			}),
		).toEqual({
			kind: "login_required",
		});
	});

	it("404 → invalid_invite（令牌失效/已关闭）", () => {
		expect(
			classifyJoinFailure({
				status: 404,
				message: "Submission not found",
			}),
		).toEqual({
			kind: "invalid_invite",
		});
	});

	it("400 / 403 / 409 → blocked，沿用服务端中文文案", () => {
		for (const status of [400, 403, 409]) {
			expect(
				classifyJoinFailure({ status, message: "服务端文案" }),
				String(status),
			).toEqual({ kind: "blocked", message: "服务端文案" });
		}
	});

	it("blocked 但缺文案 → 回落通用提示", () => {
		expect(classifyJoinFailure({ status: 409 })).toEqual({
			kind: "blocked",
			message: "当前无法加入该队伍",
		});
	});

	it("5xx / 网络 / 未知错误 → retryable，保留原始 message", () => {
		expect(
			classifyJoinFailure({
				status: 500,
				message: "Request failed (500)",
			}),
		).toEqual({
			kind: "retryable",
			message: "Request failed (500)",
		});
		expect(classifyJoinFailure(new TypeError("Failed to fetch"))).toEqual({
			kind: "retryable",
			message: "Failed to fetch",
		});
		expect(classifyJoinFailure("boom")).toEqual({
			kind: "retryable",
			message: "加入失败，请稍后重试",
		});
	});
});
