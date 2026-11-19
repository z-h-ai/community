/**
 * B20 更新日志域（P075 /changelog，工单 IMPL-R1-13 白名单内）
 * 本批私有的花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布 #FAFAF8 / §3 版心 1040px / §2.2 页头层级（h1 30/800、副文 14px
 *   muted、kicker 12/700/.14em）。
 * - §10.2 卡片（.card 24px 圆角/1px line/surface/`--shadow`）、§10.5 标签
 *   （.tag 24px 胶囊，日期胶囊走默认 fill/muted 族）。
 * - 阅读宽度 = §11.2 长文正文列 720px（推导值）；条目正文 15px/1.6 ink
 *   （§2.2 body）；条目列表符号 muted。
 * 花火无 changelog 参考页：条目卡 + 日期胶囊 + 变更列表为派生版型，
 * 逐常量标注，禁止当源测量值引用。
 * 常量族与同批 huahuo-blog.ts 同值不同名：域间独立维护避免跨域 import。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8 */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §11.2 长文正文列（推导值）：阅读宽度 720px 居中（工单 P075 reading 版型断言） */
export const HH_READING_COLUMN = "mx-auto w-full max-w-[720px]";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.kicker` 眉题：12px/700/.14em/uppercase/orange */
export const HH_KICKER =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";

/** 值表 §10.2 `.card`：条目卡壳 */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.5 `.tag`（默认）：日期胶囊（relative time，title 保留绝对日期） */
export const HH_TAG_DATE =
	"inline-flex h-6 shrink-0 items-center rounded-full bg-hh-fill px-2.5 text-xs font-semibold tabular-nums text-hh-muted whitespace-nowrap";

/** 条目变更列表（推导值）：15px/1.6 ink + muted 圆点符号 */
export const HH_CHANGE_LIST =
	"mt-3 list-disc space-y-1.5 pl-5 text-[15px] leading-[1.6] text-hh-ink marker:text-hh-muted";
