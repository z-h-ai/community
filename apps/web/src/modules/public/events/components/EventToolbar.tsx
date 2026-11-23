"use client";

import { cn } from "@community/lib-shared/utils";
import { MagnifyingGlassIcon } from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import {
	HH_BAR,
	HH_BAR_SEARCH_SHELL,
	HH_BAR_SELECT,
	HH_SEG,
	HH_SEG_TRIGGER,
	HH_SEG_TRIGGER_ON,
} from "./huahuo-events-list";

export type EventListView = "tl" | "grid";
export type EventListSort = "near" | "hot";

interface EventToolbarProps {
	query: string;
	onQueryChange: (value: string) => void;
	type: string;
	onTypeChange: (value: string) => void;
	/** 数据里实际出现的类型集合（原型：去重 EVENTS.map(e => e.type)） */
	typeOptions: string[];
	sort: EventListSort;
	onSortChange: (value: EventListSort) => void;
	view: EventListView;
	onViewChange: (value: EventListView) => void;
	/** 类型 label 渲染（复用 getEventTypeLabel 的调用侧闭包） */
	formatType: (value: string) => string;
}

/**
 * 原型 `.bar` 工具栏：搜索 + 类型下拉 + 排序下拉 + 时间线/网格视图切换。
 * 纯受控组件，状态在 EventListContent（客户端筛选，数据量小不走 API）。
 */
export function EventToolbar({
	query,
	onQueryChange,
	type,
	onTypeChange,
	typeOptions,
	sort,
	onSortChange,
	view,
	onViewChange,
	formatType,
}: EventToolbarProps) {
	const t = useTranslations();

	return (
		<div className={HH_BAR} data-testid="events-toolbar">
			<label className={HH_BAR_SEARCH_SHELL}>
				<span className="sr-only">{t("events.list.search")}</span>
				<MagnifyingGlassIcon
					aria-hidden="true"
					className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-hh-muted"
				/>
				<input
					value={query}
					onChange={(event) => onQueryChange(event.target.value)}
					placeholder={t("events.list.searchPlaceholder")}
					className="h-11 w-full rounded-[16px] border border-transparent bg-hh-surface pr-4 pl-11 text-sm text-hh-ink shadow-hh placeholder:text-hh-muted focus:border-hh-orange focus:bg-hh-surface focus:shadow-[var(--hh-focus-ring)] focus:outline-none"
				/>
			</label>

			<select
				aria-label={t("events.list.filterType")}
				value={type}
				onChange={(event) => onTypeChange(event.target.value)}
				className={HH_BAR_SELECT}
			>
				<option value="">{t("events.list.allTypes")}</option>
				{typeOptions.map((value) => (
					<option key={value} value={value}>
						{formatType(value)}
					</option>
				))}
			</select>

			<select
				aria-label={t("events.list.sort")}
				value={sort}
				onChange={(event) =>
					onSortChange(event.target.value as EventListSort)
				}
				className={HH_BAR_SELECT}
			>
				<option value="near">{t("events.list.sortNear")}</option>
				<option value="hot">{t("events.list.sortHot")}</option>
			</select>

			<div
				className={HH_SEG}
				role="group"
				aria-label={t("events.list.viewToggle")}
			>
				<button
					type="button"
					aria-pressed={view === "tl"}
					onClick={() => onViewChange("tl")}
					className={cn(
						HH_SEG_TRIGGER,
						view === "tl" && HH_SEG_TRIGGER_ON,
					)}
				>
					{t("events.list.viewTimeline")}
				</button>
				<button
					type="button"
					aria-pressed={view === "grid"}
					onClick={() => onViewChange("grid")}
					className={cn(
						HH_SEG_TRIGGER,
						view === "grid" && HH_SEG_TRIGGER_ON,
					)}
				>
					{t("events.list.viewGrid")}
				</button>
			</div>
		</div>
	);
}
