import { cn } from "@community/lib-shared/utils";

/**
 * 活动列表页（P088 重构）私有样式常量 · 按花火参考原型 events.html 还原。
 *
 * 原型出处与值表（docs/design-system/rules/huahuo-derived-v1.md）对照：
 * - §10.8 `.feat` 推荐大卡 + 海报投影 + `.dots`（8px→24px 橙胶囊，原型 events.html
 *   页内 style：220px 1fr / gap 32px / padding 28px；移动 110px / 16px / 18px）
 * - §10.4 `.bar` 工具栏：flex wrap；`.bar select` 34px 胶囊覆盖 token 版
 *   （原生 select，原型口径）；`.seg` 视图切换（28px 高、选中 ink 底白字）
 * - 原型 `.tl` 时间线：容器 padding-left 28px + 2px 竖线（left 7px）；行卡
 *   grid 84px 1fr auto（移动 64px 1fr、CTA 换行占满）、圆点 12px 骑线
 *   （left -26px），signup/live 态橙点
 * - 原型 `.gcard`/`.card dashed`：空态容器复用 account/events HH_CARD_DASHED 同值
 */

/** 原型 `.bar`：工具栏 flex wrap（搜索 flex-1 min-width 200px） */
export const HH_BAR = "mb-2 flex flex-wrap items-center gap-2.5";

/** 搜索壳：相对定位放图标，宽度规则同原型 `.bar .search` */
export const HH_BAR_SEARCH_SHELL = "relative min-w-[200px] flex-1";

/**
 * 原型 `.bar select`：34px 胶囊、无边框、surface 底 + --shadow、13px。
 * 值表 §10.4 明确 `.bar select` 覆盖 §10.3 token 版 select（44px 带边）。
 */
export const HH_BAR_SELECT =
	"h-[34px] cursor-pointer rounded-full border-0 bg-hh-surface px-3 text-[13px] text-hh-ink shadow-hh outline-none transition-[box-shadow] duration-200 ease-hh focus-visible:shadow-[var(--hh-focus-ring)]";

/** 原型 `.seg`：视图切换容器 */
export const HH_SEG =
	"inline-flex rounded-full bg-hh-surface p-[3px] shadow-hh";

/** 原型 `.seg button`：28px 高、13px/600、muted */
export const HH_SEG_TRIGGER =
	"h-7 cursor-pointer rounded-full border-0 bg-transparent px-3 text-[13px] font-semibold text-hh-muted outline-none transition-[background,color] duration-200 ease-hh focus-visible:shadow-[var(--hh-focus-ring)]";

/** 原型 `.seg button.on`：选中 ink 底白字（C-05） */
export const HH_SEG_TRIGGER_ON = "bg-hh-selected text-hh-white";

/** 原型 `.dots`：轮播点容器 */
export const HH_DOTS = "mt-[18px] flex gap-1.5";

/** 原型 `.dots button`：8px 圆点，激活展开 24px 橙胶囊 */
export const HH_DOTS_BTN =
	"h-2 w-2 cursor-pointer rounded-full border-0 bg-hh-line p-0 transition-[width,background-color] duration-200 ease-hh";

export const HH_DOTS_BTN_ON = "w-6 bg-hh-primary";

/**
 * 原型 `.tl` 时间线容器：padding-left 28px + ::before 2px 竖线（left 7px、
 * top/bottom 8px）；grid gap 14px。
 */
export const HH_TL =
	"relative grid gap-3.5 pl-7 before:absolute before:top-2 before:bottom-2 before:left-[7px] before:w-0.5 before:bg-hh-line before:content-['']";

/**
 * 原型 `.tl .ev` 行卡：grid 84px 1fr auto（移动 64px 1fr、CTA `grid-column: 1/-1`
 * 换行占满）、gap 22px（移动 14px）、padding 16px 20px 16px 16px；::before
 * 12px 圆点骑线（left -26px、top 50%）。
 */
export const HH_TL_ROW =
	"relative grid grid-cols-[64px_1fr] items-center gap-3.5 rounded-[24px] border border-hh-line bg-hh-surface py-4 pr-5 pl-4 shadow-hh " +
	"lg:grid-cols-[84px_1fr_auto] lg:gap-[22px] " +
	"before:absolute before:top-1/2 before:left-[-26px] before:mt-[-6px] before:size-3 before:rounded-full before:border-2 before:border-hh-muted before:bg-hh-surface before:content-['']";

/** 原型 `.tl .ev.live::before`：圆点实心橙（signup/live 活跃态） */
export const HH_TL_ROW_LIVE = "before:border-hh-primary before:bg-hh-primary";

/** 原型 `.tl .poster`：12px 圆角；移动 1:1、≥901px 3:4 */
export const HH_TL_POSTER =
	"aspect-square w-full overflow-hidden rounded-[12px] bg-hh-fill lg:aspect-[3/4]";

/** 原型 `.ev .meta-l`：13px muted 元信息行 */
export const HH_META_L = "text-[13px] leading-[1.6] text-hh-muted";

/** 原型 `.card.feat`：推荐大卡 220px 1fr（移动 110px 1fr）/ gap 32px（16px）/ padding 28px（18px）；lg 垂直居中（style.css .card.feat align-items:center） */
export const HH_FEAT =
	"grid grid-cols-[110px_1fr] items-center gap-4 rounded-[24px] border border-hh-line bg-hh-surface p-[18px] shadow-hh lg:grid-cols-[220px_1fr] lg:items-center lg:gap-8 lg:p-7";

/** 原型 `.feat .poster`：海报投影 0 14px 32px rgba(20,20,19,.16)；img 是 absolute，高度由调用方给（aspect 或行高拉伸） */
export const HH_FEAT_POSTER =
	"relative overflow-hidden rounded-[16px] shadow-[0_14px_32px_rgba(20,20,19,0.16)]";

/** 原型推荐大卡标题（.h2 22px/800，移动 18px——RWD-10） */
export const HH_FEAT_TITLE =
	"text-lg leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink lg:text-[22px]";

/** 原型推荐大卡描述：14px muted（移动隐藏——.hide-m） */
export const HH_FEAT_DESC =
	"mt-3.5 hidden text-sm leading-[1.6] text-hh-muted lg:block";

/** 月份分组标题（原型：h3 20px/800 + muted 13px/500 计数） */
export const HH_MONTH_HEAD =
	"mt-7 mb-3.5 flex items-baseline gap-2 text-base leading-[1.3] font-bold text-hh-ink lg:text-xl lg:font-extrabold lg:tracking-[-0.01em]";

export const HH_MONTH_COUNT = "text-[13px] font-medium text-hh-muted";

/** 时间线行卡 CTA 移动换行占满（原型 `.tl .ev > .btn { grid-column: 1/-1 }`） */
export const HH_TL_CTA_CELL = "col-span-full lg:col-span-1";

/** 行内 CTA（原型 .btn.btn-sm 语言，复用值表 §10.1 btn-sm 32px） */
export const HH_TL_CTA =
	"inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold outline-none transition-[background,color,box-shadow] duration-200 ease-hh";

export const HH_TL_CTA_PRIMARY = cn(
	HH_TL_CTA,
	"bg-hh-primary text-hh-white shadow-hh-primary hover:bg-hh-orange-d",
);

export const HH_TL_CTA_GHOST = cn(
	HH_TL_CTA,
	"border border-hh-line bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill",
);
