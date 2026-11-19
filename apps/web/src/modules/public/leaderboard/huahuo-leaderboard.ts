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
 * - §10.7 排行 `.rank`/`.podium` 徽章语言（style.css:252-263）：前三名 `.no` 橙、
 *   `.podium .pd` fill 底、`.p1` orange-soft 底 + orange-d 深字——对应 B15
 *   huahuo-org-settings.ts HH_RANK_CLASS 四档先例（p1 橙/p2 橙浅/p3 fill/ink/p4 fill/muted）。
 * 常量族与 B13/B15/B17/B18 同值不同名：榜单域独立维护避免跨批 import。
 * 本文件不带 "use client"：RSC page 与 client 组件均可安全 import。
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
 * 值表 §10.5 `.rank`/§10.7 `.podium` 排行四档（B15 HH_RANK_CLASS 同值复写，
 * 排行榜域私有）：第 1 名主橙底白字、第 2 名 orange-soft 底深橙字、
 * 第 3 名 fill 底 ink 字、其余 fill 底 muted 字。花火唯一徽章语言，零红零靛蓝。
 */
export const HH_RANK_CLASS = [
	"bg-hh-primary text-hh-white",
	"bg-hh-orange-soft text-hh-orange-d",
	"bg-hh-fill text-hh-ink",
	"bg-hh-fill text-hh-muted",
] as const;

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
