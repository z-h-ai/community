import { cn } from "@community/lib-shared/utils";

/**
 * B22 P017 /admin/debug 域私有花火常量（工单 IMPL-R2-13 白名单内）。
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布 #FAFAF8、§2.2 .h1/.page-head p、§10.2 .card/.card.soft、
 * - §10.7 .row 行列表（padding 10px 0、下边 1px line）、§10.5 .tag 胶囊族、
 * - §11.1 管理版型推导（SPC-02）+ D-7：全批零红零绿零靛蓝（布尔真值用 orange-d，
 *   假值用 muted；花火无红/绿状态色）。
 * 常量族与 config/dashboard/emails 各域同值不同名（勿跨批 import，先例 huahuo-tasks.ts）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8 */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页面主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（卡组标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（演示身份摘要次级块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.7 `.row` 行列表：flex 居中、padding 10px 0、下边 1px line、末行去边 */
export const HH_ROW =
	"flex items-center justify-between gap-3 border-b border-hh-line py-2.5 last:border-b-0 last:pb-0";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（布尔真值；D-7 零红零绿） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.ink`：ink 底白字（角色代码等强调元信息） */
export const HH_TAG_INK = cn(
	HH_TAG,
	"bg-hh-ink text-hh-white font-mono normal-case",
);

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字语言，矩阵计数用） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §2.2 `.kicker` 字距的分组标签：12px/700/.14em/uppercase/muted */
export const HH_CARD_LABEL =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-muted";

/** 布尔真值文字（D-7：原 text-green-600 → orange-d 深橙） */
export const HH_BOOL_TRUE = "text-[13px] font-semibold text-hh-orange-d";

/** 布尔假值文字（D-7：原 text-red-600 → muted，花火无红色系） */
export const HH_BOOL_FALSE = "text-[13px] font-semibold text-hh-muted";

/** 键名等宽元信息（原 bg-gray-100 code → fill 底胶囊语言） */
export const HH_CODE_CHIP =
	"inline-flex items-center rounded-full bg-hh-fill px-2.5 py-0.5 font-mono text-xs text-hh-ink";
