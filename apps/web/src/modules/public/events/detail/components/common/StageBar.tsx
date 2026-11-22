"use client";

import { stageOf } from "@/modules/public/events/lib/event-stage";
import type { EventData } from "../types";

/**
 * 阶段条（值表 §10.7 `.stagebar`，style.css:240-247/273-274）：
 * grid 5 列 gap 6px、单项 padding-top 18px 字 13px、顶部 6px 圆角条
 * （未到 fill / 已完成 ink / 当前 orange）、small 12px en muted；
 * 移动字 11px、small 隐藏、gap 4px。
 *
 * EV-1（T-EVENTS-V31-02）：small 子标签由固定英文改为各阶段日期
 * （原型 event.js:77 `<small>${E.stageText[k]}</small>`，app.js:19
 * 口径 `M.D – M.D` / `M.D HH:mm`）；stagebar 下方补当前阶段说明卡
 * （原型 .banner，style.css:248：orange-soft 底 20px 圆角 18px 22px）。
 */
const STAGES = [
	{ key: "signup", label: "报名", en: "Signup" },
	{ key: "soon", label: "待开始", en: "Standby" },
	{ key: "live", label: "进行中", en: "Live" },
	{ key: "vote", label: "投票", en: "Vote" },
	{ key: "result", label: "已结束", en: "Result" },
] as const;

/** 当前阶段说明卡文案（原型 event.js:74 tip，按应用 4+1 态裁剪改写） */
const STAGE_TIP: Record<
	string,
	{ title: string; desc: string; dot?: boolean }
> = {
	signup: {
		title: "报名中",
		desc: "报名开放中，截止后由组织者确认名单，结果将通知到你。",
	},
	soon: {
		title: "即将开始",
		desc: "活动即将开始，记得提前安排时间到场签到。",
	},
	live: {
		title: "活动进行中",
		desc: "做完就上传作品，审核通过后进入现场投票。",
		dot: true,
	},
	vote: {
		title: "现场投票中",
		desc: "为你喜欢的作品投票，排行随现场投票实时更新。",
		dot: true,
	},
	result: {
		title: "比赛结果已公布",
		desc: "恭喜获奖的队伍！所有作品都在下方排行里。",
	},
};

/**
 * 业务时区（Asia/Shanghai）墙上时钟分量 → `M.D` / `M.D HH:mm`。
 * 与 shared/format-event-date 同口径（SSR/CSR 逐字符一致）；
 * 该文件不在本票白名单，故内联同口径实现。
 */
function wallParts(dateString: string) {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone: "Asia/Shanghai",
		hourCycle: "h23",
		month: "numeric",
		day: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	}).formatToParts(new Date(dateString));
	const get = (type: string) =>
		parts.find((part) => part.type === type)?.value ?? "";
	return {
		month: Number(get("month")),
		day: Number(get("day")),
		hour: get("hour"),
		minute: get("minute"),
	};
}

/** `M.D`（日粒度，报名截止用） */
function fmtDay(dateString: string): string {
	const p = wallParts(dateString);
	return `${p.month}.${p.day}`;
}

/** `M.D HH:mm`（时刻，开始/结束用） */
function fmtTime(dateString: string): string {
	const p = wallParts(dateString);
	return `${p.month}.${p.day} ${p.hour}:${p.minute}`;
}

export function StageBar({ event }: { event: EventData }) {
	const stage = stageOf({
		status: event.status,
		startTime: event.startTime,
		endTime: event.endTime,
		registrationOpen: event.registrationOpen,
		registrationDeadline: event.registrationDeadline ?? null,
		maxAttendees: event.maxAttendees ?? null,
		_count: { registrations: (event.registrations ?? []).length },
	});
	// G-12（T-EVENTS-V31-01）vote 列联动：stageOf 因缺投票时间窗字段裁成 4 态
	// （vote 列原为死列）。推导口径（登记）：活动时间已过但 status 仍为
	// PUBLISHED = 投票/评审期 → vote 列点亮；status=COMPLETED → result 列点亮。
	// 其余阶段映射不变（stageOf 语义零改动）。
	// SEOE-2（T-EVENTS-V32-04）：投票窗口仅对 HACKATHON 语义成立——非黑客松
	// 活动结束后 stage 直接落 result（「已结束」列点亮），不再误亮「现场投票中」。
	const isVotePhase =
		event.type === "HACKATHON" &&
		stage === "result" &&
		event.status === "PUBLISHED" &&
		new Date().getTime() >= new Date(event.endTime).getTime();
	const activeIndex = STAGES.findIndex(
		(item) => item.key === (isVotePhase ? "vote" : stage),
	);

	// EV-1：各列日期子标签（数据源=活动时间字段）
	const stageDates: Record<string, string> = {
		signup: fmtDay(event.registrationDeadline ?? event.startTime),
		soon: fmtTime(event.startTime),
		live: fmtTime(event.startTime),
		vote: fmtTime(event.endTime),
		result: fmtTime(event.endTime),
	};

	// EV-1：当前阶段说明卡（vote 联动与列激活同口径）
	// SEOE-2：非黑客松结束后「已结束」说明卡用中性文案
	//（STAGE_TIP.result 的获奖语境只对黑客松成立）
	const tip = isVotePhase
		? STAGE_TIP.vote
		: stage === "result" && event.type !== "HACKATHON"
			? {
					title: "活动已结束",
					desc: "感谢大家的参与，期待下次活动再见！",
				}
			: STAGE_TIP[stage];

	return (
		<div>
			<div
				className="grid grid-cols-5 gap-1"
				data-testid="event-stagebar"
				role="img"
				aria-label="活动阶段进度"
			>
				{STAGES.map((item, index) => {
					const isDone = activeIndex > index;
					const isOn = activeIndex === index;
					return (
						<div
							key={item.key}
							className={`relative pt-[18px] text-[11px] lg:text-[13px] ${isOn ? "text-hh-orange-d" : "text-hh-ink"}`}
						>
							{/* ::before 6px 圆角条：done=ink / on=orange / 未到 fill */}
							<span
								aria-hidden="true"
								className={`absolute top-0 right-0 left-0 h-1.5 rounded-[6px] ${
									isOn
										? "bg-hh-orange"
										: isDone
											? "bg-hh-ink"
											: "bg-hh-fill"
								}`}
							/>
							<b className="block font-bold">{item.label}</b>
							<small className="hidden font-brand text-xs text-hh-muted lg:block">
								{stageDates[item.key]}
							</small>
						</div>
					);
				})}
			</div>
			{/* EV-1：当前阶段说明卡（原型 .banner，style.css:248） */}
			{tip ? (
				<div
					className="mt-4 flex flex-wrap items-center gap-4 rounded-[20px] bg-hh-orange-soft px-[22px] py-[18px]"
					data-testid="stage-tip"
				>
					{tip.dot ? (
						<span
							aria-hidden="true"
							className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-hh-orange"
						/>
					) : null}
					<div className="min-w-[200px] flex-1">
						<b className="text-[17px] font-bold text-hh-ink">
							{tip.title}
						</b>
						<p className="mt-0.5 text-[13px] text-hh-muted">
							{tip.desc}
						</p>
					</div>
				</div>
			) : null}
		</div>
	);
}
