"use client";

import {
	HH_PILL,
	HH_PILLS,
	HH_PILL_ON,
} from "@/modules/account/events/components/huahuo-events";
import { cn } from "@community/lib-shared/utils";
import { useTranslations } from "next-intl";
import type { EventStage } from "../lib/event-stage";

export type StageFilter = "all" | EventStage;

const STAGE_ORDER: StageFilter[] = ["all", "signup", "soon", "live", "result"];

interface EventStagePillsProps {
	value: StageFilter;
	onChange: (value: StageFilter) => void;
	/** 各档计数（原型 pills 无计数，纯文案——保持原型口径，可省略） */
	counts?: Partial<Record<StageFilter, number>>;
}

/**
 * 原型 FILTERS 五档 pills：全部/报名中/即将开放/进行中/已结束。
 * 原型 `ing` 合并 confirm/live/vote 三态；本模型四态直接一一对应。
 */
export function EventStagePills({ value, onChange }: EventStagePillsProps) {
	const t = useTranslations();

	const labelFor = (stage: StageFilter) => {
		if (stage === "all") return t("events.list.stageAll");
		return t(`events.list.stage.${stage}`);
	};

	return (
		<div
			data-testid="events-stage-pills"
			className={cn(HH_PILLS, "my-3")}
			role="group"
			aria-label={t("events.list.stageFilterLabel")}
		>
			{STAGE_ORDER.map((stage) => (
				<button
					key={stage}
					type="button"
					aria-pressed={value === stage}
					onClick={() => onChange(stage)}
					className={cn(HH_PILL, value === stage && HH_PILL_ON)}
				>
					{labelFor(stage)}
				</button>
			))}
		</div>
	);
}
