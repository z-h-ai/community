import { cn } from "@community/lib-shared/utils";

/**
 * B19 社区数据看板页（P091 /insights，工单 IMPL-R2-12 白名单内，页内自足 682 行）
 * 本页私有的花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心（.main/.page 1040px、移动 16px 侧距 + 12px 上距）、§2.2 文字层级
 *   （.h1 30/800/-.01em、.sec-title h3 20/800 容器上 52px/下 18px、.h3 16/700、
 *   .num 30/800/1.1 var(--en)、.kicker 12/700/.14em）。
 * - §10.2 卡片（.card surface/1px line/24px 圆角/24px 内距/--shadow、.card.soft、
 *   .card.dashed 空态标准容器）。
 * - §10.9 `.progress`：6px 圆角条、fill 底、orange 填充（替换共享 Progress 的
 *   bg-primary/20 轨道 + bg-primary 靛蓝填充——共享件本体禁改，消费点直换原生条）。
 * - §10.5 标签四族（默认/hot/warn/ink）+ §10.5 `.sp-item` 行卡 + §10.3 `.notice`
 *   （orange-soft 底 orange-d 字）。
 * - §10.1 按钮（.btn-ghost surface/--shadow、.btn-sm 32px/13px）。
 * - 零值态：§10.2 `.card.dashed` 空态标准容器 + muted 副文（工单「聚合指标与零值」口径）。
 * 常量族与 B13/B15/B17/B18 同值不同名：看板域独立维护避免跨批 import。
 * 本文件不带 "use client"：RSC page 可安全 import。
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

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块标题，容器上 52px/下 18px） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题/指标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文（说明/空态副文） */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 12px muted（meta/口径定义行） */
export const HH_META = "text-xs leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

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

/** 值表 §10.5 `.sp-item` 行卡：fill 底、圆角 14、横 12px（Top 用户/口径行） */
export const HH_PANEL =
	"rounded-[14px] border border-hh-line bg-hh-fill px-3.5 py-2.5";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full border-0 px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag` 派生：fill 底 ink 字（次级强调） */
export const HH_TAG_SOFT = cn(HH_TAG, "bg-hh-fill text-hh-ink");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字 */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.ink`：ink 底白字（管理员级/精选） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 底 fill + 升 --shadow-lg；`.btn-sm` 32px/13px */
export const HH_BTN_GHOST =
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent bg-hh-surface px-[18px] text-sm font-semibold whitespace-nowrap text-hh-ink shadow-hh transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none";
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §10.9 `.progress`：6px 圆角条、fill 底、orange 填充、width .6s 过渡（原生条，替换共享 Progress 靛蓝） */
export const HH_PROGRESS_TRACK =
	"h-1.5 w-full overflow-hidden rounded-full bg-hh-fill";
export const HH_PROGRESS_BAR =
	"h-full rounded-full bg-hh-primary transition-[width] duration-[600ms] ease-hh";

/** 值表 §10.3 `.notice`：orange-soft 底 orange-d 字（访问控制/权限提示条） */
export const HH_NOTICE =
	"rounded-[14px] border-0 bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §10.2 `.card.soft` 语言的中性信息条（fill 底 muted 字）：非警示类说明（零样本/口径注释） */
export const HH_NOTICE_SOFT =
	"rounded-[14px] border-0 bg-hh-fill px-4 py-3 text-[13px] leading-[1.6] text-hh-muted";
