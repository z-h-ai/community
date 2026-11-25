import { cn } from "@community/lib-shared/utils";

/**
 * B19 排行榜页（P092 /leaderboard，工单 IMPL-R2-12 白名单内）本批私有的
 * 花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心（.main/.page 1040px、移动 16px 侧距 + 12px 上距）、§2.2 文字层级
 *   （.h1 30/800/-.01em、.page-head p 14px muted、.h3 16/700、.num 30/800/1.1 var(--en)）。
 * - §10.2 卡片（.card surface/1px line/24px 圆角/24px 内距/--shadow、.card.soft、
 *   .card.dashed 空态标准容器）、§10.2 骨架（推导值 fill 条）。
 * - §10.4 分段器/页签选中语言：选中 = ink 底白字（C-05：selected≠primary）。
 * - §10.7 排行 `.rank` 行语言（style.css:252-258）：`li` grid `34px 1fr 70px`、gap 12px、
 *   padding `10px 0`、下边线；`.no`/`.n` var(--en) 18px/800、前三名橙其余 muted；
 *   `.bar` 6px fill 底 + 橙填充 `width .6s`（原四档实底圆徽章 HH_RANK_CLASS 退出本行设计）。
 * 常量族与 B13/B15/B17/B18 同值不同名：榜单域独立维护避免跨批 import。
 * 本文件不带 "use client"：RSC page 与 client 组件均可安全 import。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（(main) 壳 --bg-main 已随 SHELL BASE-V1 对齐 #FAFAF8，页内自挂） */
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

/** 值表 §2.2 12px muted（meta/说明行） */
export const HH_META = "text-xs leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级统计块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.2 `.gcard`「去内距 + 圆角裁切」：0 内距列表卡壳（排行行列表容器） */
export const HH_CARD_FLUSH =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh";

/**
 * 值表 §2.2 `.kicker`（style.css:24）：12px/700/.14em/uppercase/var(--en)/主橙。
 * 与 organizations 域 HH_KICKER 同值复写（榜单域私有，避免跨批 import）。
 */
export const HH_KICKER =
	"font-brand text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";

/**
 * 值表 §10.7 `.rank` 行（style.css:252）：grid `34px 1fr 70px`、gap 12px、
 * padding `10px 0`、下边线由容器 `divide-y divide-hh-line` 承担（末行无线）。
 * 中列 `minmax(0,1fr)` 保证姓名 truncate 不撑破轨道；行内横 24px 对齐
 * `.gcard` 0 内距卡壳的呼吸。原「四档实底圆徽章」退出本行设计（工单 GAP-01）。
 */
export const HH_RANK_ROW_GRID =
	"grid grid-cols-[34px_minmax(0,1fr)_70px] items-center gap-3";

export const HH_RANK_ROW = cn(
	HH_RANK_ROW_GRID,
	"px-6 py-2.5 transition-colors duration-200 ease-hh hover:bg-hh-fill",
);

/** 值表 §10.7 `.rank .no`/`.n`（style.css:254,258）：var(--en) 18px/800 右对齐数字 */
export const HH_RANK_NUM =
	"font-brand text-lg leading-none font-extrabold tabular-nums";

/** 值表 §10.7 `.rank .bar`（style.css:256）：6px 高、圆角 6px、fill 底、overflow hidden */
export const HH_RANK_BAR =
	"mt-1.5 h-1.5 overflow-hidden rounded-full bg-hh-fill";

/** 值表 §10.7 `.rank .bar i`（style.css:257）：100% 高、橙填充、`transition: width .6s` */
export const HH_RANK_BAR_FILL =
	"block h-full rounded-full bg-hh-primary transition-[width] duration-[600ms] ease-hh";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full border-0 px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.ink`：ink 底白字（管理员/精选强调） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/**
 * 值表 §10.4 分段器/页签（`.seg`/`.tabs`）选中语言：
 * 容器 surface + --shadow + 圆角 999；触发器 28px 高、圆角 999、13px/600、
 * 未选中 muted；选中 = ink 底白字（C-05）。作用域覆盖共享 TabsList/TabsTrigger。
 */
export const HH_TABS_LIST =
	"max-w-full gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh no-scrollbar";
export const HH_TABS_TRIGGER =
	"h-8 rounded-full border-transparent px-3 text-[13px] font-semibold text-hh-muted shadow-none transition-[background,color] duration-200 ease-hh data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none data-[state=active]:font-semibold hover:bg-hh-fill hover:text-hh-ink data-[state=active]:hover:bg-hh-selected data-[state=active]:hover:text-hh-white";

/** 值表 §10.2 骨架占位（推导值）：surface 卡壳 + fill 条，跟随 .card 语言 */
export const HH_SKELETON_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-none";
export const HH_SKELETON_BAR = "h-4 animate-pulse rounded-full bg-hh-fill";
