"use client";

import { stageOf } from "@/modules/public/events/lib/event-stage";
import type { EventData } from "../types";

/**
 * 阶段条（值表 §10.7 `.stagebar`，style.css:240-247/273-274）：
 * grid 5 列 gap 6px、单项 padding-top 18px 字 13px、顶部 6px 圆角条
 * （未到 fill / 已完成 ink / 当前 orange）、small 12px en muted；
 * 移动字 11px、small 隐藏、gap 4px。
 */
const STAGES = [
	{ key: "signup", label: "报名", en: "Signup" },
	{ key: "soon", label: "待开始", en: "Standby" },
	{ key: "live", label: "进行中", en: "Live" },
	{ key: "vote", label: "投票", en: "Vote" },
	{ key: "result", label: "已结束", en: "Result" },
] as const;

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
	const isVotePhase =
		stage === "result" &&
		event.status === "PUBLISHED" &&
		new Date().getTime() >= new Date(event.endTime).getTime();
	const activeIndex = STAGES.findIndex(
		(item) => item.key === (isVotePhase ? "vote" : stage),
	);

	return (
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
							{item.en}
						</small>
					</div>
				);
			})}
		</div>
	);
}
