import { cn } from "@community/lib-shared/utils";

/**
 * B21 工具域（P109 /tools/agenda-generator，工单 IMPL-R1-14 白名单内）
 * 本批私有的花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布 #FAFAF8；§3 `.main/.page` 版心 1040px（移动 16px/12px、桌面 32px/36px）。
 * - §2.2 文字层级（.h1 30/800/-.01em、.page-head p 14px muted、.sec-title h3 20/800、
 *   .h3 16/700、.kicker 12/700/.14em、.num 30/800/1.1 var(--en)）。
 * - §10.2 卡片（.card 24px/内距 24px、.card.soft、.card.dashed 空态标准容器、
 *   可点卡 hover -2px/--shadow-lg）。
 * - §10.5 标签四族（默认/hot/warn/ink）+ §1.2 #FFF4D6/#8A6400 唯一警告对。
 * - §10.1 按钮（.btn 40px 胶囊、.btn-primary orange + 两档投影、.btn-ghost、
 *   .btn-sm 32px/13px、大号 CTA 46px 推导、disabled opacity .4、active scale .97、
 *   图标钮 = .btn-ghost .btn-sm 方形推导）。
 * - §10.3 输入/文本域（44px/圆角 14、focus 橙边 + 0 0 0 3px 橙 15% 环、textarea 96px、
 *   .field label 13px/700）。
 * - §10.4 分段器/页签选中语言（选中 = ink 底白字，C-05：selected≠primary）。
 * - §11.4 / §1.3 布尔开关选中橙（压共享 Switch 靛蓝）。
 * 常量族与 B18 huahuo-tasks.ts / B13 huahuo-organizations.ts 同值不同名：
 * 工具域独立维护避免跨批 import（样板先例，详见样板注释）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（(main) 壳 body 走旧 --bg-main #FAFAF9，页内自挂） */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px（lg=901px） */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页面主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文（说明/空态副文） */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.kicker` 字距的卡内分组标签：12px/700/.14em/uppercase/muted */
export const HH_CARD_LABEL =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-muted";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级信息块） */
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

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（高亮/进行中） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对；花火无红色系） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（featured/进行中） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn` 基类：40px 胶囊、横 18px、14px/600、disabled opacity .4、active scale .97 */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影（bg-none 压掉共享 Button 渐变，D-8 语义链不改本体） */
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

/** 值表 §10.1 大号 CTA（推导值，源 event.js:51 内联用法）：46px 高、宽 100% */
export const HH_BTN_LG = "h-[46px] w-full text-base";

/** 值表 §10.1 行内图标钮（推导值，.btn-ghost .btn-sm 方形派生）：32px 圆、--shadow、muted 图标 */
export const HH_BTN_ICON =
	"inline-flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full border-0 bg-hh-surface text-hh-muted shadow-hh transition-[box-shadow,color] duration-200 ease-hh outline-none hover:text-hh-orange-d focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]";

/** 值表 §10.3 `.field label`：13px/700、下距 8px（必填 em 橙由调用方叠加） */
export const HH_FIELD_LABEL = "text-[13px] font-bold text-hh-ink";

/** 值表 §10.3 `.input`：44px/圆角 14/1px line/底 bg；focus 橙边+橙 15% 环 */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none";

/** 值表 §10.3 `.textarea`：高 96px、padding 12px 14px、圆角 14；focus 同输入族 */
export const HH_TEXTAREA =
	"min-h-24 rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-3 text-sm leading-[1.6] text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15";

/**
 * 值表 §10.4 分段器/页签（`.seg`/`.tabs`）选中语言：容器 surface + --shadow +
 * 圆角 999 + padding 3px；触发器 28px 高、圆角 999、13px/600、未选中 muted；
 * 选中 = ink 底白字（C-05：selected≠primary）。作用域覆盖共享 TabsList/TabsTrigger。
 */
export const HH_TABS_LIST =
	"max-w-full gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh no-scrollbar";
export const HH_TABS_TRIGGER =
	"h-8 rounded-full border-transparent px-3 text-[13px] font-semibold text-hh-muted shadow-none transition-[background,color] duration-200 ease-hh data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none data-[state=active]:font-semibold hover:bg-hh-fill hover:text-hh-ink data-[state=active]:hover:bg-hh-selected data-[state=active]:hover:text-hh-white";

/** 值表 §1.3/§11.4 布尔开关选中橙（作用域覆盖共享 Switch 的 data-[state=checked]:bg-primary 靛蓝） */
export const HH_SWITCH =
	"data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";

/** 值表 §10.9 打印稿取景框（推导值，.card 语言收窄）：surface 壳、圆角 16、1px line */
export const HH_PREVIEW_FRAME =
	"overflow-hidden rounded-[16px] border border-hh-line bg-hh-surface";

/** 值表 §10.2 骨架占位（推导值）：surface 卡壳 + fill 条 */
export const HH_SKELETON_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-none";
export const HH_SKELETON_BAR = "h-4 animate-pulse rounded-full bg-hh-fill";
