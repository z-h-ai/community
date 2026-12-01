import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";

/**
 * 活动列表时间线状态机 · 花火参考原型 events.html btnOf/stageOf/countLine 的
 * 模型化移植（工单：活动列表页按参考原型重构）。
 * 原型 6 态（signup/signed/soon/confirm/live/vote/result）依赖原型私有的
 * 报名投票时间窗字段，本模型没有对应列（votingOpen 是布尔），裁成 4 态闭环：
 *
 * - signup 报名中：未开始、报名开放（未过 registrationDeadline）
 * - soon  即将开始：未开始、报名未开放（截止已过/手动关闭/状态关闭）
 * - live  进行中：now ∈ [startTime, endTime)
 * - result 已结束：status 终态或 now ≥ endTime
 *
 * 席位降级：maxAttendees 非 number（null/缺省，demo 源与现网多数数据）时
 * remainingSeats 返回 null，CTA 不带「剩 N 席」段——不伪造数据。
 */

export type EventStage = "signup" | "soon" | "live" | "result";

/** next-intl 取词函数形状（带插值变量）；测试与调用侧闭包共用 */
export type Translator = (
	key: string,
	vars?: Record<string, string | number>,
) => string;

/** stageOf/CTA 需要的最小活动形状（EventCardEvent 的子集，便于测试与复用） */
export interface StageEvent {
	status: string;
	startTime: string;
	endTime: string;
	registrationOpen?: boolean;
	registrationDeadline?: string | null;
	maxAttendees?: number | null;
	_count: { registrations: number };
}

/** 报名态 → CTA 文案/形态（原型 isRegistered 分支的翻译键） */
export type RegistrationState = "APPROVED" | "PENDING" | "WAITLISTED";

export interface EventCta {
	label: string;
	href: string;
	variant: "primary" | "ghost";
}

export function stageOf(event: StageEvent, now: Date = new Date()): EventStage {
	if (event.status === "COMPLETED" || event.status === "CANCELLED") {
		return "result";
	}
	// EVT-VIS-R1（C 票）：管理端手动流转 ONGOING 的活动按状态优先派生——
	// endTime 未过恒为 live（即使 startTime 未到，管理员提前「开始活动」
	// 也不该回落报名中），已过为 result。与列表口径扩展（B 票路由层直查
	// status in [PUBLISHED, REGISTRATION_CLOSED, ONGOING, COMPLETED]）配套。
	if (event.status === "ONGOING") {
		return now.getTime() >= new Date(event.endTime).getTime()
			? "result"
			: "live";
	}
	if (now.getTime() >= new Date(event.endTime).getTime()) {
		return "result";
	}
	if (now.getTime() >= new Date(event.startTime).getTime()) {
		return "live";
	}
	const deadline = event.registrationDeadline
		? new Date(event.registrationDeadline).getTime()
		: null;
	const open =
		event.registrationOpen !== false &&
		event.status !== "REGISTRATION_CLOSED" &&
		(deadline === null || now.getTime() <= deadline);
	return open ? "signup" : "soon";
}

/** 剩余席位；不限席/数据缺失 → null（调用方不显示席位段） */
export function remainingSeats(
	event: StageEvent,
	_now: Date = new Date(),
): number | null {
	if (typeof event.maxAttendees !== "number") return null;
	return Math.max(0, event.maxAttendees - event._count.registrations);
}

/** 状态 → 时间线圆点/标签的「活跃」语言（原型 live 类的 signup/live 双态） */
export function isStageActive(stage: EventStage): boolean {
	return stage === "signup" || stage === "live";
}

/**
 * 行内 CTA（原型 btnOf）：
 * - 已报名（任意态）→ ghost 报名状态文案（result 优先显示看回顾）
 * - signup → primary 报名（有限席位带「剩 N 席」）
 * - 其余 → ghost（soon 看详情 / live 进行中 / result 看回顾）
 * t 为 next-intl 取词函数，键在 events.list.cta.* / events.list.reg.*。
 */
export function eventCta(
	event: StageEvent & { shortId?: string; id: string },
	registration: RegistrationState | null,
	t: Translator,
	now: Date = new Date(),
): EventCta {
	const href = `/events/${event.shortId || event.id}`;
	const stage = stageOf(event, now);

	if (registration) {
		if (stage === "result") {
			return {
				label: t("events.list.cta.result"),
				href,
				variant: "ghost",
			};
		}
		const labelByState: Record<RegistrationState, string> = {
			APPROVED: t("events.list.reg.approved"),
			PENDING: t("events.list.reg.pending"),
			WAITLISTED: t("events.list.reg.waitlisted"),
		};
		return {
			label: `✓ ${labelByState[registration]}`,
			href,
			variant: "ghost",
		};
	}

	const seats = remainingSeats(event, now);
	switch (stage) {
		case "signup":
			return {
				label:
					seats === null
						? t("events.list.cta.signup")
						: `${t("events.list.cta.signup")} · ${t("events.list.cta.seatsLeft", { n: seats })}`,
				href,
				variant: "primary",
			};
		case "soon":
			return { label: t("events.list.cta.soon"), href, variant: "ghost" };
		case "live":
			return { label: t("events.list.cta.live"), href, variant: "ghost" };
		case "result":
			return {
				label: t("events.list.cta.result"),
				href,
				variant: "ghost",
			};
	}
}

/** 投稿 CTA 需要的活动行字段（列表 payload 全行返回，均可能缺省） */
export interface SubmissionCtaEvent {
	type?: string | null;
	requireProjectSubmission?: boolean | null;
	submissionsEnabled?: boolean | null;
	submissionsOpen?: boolean | null;
	shortId?: string;
	id: string;
}

/** 投稿 CTA 判定结果：href + 取词 key（无作品→提交作品 /new；有作品→修改作品 /edit） */
export interface SubmissionCta {
	href: string;
	labelKey: "events.list.cta.submitWork" | "events.list.cta.editWork";
}

/**
 * DEF-CROSS-02（B1）：分发表 submission 分支——卡片层「提交作品」入口判定。
 *
 * 口径与详情页 EventActionSidebar/MobileCTA 一致（MAIN 裁定）：
 * - 报名 APPROVED（PENDING 旁路属 DEF-EVENTS-007 B2 后端票，前端不放开）
 * - 投稿开放：插件 submissionsEnabled（HACKATHON/requireProjectSubmission 缺省
 *   开启，复用 isEventSubmissionsEnabled 单一判定源）且 submissionsOpen 闸未关
 * - DEF-EVENTS-034（G03）：传 mySubmission（GET /api/user/registrations
 *   每项 mySubmission，本人在该活动最新一条投稿）时分流 /edit——原版
 *   community 卡片语义「无作品直达 /new，有作品按权限到 /edit」。
 * 返回 null = 不可投（卡片不渲染投稿 CTA），文案由调用方取 labelKey。
 */
export function eventSubmissionCta(
	event: SubmissionCtaEvent,
	registrationStatus?: string | null,
	mySubmission?: { id: string } | null,
): SubmissionCta | null {
	if (registrationStatus !== "APPROVED") return null;
	if (!isEventSubmissionsEnabled(event)) return null;
	if (event.submissionsOpen === false) return null;
	const base = `/events/${event.shortId || event.id}/submissions`;
	return mySubmission
		? {
				href: `${base}/${mySubmission.id}/edit`,
				labelKey: "events.list.cta.editWork",
			}
		: { href: `${base}/new`, labelKey: "events.list.cta.submitWork" };
}

/**
 * 报名数一行文案（原型 countLine）：
 * soon → 「题目定下来就开放报名」；有报名 → 「已有 N 人报名」；否则「还没人报名」。
 */
export function eventCountLine(
	event: StageEvent,
	t: Translator,
	now: Date = new Date(),
): string {
	if (stageOf(event, now) === "soon") {
		return t("events.list.countSoon");
	}
	if (event._count.registrations > 0) {
		return t("events.list.countJoined", { n: event._count.registrations });
	}
	return t("events.list.countNone");
}

/** 状态 → 时间线阶段标签文案（原型 STAGE_TAG） */
export function stageTagLabel(stage: EventStage, t: Translator) {
	const keys: Record<EventStage, string> = {
		signup: "events.list.stage.signup",
		soon: "events.list.stage.soon",
		live: "events.list.stage.live",
		result: "events.list.stage.result",
	};
	return t(keys[stage]);
}
