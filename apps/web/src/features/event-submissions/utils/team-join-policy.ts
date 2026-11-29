import {
	DEFAULT_HACKATHON_SETTINGS,
	HackathonSettingsSchema,
} from "@/features/hackathon/config";

import { MAX_TEAM_MEMBERS } from "../constants";

// TEAM-QR-01：扫码入队纯策略（无 IO，服务端路由与页面共用）。
//
// 队伍 = 活动作品投稿：队长 = Project.userId，队员 = ProjectMember 行。预览接口
// （GET …/join）与入队接口（POST …/join）共用同一判定函数，保证「页面说能进」
// 与「接口放行」永远同口径，不会出现按钮可点但提交被拒。

/** 入队被拒原因（reason 字段取值） */
export const TEAM_JOIN_BLOCK_REASONS = [
	"login_required",
	"event_ended",
	"registration_required",
	"already_in_other_team",
	"team_full",
] as const;

export type TeamJoinBlockReason = (typeof TEAM_JOIN_BLOCK_REASONS)[number];

export interface TeamJoinBlockError {
	status: number;
	message: string;
}

/** 拒绝原因 → HTTP 状态码与中文文案（接口错误体与页面提示同源） */
export const TEAM_JOIN_BLOCK_ERRORS = {
	login_required: { status: 401, message: "请先登录" },
	event_ended: { status: 400, message: "活动已结束，无法加入队伍" },
	// 报名态沿用 ACTIVE_REGISTRATION_STATUSES（含 PENDING，现场口径），文案不得
	// 声称需要「审核通过」——TEAM-QR-01 评审修正
	registration_required: {
		status: 403,
		message: "请先报名活动，再加入队伍",
	},
	already_in_other_team: { status: 409, message: "你已在该活动的其他队伍中" },
	team_full: { status: 400, message: "队伍已满" },
} as const satisfies Record<TeamJoinBlockReason, TeamJoinBlockError>;

/**
 * 队伍容量（1 队长 + 队员的总人数）——扫码入队、创建作品、编辑保存共用的唯一口径。
 *
 * 活动有 hackathonConfig 时取 settings.maxTeamSize；未显式配置或非法时与
 * withHackathonConfigDefaults 同取默认 5（宁可偏小，不放大容量）。没有
 * hackathonConfig（非黑客松活动 / 旧数据）取 MAX_TEAM_MEMBERS（总人数 10）。
 */
export function resolveTeamMaxSize(hackathonConfig: unknown): number {
	if (!hackathonConfig || typeof hackathonConfig !== "object") {
		return MAX_TEAM_MEMBERS;
	}
	const parsed = HackathonSettingsSchema.safeParse(
		(hackathonConfig as { settings?: unknown }).settings,
	);
	return parsed.success
		? parsed.data.maxTeamSize
		: DEFAULT_HACKATHON_SETTINGS.maxTeamSize;
}

/**
 * 容量换算成「队员名额」：容量 − 队长（队长占 1 个名额），不为负。
 * 创建 / 编辑保存校验 teamMemberIds 长度、表单的「最多可添加 N 位队员」都用它。
 */
export function getTeamMemberCap(maxTeamSize: number): number {
	return Math.max(0, maxTeamSize - 1);
}

/** 活动是否已结束（与投稿闸同口径：endTime < now；无 endTime 视为未结束） */
export function isEventEnded(
	endTime: Date | string | null | undefined,
	now: Date = new Date(),
): boolean {
	if (!endTime) return false;
	const end = new Date(endTime);
	if (Number.isNaN(end.getTime())) return false;
	return end < now;
}

/**
 * 入队页路径。令牌放路径段而非 query：微信等客户端改写分享链接时可能丢
 * query 参数，路径段更稳。活动段优先 shortId（与全站公开链接一致）。
 */
export function buildTeamJoinPath(params: {
	eventKey: string;
	submissionId: string;
	token: string;
}): string {
	return `/events/${encodeURIComponent(params.eventKey)}/submissions/${encodeURIComponent(params.submissionId)}/join/${encodeURIComponent(params.token)}`;
}

export interface TeamJoinEligibilityInput {
	loggedIn: boolean;
	eventEnded: boolean;
	hasActiveRegistration: boolean;
	/** 是本队队长或队员 */
	isMemberOfThisTeam: boolean;
	/** 是本活动其它投稿的队长或队员 */
	isMemberOfOtherTeam: boolean;
	/** 当前队伍人数（1 队长 + 队员） */
	headcount: number;
	maxTeamSize: number;
}

export interface TeamJoinEligibility {
	/** 已是本队成员 */
	joined: boolean;
	/** 调用入队接口会成功（含幂等的 already） */
	canJoin: boolean;
	reason: TeamJoinBlockReason | null;
}

/**
 * 判定顺序：未登录 → 活动结束 → 报名态 → 其它队伍 → 已是本队成员（幂等放行）
 * → 满员 → 放行。
 *
 * 「已是本队成员」排在「满员」之前：重复扫码必须幂等（成员重开链接 / 双击
 * 不应看到「队伍已满」），排在「其它队伍」之后与入队接口的 409 口径一致。
 */
export function evaluateTeamJoinEligibility(
	input: TeamJoinEligibilityInput,
): TeamJoinEligibility {
	const joined = input.isMemberOfThisTeam;

	if (!input.loggedIn) {
		return { joined, canJoin: false, reason: "login_required" };
	}
	if (input.eventEnded) {
		return { joined, canJoin: false, reason: "event_ended" };
	}
	if (!input.hasActiveRegistration) {
		return { joined, canJoin: false, reason: "registration_required" };
	}
	if (input.isMemberOfOtherTeam) {
		return { joined, canJoin: false, reason: "already_in_other_team" };
	}
	if (joined) {
		return { joined: true, canJoin: true, reason: null };
	}
	if (input.headcount >= input.maxTeamSize) {
		return { joined: false, canJoin: false, reason: "team_full" };
	}
	return { joined: false, canJoin: true, reason: null };
}

export type TeamJoinFailure =
	| { kind: "login_required" }
	| { kind: "invalid_invite" }
	| { kind: "blocked"; message: string }
	| { kind: "retryable"; message: string };

/** 入队页的入队进度（本地状态） */
export type TeamJoinAttempt =
	| { kind: "idle" }
	| { kind: "joining" }
	| { kind: "joined" }
	| TeamJoinFailure;

function readNumberField(error: unknown, key: string): number | undefined {
	if (typeof error !== "object" || error === null || !(key in error)) {
		return undefined;
	}
	const value = (error as Record<string, unknown>)[key];
	return typeof value === "number" ? value : undefined;
}

function readMessageField(error: unknown): string | undefined {
	if (typeof error !== "object" || error === null || !("message" in error)) {
		return undefined;
	}
	const value = (error as Record<string, unknown>).message;
	return typeof value === "string" && value.length > 0 ? value : undefined;
}

/**
 * 入队接口失败 → 页面终态。400/403/409 是服务端已判定「不能加入」（文案即
 * 原因），按钮转禁用；5xx / 网络异常保留重试。
 */
export function classifyJoinFailure(error: unknown): TeamJoinFailure {
	const status = readNumberField(error, "status");
	const message = readMessageField(error);

	if (status === 401) {
		return { kind: "login_required" };
	}
	if (status === 404) {
		return { kind: "invalid_invite" };
	}
	if (status === 400 || status === 403 || status === 409) {
		return { kind: "blocked", message: message ?? "当前无法加入该队伍" };
	}
	return { kind: "retryable", message: message ?? "加入失败，请稍后重试" };
}
