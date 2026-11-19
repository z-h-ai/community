import { cn } from "@community/lib-shared/utils";

/**
 * B20 编辑内容域（P073 /blog/[...path]、P074 /blog，工单 IMPL-R1-13 白名单内）
 * 本批私有的花火样式常量；P093 /legal/[...path] 经 PostContent（本模块组件）
 * 复用 HH_PROSE 正文排版，页壳常量由 legal 域私有副本提供（同值不同名）。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布 #FAFAF8 / §3 .main/.page 版心 1040px。
 * - §2.2 文字层级（.h1 30/800/-.01em、.page-head p 14px muted、
 *   .kicker 12/700/.14em uppercase、.crumb 13px muted hover ink）。
 * - §10.2 卡片（.card 24px 圆角/1px line/surface/`--shadow`、可点卡
 *   hover -2px + `--shadow-lg`）、§10.5 标签（.tag 24px 胶囊）。
 * - §8 媒体（.cover 默认 16/10、详情封面圆角 24px、poster 16px）。
 * - 正文排版（标题层级/引用/行内码/代码块/表格）为值表无参考的派生版型
 *   （§11.2 长文正文列 720px + §11.1 表格推导 + §10.3 .notice 橙语言），
 *   逐条标注，禁止当源测量值引用。
 * 常量族与 B18 huahuo-tasks.ts 同值不同名：公开域独立维护避免跨批 import。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（值同 B17/B18 HH_PAGE_CANVAS） */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/**
 * 值表 §11.2 长文正文列（推导值）：阅读版型在 1040 版心内再收窄到 720px 居中，
 * 按 .hero-title 可读行长推导（工单 P073/P093 采用 reading 版型）。
 */
export const HH_READING_COLUMN = "mx-auto w-full max-w-[720px]";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页面/文档主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted（页头副文/列表摘要副文） */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.kicker` 眉题：12px/700/.14em/uppercase/orange（列表页「Blog/Changelog」眉题） */
export const HH_KICKER =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";

/** 值表 §2.1 `.muted`：14px muted 辅文 */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.crumb` 面包屑/返回链接：13px muted，hover ink（「← 返回博客」） */
export const HH_CRUMB_LINK =
	"inline-flex items-center gap-1.5 text-[13px] font-medium text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、`--shadow` */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `a.card` 可点卡 hover：升 `--shadow-lg` + 上移 2px */
export const HH_CARD_INTERACTIVE =
	"cursor-pointer transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §10.5 `.tag`（默认）：24px 高、横 10px、12px/600、fill 底 muted 字、只读胶囊 */
export const HH_TAG_MUTED =
	"inline-flex h-6 shrink-0 items-center rounded-full bg-hh-fill px-2.5 text-xs font-semibold text-hh-muted whitespace-nowrap";

/** 值表 §10.5 `.avatar.sm`：26px 圆头像（文章作者位） */
export const HH_AVATAR_SM = "size-[26px] shrink-0 rounded-full";

/** 值表 §2.1 数字/日期用 `var(--en)` + §10.7 `.rank` 数字语言：12px tabular muted */
export const HH_DATE_TEXT =
	"font-brand text-xs leading-[1.6] tabular-nums text-hh-muted";

/** 值表 §8 媒体：详情封面 16/10、圆角 24px（.wd .cover 语言） */
export const HH_COVER_DETAIL =
	"relative mt-5 aspect-16/10 w-full overflow-hidden rounded-[24px] border border-hh-line bg-hh-fill";

/** 值表 §8/§4 媒体：列表卡封面 16/10、圆角 16px（.poster 语言） */
export const HH_COVER_LIST =
	"relative mb-4 aspect-16/10 w-full overflow-hidden rounded-[16px] border border-hh-line bg-hh-fill";

/**
 * 正文排版（PostContent 壳；P073 博文与 P093 法律条款共用，改一处两页生效）。
 * prose 基线由 @fumadocs/tailwind/typography 提供（fumadocs css/lib/base.css
 * `@plugin`，经 globals.css → fumadocs-ui/css/preset.css 引入），本常量只做
 * 花火色板/字阶的样式层替换，不触碰 MDX 渲染链（content-collections 编译与
 * mdxComponents 零改动）。派生项（花火无 blockquote/代码块/正文表格参考）：
 * - 引用 = §10.3 `.notice` 语言派生：fill 底 + 3px 橙左线 + muted 字，14px 圆角，去 prose 引号；
 * - 行内码 = fill 底 + orange-d 字 + 6px 圆角 + 600 字重（链接/强调橙系，D-7 零红）；
 * - 代码块 = fill 底 + 1px line + 14px 圆角（§10.3 表单族圆角）+ 16px 内距 + 13px/1.6；
 * - 表格 = §11.1 管理表格推导：表头 12px/600 muted + 1px line 下边、行 14px +
 *   12px 14px 内距 + 1px line 下边、末行去线；
 * - 标题层级 = §2.2 h1 30/800、h2 22/800/1.3、h3 16/700/1.4，h4–h6 推导降档 15px/700；
 * - 正文 15px/1.6 ink（§2.2 body）。
 */
export const HH_PROSE = cn(
	"prose mx-auto mt-4 max-w-[720px]",
	// 标题层级
	"prose-headings:text-hh-ink prose-headings:font-extrabold prose-headings:tracking-[-0.01em]",
	"prose-h1:text-[30px] prose-h1:leading-[1.2]",
	"prose-h2:text-[22px] prose-h2:leading-[1.3]",
	"prose-h3:text-base prose-h3:leading-[1.4] prose-h3:font-bold",
	"prose-h4:text-[15px] prose-h4:leading-[1.6] prose-h4:font-bold",
	"prose-h5:text-[15px] prose-h5:leading-[1.6] prose-h5:font-bold",
	"prose-h6:text-[15px] prose-h6:leading-[1.6] prose-h6:font-bold",
	// 正文段落与列表（15px/1.6 ink，列表符号 muted）
	"prose-p:my-4 prose-p:text-[15px] prose-p:leading-[1.6] prose-p:text-hh-ink",
	"prose-li:text-[15px] prose-li:leading-[1.6] prose-li:text-hh-ink prose-li:marker:text-hh-muted",
	"prose-strong:text-hh-ink prose-strong:font-bold",
	// 链接（D-8：不改语义链，页内消费走 orange-d；hover 装饰线加深）。
	// 标题内锚点（fumadocs Heading 的 <a class="peer">）被 prose-a 一并命中会
	// 染成 orange-d，标题须保持 §2.2 ink，故锚点色回继承（hover 的 # 提示仍为橙）。
	"prose-a:text-hh-orange-d prose-a:underline-offset-[3px] prose-a:decoration-hh-orange/30 hover:prose-a:decoration-hh-orange-d",
	"[&_h1_a]:text-inherit [&_h2_a]:text-inherit [&_h3_a]:text-inherit [&_h4_a]:text-inherit [&_h5_a]:text-inherit [&_h6_a]:text-inherit",
	// 引用（推导值，见上）
	"prose-blockquote:rounded-[14px] prose-blockquote:bg-hh-fill prose-blockquote:px-4 prose-blockquote:py-3 prose-blockquote:border-l-[3px] prose-blockquote:border-l-hh-orange prose-blockquote:not-italic prose-blockquote:font-normal prose-blockquote:text-[14px] prose-blockquote:text-hh-muted",
	"[&_blockquote_p:first-of-type::before]:content-none",
	"[&_blockquote_p:last-of-type::after]:content-none",
	"[&_blockquote_p]:my-1",
	// 行内码与代码块（推导值，见上；pre 内 code 还原为继承避免双层胶囊）
	"prose-code:rounded-[6px] prose-code:bg-hh-fill prose-code:px-1 prose-code:font-semibold prose-code:text-hh-orange-d",
	"[&_code::before]:content-none [&_code::after]:content-none",
	"prose-pre:overflow-x-auto prose-pre:rounded-[14px] prose-pre:border prose-pre:border-hh-line prose-pre:bg-hh-fill prose-pre:px-4 prose-pre:py-3 prose-pre:text-[13px] prose-pre:leading-[1.6] prose-pre:text-hh-ink-2",
	"[&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_pre_code]:font-normal [&_pre_code]:text-inherit",
	// 表格（§11.1 推导，见上）
	"prose-table:w-full prose-table:my-6",
	"prose-th:border-hh-line prose-th:px-3.5 prose-th:py-2.5 prose-th:text-left prose-th:text-xs prose-th:font-semibold prose-th:text-hh-muted",
	"prose-td:border-hh-line prose-td:px-3.5 prose-td:py-3 prose-td:text-sm prose-td:leading-[1.6] prose-td:text-hh-ink prose-td:align-top",
	// 分隔线（§5 1px line；.divider 上下 20px → my-6）
	"prose-hr:my-6 prose-hr:border-hh-line",
	// 图片（§8 圆角裁切）
	"prose-img:rounded-[14px]",
);
