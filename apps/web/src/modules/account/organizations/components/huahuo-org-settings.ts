import { cn } from "@community/lib-shared/utils";

/**
 * B15 组织运营与成员四页（P052 analytics / P053 contributions / P058 events /
 * P060 members，工单 IMPL-R1-10）及 settings 壳层（orgs/[slug]/settings/layout.tsx
 * + OrgSettingsNav.tsx）本批私有的花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表），取值源唯一：
 * - §1.1 画布/版心（.main/.page 1040px、移动 16px 侧距 + 12px 上距）、§2.2 文字层级
 *   （.h1 30/800/-.01em、.sec-title h3 20px/800、.page-head p 14px muted、
 *   .h3 16/700、.num 30/800/1.1 var(--en)）。
 * - §10.2 卡片（.card surface/1px line/24px 圆角/24px 内距/--shadow、.card.soft、
 *   .card.dashed 空态标准容器）、§10.5 标签三色（默认 muted/hot/warn/ink）。
 * - §10.1 按钮（.btn 40px 胶囊、.btn-primary orange 两档投影、.btn-ghost、
 *   .btn-sm 32px/13px）、§10.3 输入（44px/圆角 14/focus 橙边 + 橙 15% 环）。
 * - §10.4 分段器/页签选中语言：选中 = ink 底白字（C-05：selected≠primary）；
 *   §11.4 设置页推导（区块 = .card + 行列表；危险动作文字 var(--orange-d)，
 *   花火无红色系——批量删除/移除成员等 destructive 语义一律 ghost 壳 + 橙深字）。
 * - §11.1 管理表格推导：表头 12px/600 muted、行 14px、下边 1px line、hover 底 fill。
 * - 与 B12 huahuo-settings.ts / B13 huahuo-organizations.ts 同值不同文件：
 *   常量模块不跨域 import（B12 文件与本域文件都被 RSC layout 引用，跨域引用会
 *   把别的域的私有注释/常量拖进本域依赖图），按同值复写、取值源唯一（值表）不漂移。
 * 本文件不带 "use client"：layout.tsx（RSC）与 client 组件均可安全 import。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（壳层 TopBar 68px 桌面 / 56px 移动之外） */
export const HH_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px（lg=901px）。
 * DARK-R1 D-ORG-01（settings/members 宽表格 1440 桌面「角色」列被裁剪）：桌面档放宽到
 * lg:max-w-[1280px]——1040 为无断点默认值、lg 为带变体（无断点先、变体后），产物序无冲突，
 * 与同行 px-4/lg:px-8 同模式；<901px 移动档完全不变。唯一消费方 settings/layout.tsx，
 * 不外溢其他页。表格侧滚动兜底见 OrganizationMembersAdmin.tsx 内层 overflow-x-auto。 */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:max-w-[1280px] lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页头主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（页内区块/子页标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §10.3 `.field label`：13px/700（分组小标题/字段标签） */
export const HH_GROUP_TITLE = "text-[13px] font-bold text-hh-ink";

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文（说明/空态副文） */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 12px muted（meta/时间行） */
export const HH_META = "text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级统计/信息块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.5 `.sp-item` / §10.3 `.notice` 族：14px 圆角子面板（卡内分组行卡） */
export const HH_PANEL =
	"rounded-[14px] border border-hh-line bg-hh-surface p-4 shadow-none";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag` 派生：fill 底 ink 字（同语言内的次级强调档，如「核心成员」） */
export const HH_TAG_SOFT = cn(HH_TAG, "bg-hh-fill text-hh-ink");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（生效/已批准/PUBLISHED） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对，PENDING/CANCELLED） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（admin 级身份/精选） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn` 基类：40px 胶囊、横 18px、14px/600、disabled opacity .4、active scale .97 */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影（bg-none 压掉共享 Button 渐变） */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 升 --shadow-lg（底色不变） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作标准档） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.4 危险区推导：ghost 按钮壳 + orange-d 动作文字（花火无红色系） */
export const HH_BTN_DANGER_TEXT = "text-hh-orange-d";

/** 值表 §10.1 图标按钮（.btn-ghost 语言 + 36px 圆）：行内刷新/查看键 */
export const HH_ICON_BTN =
	"size-9 shrink-0 rounded-full border-hh-line bg-hh-surface text-hh-muted shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg";

/** 值表 §10.3 `.input`：44px / 圆角 14 / 1px line / 底 bg；focus 橙边 + 橙环；
 * `.input.err`（D-7）：错误橙边 + orange-soft 底。作用域覆盖共享 Input/Textarea
 * （packages/ui 禁碰），aria-invalid 橙口径与 B12 一致。 */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none";

export const HH_TEXTAREA =
	"min-h-24 rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-3 text-sm leading-[1.6] text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft";

/** 值表 §10.3 `.select`（token 版）：44px/圆角 14/带边/底 bg，作用域覆盖共享 SelectTrigger */
export const HH_SELECT_TRIGGER =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-0 text-sm text-hh-ink shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:ring-hh-orange/15 focus-visible:shadow-[var(--hh-focus-ring)] data-[placeholder]:text-hh-muted";

/**
 * 值表 §10.4 分段器/页签（`.seg`/`.tabs`）选中语言：
 * 容器 surface + --shadow + 圆角 999 + padding 3px；触发器 28px 高、圆角 999、
 * 13px/600、未选中 muted；选中 = ink 底白字（C-05：selected≠primary）。
 */
export const HH_TABS_LIST =
	"max-w-full gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh no-scrollbar";
export const HH_TABS_TRIGGER =
	"h-8 rounded-full border-transparent px-3 text-[13px] font-semibold text-hh-muted shadow-none transition-[background,color] duration-200 ease-hh data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none data-[state=active]:font-semibold hover:bg-hh-fill hover:text-hh-ink data-[state=active]:hover:bg-hh-selected data-[state=active]:hover:text-hh-white";

/** 值表 §10.4 `.pill`：32px、横 14px、13px/600、surface 底、--shadow；hover 底 fill */
export const HH_PILL =
	"inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-colors duration-200 ease-hh outline-none hover:bg-hh-fill focus-visible:shadow-[var(--hh-focus-ring)] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none active:scale-[0.97]";

/**
 * 值表 §11.1 管理表格推导（花火无 `<table>`，admin 行列表语言的真表格档）：
 * 表头 12px/600 muted、`padding 10px 14px`、下边 1px line；
 * 表体行 14px、`padding 12px 14px`、下边 1px line、hover 底 fill；
 * 数值列走 var(--en)（font-brand）。
 */
export const HH_TABLE_HEAD =
	"h-auto border-hh-line bg-hh-fill px-3.5 py-2.5 text-xs font-semibold text-hh-muted";
export const HH_TABLE_CELL = "border-hh-line px-3.5 py-3 text-sm text-hh-ink";
export const HH_TABLE_CONTAINER =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface";

/** 值表 §10.3 `.notice`：橙浅底提示条（区块内错误/警示统一容器，D-7 橙） */
export const HH_NOTICE =
	"rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §11.4 唯一警告色对：#FFF4D6 底 #8A6400 字（高风险提示条） */
export const HH_NOTICE_WARN =
	"rounded-[14px] bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text";

/** 值表 §11.4 开关推导：选中 = CTA 橙（.chips `:checked + span` 橙底白字同源） */
export const HH_SWITCH =
	"data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";

/**
 * 值表 §1.1/§1.2 图表色板（recharts 需要 hex 字面量，SVG 属性不吃 var()）：
 * 主橙 #D97757（--orange）、深橙 #B95E40（--orange-d）、muted #71706B、
 * 浅橙 #E89878（§1.2 cover-shape）、ink #141413——零红零靛蓝。
 * 网格/轴线 = 1px line rgba(20,20,19,.08)；刻度字 = muted 12px（§2.2 表格式说明行）。
 */
export const HH_CHART_SERIES = [
	"#D97757",
	"#B95E40",
	"#71706B",
	"#E89878",
	"#141413",
] as const;

/** 值表 §1.1 `--line`：图表网格/轴线（SVG stroke 接受 rgba 字面量，不接受 var()） */
export const HH_CHART_GRID = "rgba(20, 20, 19, 0.08)";

/** 值表 §1.1 `--muted`：图表刻度/说明文字 */
export const HH_CHART_AXIS = "#71706B";

/** 值表 §10.5 `.rank`/`.podium` 排行三档：p1 橙、p2 橙浅、p3 fill（花火唯一徽章语言） */
export const HH_RANK_CLASS = [
	"bg-hh-primary text-hh-white",
	"bg-hh-orange-soft text-hh-orange-d",
	"bg-hh-fill text-hh-ink",
	"bg-hh-fill text-hh-muted",
] as const;
