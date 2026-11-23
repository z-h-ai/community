/** fd 自定义属性键（React CSSProperties 不含 `--*` 自定义属性，单列键型） */
type FdVarKey = `--color-fd-${string}`;

/**
 * B20 文档域（P069 /docs/[[...path]]，工单 IMPL-R1-13 白名单内；
 * 实际路径为独立 (docs) 路由组，非 (public)）
 *
 * docs 壳/侧栏/目录由 fumadocs-ui（node_modules，白名单外）渲染，其视觉全部
 * 走 `--color-fd-*` 语义变量（fumadocs-ui/css/lib/default-colors.css @theme，
 * 经 globals.css → fumadocs-ui/css/preset.css 引入，Tailwind v4 工具类
 * bg-fd-* / text-fd-* / border-fd-* 均引用这些变量）。本文件因此只在
 * (docs) 路由子树作用域内覆写 fd 变量到花火色板（style 层注入，消费侧
 * className 零改动），加上正文排版与代码块壳的花火派生——不触碰
 * globals.css、packages/ui、content/**（渲染链红线）。
 *
 * fd → 花火映射（推导值，源 fumadocs-ui/css/lib/default-colors.css；
 * 禁止当源测量值引用）：
 * | fd 变量 | 花火值 | 依据 |
 * |---|---|---|
 * | fd-background | --hh-bg #FAFAF8 | 值表 §1.1 画布 |
 * | fd-foreground | --hh-ink #141413 | §1.1 正文/标题 |
 * | fd-muted | --hh-fill #F4F3EF | §1.1 次级底 |
 * | fd-muted-foreground | --hh-muted #71706B | §1.1 说明文字 |
 * | fd-card | --hh-surface #FFFFFF | §10.2 卡面 → docs 侧栏/MDX Cards 白卡；代码块壳由 CHROME 拉回 fill（同 blog 代码块） |
 * | fd-popover | --hh-surface #FFFFFF | §1.1 卡面 |
 * | fd-border | --hh-line rgba(20,20,19,.08) | §5 1px line |
 * | fd-primary / fd-ring | --hh-orange #D97757 | §1.1 主橙（C-05：primary=orange） |
 * | fd-primary-foreground | #FFFFFF | §1.1 橙底白字 |
 * | fd-secondary | --hh-fill | §1.1 |
 * | fd-accent / fd-accent-foreground | --hh-fill / --hh-ink | §1.3 hover 底 fill、字 ink |
 * 刻意不覆写：fd-info/warning/error/success/idea/diff-*（特殊组件专用，
 * 当前 docs 内容未消费，保持库默认以便异常态可辨）。
 */

/** (docs) 子树 fd 语义变量 → 花火色板（仅本路由组生效，页内消费） */
export const HH_DOCS_FD_VARS = {
	"--color-fd-background": "var(--hh-bg)",
	"--color-fd-foreground": "var(--hh-ink)",
	"--color-fd-muted": "var(--hh-fill)",
	"--color-fd-muted-foreground": "var(--hh-muted)",
	"--color-fd-card": "var(--hh-surface)",
	"--color-fd-popover": "var(--hh-surface)",
	"--color-fd-popover-foreground": "var(--hh-ink)",
	"--color-fd-border": "var(--hh-line)",
	"--color-fd-primary": "var(--hh-orange)",
	"--color-fd-primary-foreground": "var(--hh-on-accent)",
	"--color-fd-secondary": "var(--hh-fill)",
	"--color-fd-secondary-foreground": "var(--hh-ink)",
	"--color-fd-accent": "var(--hh-fill)",
	"--color-fd-accent-foreground": "var(--hh-ink)",
	"--color-fd-ring": "var(--hh-orange)",
} satisfies Record<FdVarKey, string>;

/**
 * 值表 §1.1 画布：docs 壳页面底 #FAFAF8 + 继承文字 ink（DocsLayout 根网格自身
 * 无底色，页内自挂；body 继承字色为库默认 zinc，未走 text-fd-* 的裸文本
 * ——如目录容器——由此统一回花火 ink）。
 */
export const HH_DOCS_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg text-hh-ink lg:min-h-[calc(100vh-68px)]";

/**
 * 壳层级联修整（样式层）：fumadocs 壳不可改文件，故从白名单包装元素按
 * 后代选择器叠压——
 * - 代码块壳 figure.shiki：圆角 12px→14px（§10.3 表单族）、`shadow-sm`→花火
 *   `--shadow`（§10.2 卡片语言）、bg-fd-card 白卡面拉回 --hh-fill（与 P073
 *   HH_PROSE 代码块同底）、border 收敛到 --hh-line；
 * - globals.css 对 `pre.shiki` 的旧规则（mb-4 rounded-lg p-6，S 域文件禁碰）
 *   在 docs 域内收敛为 0 外距/0 圆角/16px 内距（内距推导自 §10.3 .notice 12px 16px；
 *   shiki figure 内层 pre 无 .shiki 类，故用 figure 后代选择器命中），
 *   代码块视觉由 figure 壳统一承担；
 * - 标题锚点图标（fumadocs Heading）保持库默认交互，仅颜色随 fd-muted-foreground。
 */
export const HH_DOCS_CHROME =
	"[&_figure.shiki]:rounded-[14px] [&_figure.shiki]:shadow-hh [&_figure.shiki]:bg-hh-fill [&_figure.shiki]:border-hh-line [&_figure.shiki_pre]:mb-0 [&_figure.shiki_pre]:rounded-none [&_figure.shiki_pre]:px-4 [&_figure.shiki_pre]:py-3";

/** 值表 §2.2 `.h1`：文档页主标题（DocsPage 内 h1，原 text-foreground 换花火字阶） */
export const HH_DOCS_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/**
 * 值表 §2.2 `.page-head p`：文档描述副文 14px muted（原 text-foreground/50 换
 * muted）。置于 DocsBody（.prose）之外作为 #nd-page flex 子项，既逃出
 * prose-p:* 高特异性选择器，又随 article `gap-4` 得 16px 统一韵律（无 mt）。
 */
export const HH_DOCS_SUB = "text-sm leading-[1.6] text-hh-muted";

/**
 * 正文排版（DocsBody 壳）：与 huahuo-blog.ts HH_PROSE 同一套花火字阶/色板
 * （值见该文件注释），差异仅两点——
 * 1. docs 代码块走 figure.shiki 壳（`not-prose`，prose-pre 系列选择器不生效），
 *    由 HH_DOCS_CHROME + fd-card 覆写承担，故不引 prose-pre；
 * 2. docs 正文列宽沿用 fumadocs article 版心（max-w-[900px]，工单 P069 reading
 *    版型以目录侧栏双栏为准），不收窄 720px。
 */
export const HH_DOCS_BODY_PROSE = [
	// 标题层级（huahuo-blog.ts HH_PROSE 同值）
	"prose-headings:text-hh-ink prose-headings:font-extrabold prose-headings:tracking-[-0.01em]",
	"prose-h1:text-[30px] prose-h1:leading-[1.2]",
	"prose-h2:text-[22px] prose-h2:leading-[1.3]",
	"prose-h3:text-base prose-h3:leading-[1.4] prose-h3:font-bold",
	"prose-h4:text-[15px] prose-h4:leading-[1.6] prose-h4:font-bold",
	"prose-h5:text-[15px] prose-h5:leading-[1.6] prose-h5:font-bold",
	"prose-h6:text-[15px] prose-h6:leading-[1.6] prose-h6:font-bold",
	// 正文段落与列表
	"prose-p:my-4 prose-p:text-[15px] prose-p:leading-[1.6] prose-p:text-hh-ink",
	"prose-li:text-[15px] prose-li:leading-[1.6] prose-li:text-hh-ink prose-li:marker:text-hh-muted",
	"prose-strong:text-hh-ink prose-strong:font-bold",
	// 链接（标题内锚点回继承，理由见 huahuo-blog.ts HH_PROSE 同行注释）
	"prose-a:text-hh-orange-d prose-a:underline-offset-[3px] prose-a:decoration-hh-orange/30 hover:prose-a:decoration-hh-orange-d",
	"[&_h1_a]:text-inherit [&_h2_a]:text-inherit [&_h3_a]:text-inherit [&_h4_a]:text-inherit [&_h5_a]:text-inherit [&_h6_a]:text-inherit",
	// 引用（推导值，同 HH_PROSE）
	"prose-blockquote:rounded-[14px] prose-blockquote:bg-hh-fill prose-blockquote:px-4 prose-blockquote:py-3 prose-blockquote:border-l-[3px] prose-blockquote:border-l-hh-orange prose-blockquote:not-italic prose-blockquote:font-normal prose-blockquote:text-[14px] prose-blockquote:text-hh-muted",
	"[&_blockquote_p:first-of-type::before]:content-none",
	"[&_blockquote_p:last-of-type::after]:content-none",
	"[&_blockquote_p]:my-1",
	// 行内码（推导值，同 HH_PROSE）
	"prose-code:rounded-[6px] prose-code:bg-hh-fill prose-code:px-1 prose-code:font-semibold prose-code:text-hh-orange-d",
	"[&_code::before]:content-none [&_code::after]:content-none",
	// 表格（§11.1 推导，同 HH_PROSE）
	"prose-table:w-full prose-table:my-6",
	"prose-th:border-hh-line prose-th:px-3.5 prose-th:py-2.5 prose-th:text-left prose-th:text-xs prose-th:font-semibold prose-th:text-hh-muted",
	"prose-td:border-hh-line prose-td:px-3.5 prose-td:py-3 prose-td:text-sm prose-td:leading-[1.6] prose-td:text-hh-ink prose-td:align-top",
	// 分隔线与图片
	"prose-hr:my-6 prose-hr:border-hh-line",
	"prose-img:rounded-[14px]",
].join(" ");
