import { cn } from "@community/lib-shared/utils";

/**
 * B06 活动管理链五页（P036/P032/P033/P031/P068）共用的花火样式常量 ·
 * 工单 IMPL-R1-03。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §10.2 卡片：.card surface 底 + 1px line 边 + 圆角 24px + 内距 24px + --shadow；
 *   .card.soft（fill 底无边框）；.card.dashed（虚线 + 居中 + padding 40px 24px，
 *   空态标准容器）。
 * - §10.1 按钮：40px 胶囊 14px/600（HH_BTN/HH_BTN_PRIMARY/HH_BTN_GHOST 复用
 *   auth 域 huahuo-form.tsx 同值常量，避免两份取值漂移）；btn-sm 32px/横14px/13px；
 *   disabled opacity .4 + cursor（§12 opacity 过渡修正）。
 * - §10.5 标签：.tag 24px/横10px/12px/600；.tag.hot（orange-soft/orange-d）、
 *   .tag.warn（#FFF4D6/#8A6400，唯一「警告」色对）、.tag.ink（ink 底白字）。
 *   花火无红色系（§1.2 清单无 error token），状态映射沿用 B01 已签收 EventCard
 *   的 hot/tag/tag.warn 三色口径。
 * - §10.4 筛选：.pill/.seg 选中 ink 底白字（C-05：selected=ink，primary=orange）。
 * - §10.7 行列表：admin .row padding 14px 0、gap 12px、下边 1px line、末行去边。
 * - §2.2 文字层级：.h1 30/800/-.01em、.sec-title h3 20/800/-.01em、.h3 16/700、
 *   .page-head 副文 14px muted 上 6px。
 * - §11.1 管理版型推导：危险操作不用红底按钮——行内动作文字用 var(--orange-d)，
 *   状态用 .tag.warn 标注（推导值，花火无 danger 定义）。
 * - 共享件（packages/ui Input/Select/Form 等）由 FIX-R2-03 唯一写者修复中，
 *   本批只正常消费，不在页面侧复刻输入框基类（登记依赖）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（壳层 TopBar 68px 桌面 / 56px 移动之外的区域） */
export const HH_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §正文 `.main/.page`：版心 1040px 居中；移动左右 16px 上 12px、桌面左右 32px 上 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页头标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted（页头副文） */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.gcard` 语言：去内距 + 圆角裁切（列表/表格壳用） */
export const HH_CARD_FLUSH =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明 */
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

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（进行中/已通过） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（待确认/警示，唯一警告色对） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（场次编号/类型） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/**
 * 活动状态 → 花火三色标签（值表 §10.5；沿用 B01 已签收 EventCard 的
 * getStatusStyle 口径：花火无 success/error token，绿/蓝/红旧色板零保留）。
 */
export function hhStatusTagClass(status: string): string {
	const map: Record<string, string> = {
		PUBLISHED: HH_TAG_HOT,
		ONGOING: HH_TAG_HOT,
		APPROVED: HH_TAG_HOT,
		CONFIRMED: HH_TAG_HOT,
		DRAFT: HH_TAG_WARN,
		PENDING: HH_TAG_WARN,
		REGISTRATION_CLOSED: HH_TAG_MUTED,
		COMPLETED: HH_TAG_MUTED,
		CANCELLED: HH_TAG_MUTED,
		REJECTED: HH_TAG_MUTED,
		WAITLISTED: HH_TAG_MUTED,
	};
	return map[status] ?? HH_TAG_MUTED;
}

/** 值表 §10.7 admin `.row`：flex wrap、gap 12px、padding 14px 0、下边 1px line */
export const HH_ROW =
	"flex flex-wrap items-center gap-3 border-b border-hh-line py-3.5";

/** 值表 §10.7 admin `.row` 末行去边 */
export const HH_ROW_LAST = "border-b-0";

/** 值表 §10.7 `.who`：flex 1、min-width 200px（行内主体列） */
export const HH_ROW_MAIN = "min-w-[200px] flex-1";

/** 值表 §10.7 分组标题行：标题 + 右侧操作（计数进标题、操作在右） */
export const HH_SEC_HEAD = "flex flex-wrap items-center gap-4";

/** 值表 §10.3 `.notice`：橙浅底提示条（整页错误/警示共用容器） */
export const HH_NOTICE =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.1 管理版型推导：危险动作文字色（花火无红色系，不用红底按钮） */
export const HH_DANGER_TEXT = "text-hh-orange-d";

/** 值表 §11.4 危险区推导：ghost 按钮壳 + orange-d 动作文字 */
export const HH_BTN_DANGER = cn(
	"bg-hh-surface text-hh-orange-d shadow-hh hover:shadow-hh-lg",
);

/** 值表 §10.4 `.pills` 组：flex wrap gap 8px（筛选/分段容器） */
export const HH_PILLS = "flex flex-wrap items-center gap-2";

/** 值表 §10.4 `.pill`：32px、横 14px、13px/600、surface 底 + --shadow、无边框 */
export const HH_PILL =
	"inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh outline-none transition-[background,color,box-shadow] duration-200 ease-hh hover:bg-hh-fill focus-visible:shadow-[var(--hh-focus-ring)]";

/** 值表 §10.4 `.pill.on`：选中 ink 底白字（不是橙）；无 hover 语义，自中和基础 .pill 的 hover 换底 */
export const HH_PILL_ON =
	"bg-hh-selected text-hh-white hover:bg-hh-selected hover:text-hh-white";

/** 值表 §11.3 长表单推导：分步容器（每步一张 .card）标题行 */
export const HH_CARD_HEAD =
	"flex items-center gap-3 border-b border-hh-line px-4 py-4 md:px-6";

/** 值表 §11.3 长表单推导：卡内字段区内距 */
export const HH_CARD_BODY = "px-4 py-6 md:px-6";

/** 值表 §10.3 `.field label`：13px/700（表单字段标签，随 data-error 换橙深） */
export const HH_FIELD_LABEL = cn(
	"text-[13px] font-bold text-hh-ink",
	"data-[error=true]:text-hh-orange-d",
);

/** 值表 §10.3 `.field small`：12px muted 说明 */
export const HH_FIELD_HELP = "text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3/§11.3 字段错误：橙系文字（覆盖 FormMessage 默认 destructive） */
export const HH_FIELD_ERROR = "text-xs font-medium text-hh-orange-d";
