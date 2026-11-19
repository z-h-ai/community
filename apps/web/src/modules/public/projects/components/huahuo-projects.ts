import { cn } from "@community/lib-shared/utils";

/**
 * B17 项目域四页（P061/P062/P102/P103，工单 IMPL-R1-11）共用的花火样式常量。
 * 本域私有（先例：B13 huahuo-organizations.ts / B06 account huahuo-events.ts
 * 各域独立维护，避免跨批 import）。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §3 版心 `.page`：max-width 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px。
 * - §2.2 文字层级：.h1 30/800/-.01em、.page-head p 14px muted 上 6px、
 *   .sec-title h3 20/800/-.01em、.h3 16/700、.crumb 13px muted。
 * - §10.2 卡片：.card surface 底 + 1px line + 圆角 24px + 内距 24px + --shadow；
 *   .card.soft（fill 底边透明）；.card.dashed（虚线 + 居中，空态标准容器）；
 *   可点卡 hover 升 --shadow-lg + 上移 2px；作品卡 .work 圆角 20px。
 * - §10.1 按钮：40px 胶囊 14px/600（.btn-primary orange + 两档橙投影、.btn-ghost、
 *   .btn-sm 32px/13px、disabled opacity .4 + not-allowed、active scale .97）。
 * - §10.3 输入：高 44px、横 14px、圆角 14px、边 1px line、底 var(--bg)；
 *   focus 橙边 + 0 0 0 3px rgba(217,119,87,.15) 环 + 底 #fff；
 *   .input.err 橙边 + orange-soft 底（D-7 错误橙，花火无红色系）。
 * - §10.5 标签：.tag 24px/横10px/12px/600；hot（orange-soft/orange-d）、
 *   warn（#FFF4D6/#8A6400）、ink（ink 底白字）。
 * - §10.4 分段器/页签选中 ink 底白字（C-05：selected ≠ primary，禁橙）。
 * - §9.4 吸顶面：rgba(250,250,248,.94)（--hh-glass-tabs）+ blur(10px)。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（account 壳无 bg-hh-bg，页内自挂） */
export const HH_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动左右 16px 上 12px、桌面左右 32px 上 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（详情区块标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内/表单分组标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：13px muted 辅文（空态/卡内说明） */
export const HH_MUTED_TEXT_EMPTY = "text-[13px] leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.crumb`：13px muted、gap 8px、链接 hover ink */
export const HH_CRUMB = "text-[13px] text-hh-muted";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.gcard` 语言：去内距 + 圆角裁切（列表卡/表单分组壳） */
export const HH_CARD_FLUSH =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级信息块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.2 可点卡 hover：升 --shadow-lg + 上移 2px */
export const HH_CARD_INTERACTIVE =
	"cursor-pointer transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §11.3 长表单推导：分组卡头（图标 + 标题 + 说明） */
export const HH_CARD_HEAD =
	"flex items-center gap-3 border-b border-hh-line px-4 py-4 md:px-6";

/** 值表 §11.3 长表单推导：分组卡内字段区（.form gap 18px） */
export const HH_CARD_BODY = "px-4 py-6 md:px-6";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（进行中/招募中） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（类型/编号） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn` 基类：40px 胶囊、横 18px、14px/600、disabled opacity .4、active scale .97 */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影（bg-none 压共享 Button 渐变） */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 升 --shadow-lg */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §10.4 `.pill` 容器：flex wrap gap 8px */
export const HH_PILLS = "flex flex-wrap items-center gap-2";

/**
 * 值表 §10.4 筛选 pill：32px、横 14px、13px/600、surface 底 + --shadow；
 * 选中 `.on` 底 ink 字白（C-05）、hover 底 fill。
 */
export const HH_FILTER_PILL =
	"inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap outline-none transition-[background-color,color,box-shadow] duration-200 ease-hh focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";

/** 值表 §10.4 pill 选中：ink 底白字 */
export const HH_FILTER_PILL_SELECTED =
	"bg-hh-selected text-hh-white hover:bg-hh-ink-2";

/** 值表 §10.4 pill 未选中：surface 底 + --shadow、hover 底 fill */
export const HH_FILTER_PILL_DEFAULT =
	"bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-none";

/**
 * 值表 §10.4 分段器 `.seg` 触发项：28px 高、横 12px、13px/600 muted；
 * 选中 ink 底白字（同 EventsTabs TAB_TRIGGER_CLASS 语言）。
 */
export const HH_TAB_TRIGGER =
	"inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold text-hh-muted whitespace-nowrap outline-none transition-colors duration-200 ease-hh hover:text-hh-ink focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:hover:text-hh-white disabled:pointer-events-none disabled:opacity-40";

/**
 * 值表 §10.3 `.input`：高 44px、横 14px、圆角 14px、1px line 边、底 var(--bg)；
 * focus 橙边 + 橙 15% 环 + 底 #fff；aria-invalid（.input.err）橙边 + orange-soft 底。
 * 页面侧覆写共享 Input/Textarea 基类（packages/ui 禁改，先例 EventSeriesForm）。
 */
export const HH_FIELD_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-[15px] text-hh-ink shadow-none placeholder:text-hh-muted focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";

export const HH_FIELD_TEXTAREA =
	"min-h-24 rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-3 text-[15px] leading-[1.6] text-hh-ink shadow-none placeholder:text-hh-muted focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";

/** 值表 §10.3 `.notice`：圆角 14px、orange-soft 底 orange-d 字、13px（错误/提示条） */
export const HH_NOTICE =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §11.3 长表单推导：字段错误文字橙系（覆盖红色旧口径，D-7） */
export const HH_DANGER_TEXT = "text-hh-orange-d";

/** 值表 §10.3 多选 chip 选中语言（.chips :checked + span）：orange 底白字 */
export const HH_CHIP_SELECTED =
	"border-transparent bg-hh-primary text-hh-white";

/** 值表 §10.3 chip 默认：fill 底 muted 字、1px line 边 */
export const HH_CHIP_DEFAULT =
	"border-hh-line bg-hh-fill text-hh-muted hover:text-hh-ink";

/** 值表 §9.4 吸顶面（.tabs）：rgba(250,250,248,.94) + blur(10px) */
export const HH_STICKY_GLASS = "bg-hh-glass-tabs backdrop-blur-[10px]";
