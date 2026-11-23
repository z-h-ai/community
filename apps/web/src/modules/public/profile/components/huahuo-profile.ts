import { cn } from "@community/lib-shared/utils";

/**
 * B10 公开资料页 P110 /u/[username] 及其页内组件（modules/public/profile/
 * 全目录，经 grep 证实仅 P110 消费）本批私有的花火样式常量 · 工单 IMPL-R2-06。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心、§2.2 文字层级（.h1 30/800/-.01em、.sec-title 20/800、
 *   .h3 16/700、副文 14px muted）。
 * - §10.2 卡片（.card/.card.soft/.card.dashed/可点卡 hover 两行）与
 *   profile 版型（source: reference/huahuo/assets/app.js profileHTML +
 *   style.css:79/100/211-222）：.phead（avatar.lg 72px + .h1 + 14px muted
 *   副文 + .acts）、bio 段 max-width 560px、.pstats（上 24px、内顶 20px、
 *   1px line 分隔、gap 40px、.num 30px/800 var(--en)）、.badges（minmax
 *   200px 网格 + .badge 18px 圆角卡 + 40px orange-soft 圆形图标位 + lock
 *   opacity .55）、.trail 行（内距 16px 20px、gap 14px）。
 * - §10.5 标签三色（hot/warn/默认）：花火无绿色/紫色/红色系（§1.2 无
 *   error token），稀有度与奖项等级沿用 B01 已签收 EventCard 的三色口径
 *   映射，featured 用 ink 底（C-05：高亮/选中态用 ink，CTA 动作用 orange）。
 * - §10.1 按钮：40px 胶囊基类复用 auth 域 huahuo-form.tsx 同值常量
 *   （只 import 不改）；危险动作文字 orange-d（§11.1 推导，不用红底）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（壳层 TopBar 68px 桌面 / 56px 移动之外） */
export const HH_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §正文 `.main/.page`：版心 1040px 居中；移动左右 16px 上 12px、桌面左右 32px 上 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（资料头姓名） */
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

/**
 * 值表 §10.2 `.card.hero` / `.hero`（style.css:87-88 + 移动 198）：
 * 48px 内距（移动 28px 22px）、overflow hidden 承载装饰水印（AC-10 /u 资料头）。
 */
export const HH_CARD_HERO =
	"relative overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-[22px] pt-7 shadow-hh lg:p-12";

/**
 * 值表 §10.2 `.hero .spark-bg`（style.css:88 + 移动 199）装饰水印：
 * 440px 右上 opacity .25（移动 200px/.3，size 移动值取 profile 块 style.css:224）。
 */
export const HH_HERO_SPARK =
	"pointer-events-none absolute -top-[90px] -right-[90px] w-[200px] opacity-30 lg:-top-[120px] lg:-right-[110px] lg:w-[440px] lg:opacity-25";

/** 值表 §10.2 可点卡 hover：升 --shadow-lg + 上移 2px */
export const HH_CARD_INTERACTIVE =
	"cursor-pointer transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字 */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（featured/精选） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn` 基类（同 auth 域 huahuo-form.tsx 同值常量，公开域独立维护避免跨域 import） */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`（orange 两档投影；bg-none 压掉共享 Button 渐变） */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`（白底 + shadow，hover 升 shadow-lg） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.1 推导：危险/强调动作文字色（花火无红色系，不用红底按钮） */
export const HH_DANGER_TEXT = "text-hh-orange-d";

/** 值表 §10.7 行列表（admin `.row`）：下边 1px line、gap 12px */
export const HH_ROW = "flex items-center gap-3 border-b border-hh-line py-3.5";

/** 值表 §10.7 `.row` 末行去边 */
export const HH_ROW_LAST = "border-b-0";

/**
 * 值表 §10.2 profile 版型 `.phead`：avatar + 标题列（flex 1、min-width
 * 200px）+ 右侧动作组，可换行。
 */
export const HH_PHEAD = "flex flex-wrap items-center gap-5";

/** 值表 §10.2 profile 版型 `.phead .acts`：右侧动作按钮组（移动端整行） */
export const HH_PHEAD_ACTS = "flex flex-wrap gap-2";

/** 值表 §10.2 `.avatar.lg`：72px、字号 28px */
export const HH_AVATAR_LG = "size-[72px] text-[28px]";

/** 值表 §10.2 profile 版型 bio 段：max-width 560px、上下 18px/14px */
export const HH_PROFILE_BIO =
	"my-[14px] mt-[18px] max-w-[560px] text-[15px] leading-[1.7] text-hh-ink";

/** 值表 §10.2 `.pstats`：上 24px、内顶 20px、1px line 分隔、gap 40px（移动 24px） */
export const HH_PSTATS =
	"mt-6 flex flex-wrap gap-6 border-t border-hh-line pt-5 lg:gap-10";

/** 值表 §10.2 `.num`：30px/800/1.1、--en（=Manrope，font-brand） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §10.2 `.pstats small`：12px muted */
export const HH_STAT_LABEL = "text-xs text-hh-muted";

/** 值表 §10.2 `.badges`：minmax(200px,1fr) 网格、gap 10px（移动两列） */
export const HH_BADGES_GRID =
	"grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:auto-rows-min lg:grid-cols-[repeat(auto-fill,minmax(200px,1fr))]";

/** 值表 §10.2 `.badge`：18px 圆角卡、内距 12px 14px、gap 12px */
export const HH_BADGE_CARD =
	"flex items-center gap-3 rounded-[18px] border border-hh-line bg-hh-surface p-3 shadow-none transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §10.2 `.badge i`：40px 圆形图标位、orange-soft 底 orange 字 */
export const HH_BADGE_ICON =
	"flex size-10 shrink-0 items-center justify-center rounded-full bg-hh-orange-soft font-brand text-lg font-extrabold text-hh-orange";

/** 值表 §10.2 `.badge.lock`：整体 opacity .55、图标位 fill 底 muted 字 */
export const HH_BADGE_LOCK = "opacity-55";
export const HH_BADGE_ICON_LOCK = "bg-hh-fill text-hh-muted";

/** 值表 §10.2 `.badge b/small`：标题 14px、说明 12px muted */
export const HH_BADGE_TITLE = "block text-sm font-bold text-hh-ink";
export const HH_BADGE_DESC = "block text-xs leading-[1.4] text-hh-muted";

/** 值表 §10.2 `.trail` 行：内距 16px 20px、gap 14px */
export const HH_TRAIL_ROW =
	"flex items-center gap-3.5 rounded-[16px] px-5 py-4";

/**
 * 值表 §10.2 profile 版型 `.stack` 叠头像（AC-12，style.css:206-208 原型直取）：
 * flex 容器 + 成员 avatar 2px surface 边、左移 -8px 重叠、首个归零。
 * 数据真实存在才渲染（原型 trail/stack 同口径：无队友不渲染容器）。
 */
export const HH_STACK = "flex items-center";

/** 值表 §10.2 `.stack .avatar`（style.css:77-79 avatar sm 26px/12px + :207-208）：26px 圆、2px surface 边、重叠 -8px */
export const HH_STACK_AVATAR =
	"flex size-[26px] shrink-0 items-center justify-center rounded-full border-2 border-hh-surface bg-hh-primary font-brand text-xs font-bold text-hh-white [&:not(:first-child)]:-ml-2";

/**
 * 稀有度 → 花火三色标签（值表 §10.5；花火无绿/紫/红色系，沿用 B01
 * EventCard 三色口径：高稀有 hot、中稀有 warn、普通默认）。
 */
export function hhRarityTagClass(rarity?: string | null): string {
	const key = (rarity || "").toUpperCase();
	if (key === "LEGENDARY" || key === "EPIC") return HH_TAG_HOT;
	if (key === "RARE") return HH_TAG_WARN;
	return HH_TAG_MUTED;
}

/**
 * 奖项等级 → 花火三色标签（同上口径：一/二等奖 hot、三等奖 warn、
 * 其余默认）。
 */
export function hhAwardTagClass(level?: string | null): string {
	const key = (level || "").toUpperCase();
	if (key === "FIRST" || key === "FIRST_PRIZE" || key === "GOLD")
		return HH_TAG_HOT;
	if (key === "SECOND" || key === "SECOND_PRIZE" || key === "SILVER")
		return HH_TAG_HOT;
	if (key === "THIRD" || key === "THIRD_PRIZE" || key === "BRONZE")
		return HH_TAG_WARN;
	return HH_TAG_MUTED;
}
