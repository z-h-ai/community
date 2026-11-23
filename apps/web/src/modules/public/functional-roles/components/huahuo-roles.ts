import { cn } from "@community/lib-shared/utils";

/**
 * B19 职能角色目录页（P104 /roles，工单 IMPL-R2-12 白名单内）本批私有的
 * 花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心（.main/.page 1040px、移动 16px 侧距 + 12px 上距）、§2.2 文字层级
 *   （.h1 30/800/-.01em、.page-head p 14px muted、.h3 16/700）。
 * - §10.2 卡片（.card 24px/内距 24px、.card.soft、.card.dashed 空态标准容器、
 *   `.gcard` events.html:29「去内距 + 圆角裁切」）。
 * - §10.5 `.sp-item` 行卡（fill 底、圆角 14、横 12px）+ `.tag` 四族（默认/hot/warn/ink）
 *   + §1.2 #FFF4D6/#8A6400 唯一警告对。
 * - §10.3 输入/下拉（44px/圆角 14、focus 橙边 + 橙 15% 环）、`.field label` 13px/700、
 *   `.search` 44px/圆角 16/surface。
 * - §10.1 按钮（.btn-primary orange 两档投影、.btn-ghost、.btn-sm、disabled opacity .4）。
 * - §11.4 危险/错误 = orange-d 文字（D-7 全批零红，原 text-destructive 退出）。
 * 常量族与 B13/B15/B17/B18 同值不同名：角色目录域独立维护避免跨批 import。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（(main) 壳 body 走旧 --bg-main #FAFAF9，页内自挂） */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px（lg=901px） */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页头主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文（说明/空态副文） */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 12px muted（meta 行） */
export const HH_META = "text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3 `.field label`：13px/700（字段/分组标签） */
export const HH_GROUP_TITLE = "text-[13px] font-bold text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级信息块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.5 `.sp-item` 行卡：fill 底、圆角 14、横 12px 13px/700（角色目录条目；hover 底语言随 §1.1 --fill） */
export const HH_ROLE_ITEM =
	"rounded-[14px] border border-hh-line bg-hh-surface p-4 transition-[background-color,box-shadow,transform] duration-200 ease-hh hover:bg-hh-fill hover:shadow-hh";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full border-0 px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag` 派生：fill 底 ink 字（角色名次级强调档） */
export const HH_TAG_SOFT = cn(HH_TAG, "bg-hh-fill text-hh-ink");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（在任/生效） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.1 `.btn` 基类：40px 胶囊、横 18px、14px/600、disabled opacity .4、active scale .97 */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影（bg-none 压掉共享 Button 渐变，D-8 本体禁改） */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 底 fill + 升 --shadow-lg（压掉共享 outline 玻璃底） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（分页等次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §10.3 `.search`：高 44px、横 16px、圆角 16px、surface 底、--shadow、无边框；focus 橙边 + 橙环 */
export const HH_SEARCH_INPUT =
	"h-11 w-full rounded-[16px] border border-transparent bg-hh-surface pl-11 pr-4 text-sm text-hh-ink shadow-hh placeholder:text-hh-muted focus:border-hh-orange focus:bg-hh-surface focus:shadow-[var(--hh-focus-ring)] focus:outline-none";

/** 值表 §10.3 `.input`：44px/圆角 14/1px line/底 bg；focus 橙边+橙 15% 环（作用域覆盖共享 Input） */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none";

/** 值表 §10.3 `.select`（token 版）：44px/圆角 14/带边/底 bg（作用域覆盖共享 SelectTrigger） */
export const HH_SELECT_TRIGGER =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-0 text-sm text-hh-ink shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:ring-hh-orange/15 focus-visible:shadow-[var(--hh-focus-ring)] data-[placeholder]:text-hh-muted";

/** 值表 §11.4 错误说明文字：orange-d（D-7 零红，原 text-destructive 退出） */
export const HH_ERROR_TEXT = "text-[13px] leading-[1.6] text-hh-orange-d";
