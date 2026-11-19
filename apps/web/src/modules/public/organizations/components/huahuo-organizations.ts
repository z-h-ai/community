import { cn } from "@community/lib-shared/utils";

/**
 * B13 组织发现与成员导航四页（P094/P097/P098/P099）及页内组件
 * （modules/public/organizations/ 组件族，工单 IMPL-R1-09 白名单内）
 * 本批私有的花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心（.main/.page 1040px、移动 16px 侧距 + 12px 上距）、
 *   §2.2 文字层级（.h1 30/800/-.01em、.page-head p 14px muted、.h3 16/700、
 *   .kicker 12/700/.14em orange、.num 30/800/1.1 var(--en)）。
 * - §10.2 卡片（.card 24px/内距 24px、.card.soft、.card.dashed 空态标准容器、
 *   可点卡 hover 两行 -2px/--shadow-lg）、§10.5 标签三色（默认/hot/warn/ink）。
 * - §10.1 按钮（.btn 40px 胶囊、.btn-primary orange + 两档投影、.btn-ghost、
 *   .btn-sm 32px/13px）、§10.3 输入 focus（橙边 + 0 0 0 3px 橙 15% 环）、
 *   §10.4 分段器/页签选中语言（选中 = ink 底白字，C-05：selected≠primary）。
 * - §9.4/§6 移动吸顶 tabs：rgba(250,250,248,.94) + blur(10px) +
 *   0 8px 12px -10px rgba(20,20,19,.12)（style.css:389 后置覆盖值）。
 * 常量族与 B10 huahuo-profile.ts 同值不同名：公开域独立维护避免跨批 import
 * （先例：auth 域 huahuo-form.tsx 与 profile 常量各自独立）。
 */

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px（lg=901px） */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页面主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.kicker`：12px/700/.14em/uppercase/var(--en)（=Manrope）/orange */
export const HH_KICKER =
	"font-brand text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文（说明/空态副文） */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级统计/信息块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.2 可点卡 hover：升 --shadow-lg + 上移 2px */
export const HH_CARD_INTERACTIVE =
	"cursor-pointer transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（开放/进行中） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对；花火无红色系） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（featured/精选） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn` 基类：40px 胶囊、横 18px、14px/600、disabled opacity .4、active scale .97 */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影（bg-none 压掉共享 Button 渐变） */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 升 --shadow-lg（底色不变） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §10.1 图标按钮（推导，同 .btn-ghost 语言的 32px 圆形） */
export const HH_BTN_ICON_SM = "size-8 gap-0 px-0";

/**
 * 值表 §10.3 `.search`：高 44px、横 16px、圆角 16px、surface 底、--shadow、
 * 无边框；focus 换橙边 + 0 0 0 3px rgba(217,119,87,.15) 环 + 底 #fff。
 */
export const HH_SEARCH_INPUT =
	"h-11 w-full rounded-[16px] border border-transparent bg-hh-surface pl-11 pr-4 text-sm text-hh-ink shadow-hh placeholder:text-hh-muted focus:border-hh-orange focus:bg-hh-surface focus:shadow-[var(--hh-focus-ring)] focus:outline-none";

/** 值表 §10.4 `.pill`：32px、横 14px、13px/600、surface 底、--shadow、无边框；hover 底 fill */
export const HH_PILL =
	"inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-colors duration-200 ease-hh outline-none hover:bg-hh-fill focus-visible:shadow-[var(--hh-focus-ring)] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none active:scale-[0.97]";

/**
 * 值表 §1.3/§10.4 页内 tab / 分段器选中语言：未选中 muted、hover 底 fill、
 * 选中 = ink 底白字（C-05：selected≠primary，列表页签/筛选选中禁橙）。
 */
export const HH_TAB_ITEM_UNSELECTED =
	"text-hh-muted hover:bg-hh-fill hover:text-hh-ink";
export const HH_TAB_ITEM_SELECTED = "bg-hh-ink text-hh-white shadow-none";

/**
 * 值表 §9.4/§6 移动吸顶 tabs 底（style.css:389 后置覆盖）：rgba(250,250,248,.94)
 * + blur(10px) + 0 8px 12px -10px rgba(20,20,19,.12) 投影。
 */
export const HH_STICKY_TABS_SURFACE =
	"bg-hh-glass-tabs shadow-hh-tabs backdrop-blur-[10px]";

/**
 * 值表 §10.3 `.notice`：横 16px、上 12px、圆角 14px、13px、orange-soft 底
 * orange-d 字（整页/区块错误提示标准容器）。
 */
export const HH_NOTICE =
	"rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §10.3 多选 chip 选中语言（.chips :checked + span）：orange 底白字 */
export const HH_CHIP_SELECTED =
	"border-transparent bg-hh-primary text-hh-white";

/** 值表 §10.3 chip 默认：fill 底 muted 字、1px line 边 */
export const HH_CHIP_DEFAULT =
	"border-hh-line bg-hh-fill text-hh-muted hover:text-hh-ink";
