import { cn } from "@community/lib-shared/utils";

/**
 * B10 资料与关注域（P046 /me、P042 /me/edit 及其页内组件）本批私有的
 * 花火样式常量 · 工单 IMPL-R2-06。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心、§2.2 文字层级（.h1 30/800/-.01em、.sec-title 20/800、
 *   .h3 16/700、副文 14px muted）。
 * - §10.2 卡片：.card surface+1px line+24px 圆角+24px 内距+--shadow；
 *   .card.soft（fill 底）；.card.dashed（空态标准容器）；
 *   .card.hero（hero 内距 48px / 移动 28px 22px）。
 * - §10.5 标签：.tag 24px 高、12px/600；hot/warn/ink 三色（花火无红色系，
 *   warn #FFF4D6/#8A6400 是唯一警告色对）。
 * - §10.1 按钮：40px 胶囊基类与 primary/ghost 变体复用 auth 域
 *   huahuo-form.tsx 同值常量（只 import 不改，避免两份取值漂移）。
 * - §11.3 表单：`.input` 44px/圆角 14/1px line/focus 橙环；`.err` 橙边 +
 *   orange-soft 底；必填 em 橙色左 4px。共享基类 aria-invalid 红系由
 *   IMPL-S-05 统一处理，本批按 FIX-R2-03/R2-05 样板在页面侧以同值
 *   aria-invalid 变体覆盖（两端取值一致不漂移）。
 * - 资料版型（§10.2 推导，source: reference/huahuo/assets/app.js
 *   profileHTML + style.css:79/94/100/211-221）：avatar.lg 72px、
 *   .phead（avatar + .h1 + 14px muted 副文 + .acts btn-sm）、bio 段
 *   max-width 560px、.pstats（上 24px、内顶 20px、1px line 分隔、gap 40px、
 *   .num 30px/800 var(--en) + small muted）、.progress 6px 轨道 fill 底 +
 *   var(--orange) 填充、.badge 18px 圆角卡 + 40px orange-soft 圆形图标位、
 *   .trail 行（内距 16px 20px、gap 14px）。
 * - C-05 拆分口径：CTA 动作 = orange（HH_BTN_PRIMARY），选中态 = ink
 *   （HH_PILL_ON）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（壳层 TopBar 68px 桌面 / 56px 移动之外） */
export const HH_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §正文 `.main/.page`：版心 1040px 居中；移动左右 16px 上 12px、桌面左右 32px 上 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文 */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明 */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字 */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字 */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.4 危险区推导：ghost 按钮壳 + orange-d 动作文字（花火无红色系） */
export const HH_BTN_DANGER = "text-hh-orange-d";

/** 值表 §10.7 行列表（admin `.row`）：gap 12px、下边 1px line */
export const HH_ROW = "flex items-center gap-3 border-b border-hh-line py-3.5";

/** 值表 §10.7 `.row` 末行去边 */
export const HH_ROW_LAST = "border-b-0";

/** 值表 §10.4 `.pill`：32px、横 14px、13px/600、surface 底 + --shadow */
export const HH_PILL =
	"inline-flex h-8 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh outline-none transition-[background,color,box-shadow] duration-200 ease-hh hover:bg-hh-fill focus-visible:shadow-[var(--hh-focus-ring)]";

/** 值表 §10.4 `.pill.on`：选中 ink 底白字（C-05：选中态不是橙） */
export const HH_PILL_ON =
	"bg-hh-selected text-hh-white shadow-none hover:bg-hh-ink-2";

/** 值表 §10.3 `.input`：44px / 圆角 14 / 1px line / 底 bg；focus 橙边 + 橙环 */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none aria-invalid:ring-hh-orange/15";

/** 值表 §10.3 `.textarea`：96px 高、12px 14px 内距 */
export const HH_TEXTAREA = cn(HH_INPUT, "min-h-24 py-3");

/** 值表 §10.3 必填 `em`：橙色、左距 4px */
export const HH_REQUIRED_STAR = "ml-1 text-hh-orange";

/** 值表 §10.3 `.field label`：13px/700（错误态随 data-error 换橙深） */
export const HH_FIELD_LABEL = cn(
	"text-[13px] font-bold text-hh-ink",
	"data-[error=true]:text-hh-orange-d",
);

/** 值表 §10.3 `.field small`：12px muted 说明 */
export const HH_FIELD_HELP = "mt-1.5 text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3 字段错误：橙系文字（覆盖 FormMessage 默认 destructive） */
export const HH_FIELD_ERROR = "text-xs font-medium text-hh-orange-d";

/** 值表 §10.3 `.notice`：橙浅底提示条 */
export const HH_NOTICE =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §11.4 唯一警告色对：#FFF4D6 底 #8A6400 字（警示提示条） */
export const HH_NOTICE_WARN =
	"rounded-[14px] bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text";

/** 值表 §10.2 资料版型 `.phead`：avatar + 标题列 + 右侧动作，可换行 */
export const HH_PHEAD = "flex flex-wrap items-center gap-5";

/** 值表 §10.2 资料版型 `.phead .acts`：右侧动作按钮组 */
export const HH_PHEAD_ACTS = "flex flex-wrap gap-2";

/** 值表 §10.2 资料版型 `.avatar.lg`：72px（资料头头像） */
export const HH_AVATAR_LG = "size-[72px] text-[28px]";

/** 值表 §10.2 资料版型 bio 段：max-width 560px、上下 18px/14px */
export const HH_PROFILE_BIO =
	"my-[14px] mt-[18px] max-w-[560px] text-[15px] leading-[1.7] text-hh-ink";

/** 值表 §10.2 资料版型 `.pstats`：上 24px、内顶 20px、1px line 分隔、gap 40px */
export const HH_PSTATS =
	"mt-6 flex flex-wrap gap-6 border-t border-hh-line pt-5 lg:gap-10";

/** 值表 §10.2 资料版型 `.num`：30px/800/1.1、--en（=Manrope，font-brand） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §10.2 资料版型 `.pstats small`：12px muted */
export const HH_STAT_LABEL = "text-xs text-hh-muted";

/** 值表 §10.2 `.progress`：6px 轨道、fill 底、orange 填充 */
export const HH_PROGRESS_TRACK =
	"h-1.5 w-full overflow-hidden rounded-full bg-hh-fill";

/** 值表 §10.2 `.progress i`：orange 填充 */
export const HH_PROGRESS_FILL = "h-full rounded-full bg-hh-primary";
