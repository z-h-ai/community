/**
 * B20 法律文档域（P093 /legal/[...path]，工单 IMPL-R1-13 白名单内）
 * 本域私有的花火页壳常量。
 *
 * 正文排版不经本文件：本页复用 modules/public/blog/components/PostContent.tsx
 * （工单注释「PostContent 本体在本单白名单内，P093 复用同文件零改动受益」），
 * 其 HH_PROSE 常量（modules/public/blog/components/huahuo-blog.ts）改一处两页生效。
 *
 * 取值来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布 #FAFAF8、§3 .main/.page 版心 1040px、§2.2 .h1 30/800/-.01em、
 *   .page-head p 14px muted、§11.2 长文正文列 720px（推导值）。
 * 常量族与同批 huahuo-blog.ts / huahuo-changelog.ts 同值不同名：
 * 域间独立维护避免跨域 import（先例：B18 huahuo-tasks.ts 注释）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8 */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §11.2 长文正文列（推导值）：条款阅读宽度 720px 居中 */
export const HH_READING_COLUMN = "mx-auto w-full max-w-[720px]";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（条款文档标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px muted（条款副文，当前内容无副文，预留） */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";
