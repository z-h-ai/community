import { cn } from "@community/lib-shared/utils";

/**
 * B18 任务流四页（P105/P106/P107/P108，工单 IMPL-R1-12 白名单内）
 * 本批私有的花火样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §2.2 文字层级（.h1 30/800/-.01em、.page-head p 14px muted、
 *   .sec-title h3 20/800、.h3 16/700、.kicker 12/700/.14em、.num 30/800/1.1 var(--en)）。
 * - §10.2 卡片（.card 24px/内距 24px、.card.soft、.card.dashed 空态标准容器、
 *   可点卡 hover 两行 -2px/--shadow-lg）。
 * - §10.5 标签四族（默认/hot/warn/ink）+ §1.2 #FFF4D6/#8A6400 唯一警告对。
 * - §10.1 按钮（.btn 40px 胶囊、.btn-primary orange + 两档投影、.btn-ghost、
 *   .btn-sm 32px/13px、disabled opacity .4、active scale .97）。
 * - §10.3 输入/文本域/下拉/搜索（44px/圆角 14 或 16、focus 橙边 + 0 0 0 3px 橙 15% 环、
 *   .input.err 边橙 + 底橙浅、.notice orange-soft/orange-d）。
 * - §10.4 分段器/页签/筛选 pill 选中语言（选中 = ink 底白字，C-05：selected≠primary）。
 * - §10.9 .progress（6px 圆角、fill 底、orange 填充）。
 * - §11.3 校验错误 = 字段级 .input.err + 橙系说明文字，不引入红色（D-7：全批零红）。
 * 常量族与 B13 huahuo-organizations.ts / B15 huahuo-org-settings.ts 同值不同名：
 * 公开域独立维护避免跨批 import（先例：auth 域 huahuo-form.tsx 与 profile 常量各自独立）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（(main) 壳 --bg-main 已随 SHELL BASE-V1 对齐 #FAFAF8，页内自挂；值同 B17 huahuo-projects.ts HH_PAGE） */
export const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §3 `.main/.page`：版心 1040px 居中；移动 16px 侧距 + 12px 上距、桌面 32px + 36px（lg=901px） */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页面主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块标题，容器上 52px/下 18px） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题/表单分组标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文（说明/空态副文） */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.kicker` 字距的卡内分组标签：12px/700/.14em/uppercase/muted */
export const HH_CARD_LABEL =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-muted";

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字，桌面档） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §2.2 `.num` 移动降档（推导值）：18px/800 tabular */
export const HH_STAT_NUM_SM =
	"font-brand text-lg leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级信息块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.2 可点卡 hover：升 --shadow-lg + 上移 2px */
export const HH_CARD_INTERACTIVE =
	"cursor-pointer transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

/** 值表 §10.2 `.gcard`（events.html:29「去内距 + 圆角裁切」）：0 内距列表/详情卡壳 */
export const HH_CARD_FLUSH =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（开放/待认领） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对；花火无红色系） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（featured/进行中） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/**
 * 任务状态 → §10.5 标签四族映射（推导值，对齐 B15 贡献状态三色判例）：
 * 待认领 PUBLISHED=hot（开放可领）、进行中 CLAIMED=ink（活跃）、
 * 待审核 SUBMITTED=warn（等待他人处理）、终态 COMPLETED/REJECTED/CANCELLED=muted。
 * 全批零红零靛蓝（原 blue/orange/green/red 族全部退出）。
 */
export const HH_TASK_STATUS_TAG: Record<string, string> = {
	PUBLISHED: HH_TAG_HOT,
	CLAIMED: HH_TAG_INK,
	SUBMITTED: HH_TAG_WARN,
	COMPLETED: HH_TAG_MUTED,
	REJECTED: HH_TAG_MUTED,
	CANCELLED: HH_TAG_MUTED,
};

/** 任务优先级 → §10.5 标签映射（推导值）：低/普通=muted、高=hot、紧急=warn */
export const HH_TASK_PRIORITY_TAG: Record<string, string> = {
	LOW: HH_TAG_MUTED,
	NORMAL: HH_TAG_MUTED,
	HIGH: HH_TAG_HOT,
	URGENT: HH_TAG_WARN,
};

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

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.4 危险操作文本：orange-d 字（花火无红色系，拒绝/危险动作文字用深橙） */
export const HH_DANGER_TEXT = "text-hh-orange-d";

/** 布尔开关选中态（作用域覆盖共享 Switch 的 data-[state=checked]:bg-primary 靛蓝） */
export const HH_SWITCH =
	"data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";

/** 值表 §10.4 `.pill`：32px、横 14px、13px/600、surface 底、--shadow、无边框；hover 底 fill */
export const HH_PILL =
	"inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border-0 bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-colors duration-200 ease-hh outline-none hover:bg-hh-fill focus-visible:shadow-[var(--hh-focus-ring)] disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none active:scale-[0.97]";

/** 值表 §1.3/§10.4 筛选 pill 选中：ink 底白字（C-05：selected≠primary，禁橙） */
export const HH_PILL_SELECTED =
	"bg-hh-ink text-hh-white shadow-none hover:bg-hh-ink hover:text-hh-white";

/**
 * 值表 §10.4 分段器/页签（`.seg`/`.tabs`）选中语言：容器 surface + --shadow +
 * 圆角 999 + padding 3px；触发器 28px 高、圆角 999、13px/600、未选中 muted；
 * 选中 = ink 底白字（C-05：selected≠primary）。作用域覆盖共享 TabsList/TabsTrigger。
 */
export const HH_TABS_LIST =
	"max-w-full gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh no-scrollbar";
export const HH_TABS_TRIGGER =
	"h-8 rounded-full border-transparent px-3 text-[13px] font-semibold text-hh-muted shadow-none transition-[background,color] duration-200 ease-hh data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none data-[state=active]:font-semibold hover:bg-hh-fill hover:text-hh-ink data-[state=active]:hover:bg-hh-selected data-[state=active]:hover:text-hh-white";

/**
 * 值表 §10.3 `.search`：高 44px、横 16px、圆角 16px、surface 底、--shadow、
 * 无边框；focus 换橙边 + 0 0 0 3px rgba(217,119,87,.15) 环 + 底 #fff。
 */
export const HH_SEARCH_INPUT =
	"h-11 w-full rounded-[16px] border border-transparent bg-hh-surface pl-11 pr-4 text-sm text-hh-ink shadow-hh placeholder:text-hh-muted focus:border-hh-orange focus:bg-hh-surface focus:shadow-[var(--hh-focus-ring)] focus:outline-none";

/** 值表 §10.3 `.input`：44px/圆角 14/1px line/底 bg；focus 橙边+橙 15% 环（作用域覆盖共享 Input） */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none";

/** 值表 §10.3 `.textarea`：圆角 14、padding 12px 14px、1px line；focus 同输入族 */
export const HH_TEXTAREA =
	"min-h-24 rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-3 text-sm leading-[1.6] text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft";

/** 值表 §10.3 `.select`（token 版）：44px/圆角 14/带边/底 bg（作用域覆盖共享 SelectTrigger） */
export const HH_SELECT_TRIGGER =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-0 text-sm text-hh-ink shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:ring-hh-orange/15 focus-visible:shadow-[var(--hh-focus-ring)] data-[placeholder]:text-hh-muted data-[size=default]:h-11";

/** 值表 §1.3/§10.3 `.input.err`：边 orange + 底 orange-soft（与 focus 同边色，仅靠底色区分，D-7 橙不引入红） */
export const HH_INPUT_ERR = "border-hh-orange bg-hh-orange-soft";

/** 值表 §11.3 校验错误说明文字：orange-d（D-7；原 text-red-500 退出） */
export const HH_ERROR_TEXT = "text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §10.3 `.notice`：orange-soft 底 orange-d 字（区块提示/错误条） */
export const HH_NOTICE =
	"rounded-[14px] border-0 bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §10.9 `.progress`：6px 圆角条、fill 底、orange 填充（替换共享 Progress 的 bg-primary 靛蓝） */
export const HH_PROGRESS_TRACK =
	"h-1.5 w-full overflow-hidden rounded-full bg-hh-fill";
export const HH_PROGRESS_BAR =
	"h-full rounded-full bg-hh-primary transition-[width] duration-200";

/** 值表 §10.6 `.box` 弹层：surface 底、圆角 24px、padding 30px、--shadow-lg（作用域覆盖共享 AlertDialogContent） */
export const HH_DIALOG_CONTENT =
	"max-h-[90vh] gap-4 overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg";
/** 值表 §10.6 弹层标题：.h2 22px/800 语言降档（推导 18px/800） */
export const HH_DIALOG_TITLE =
	"text-lg leading-[1.3] font-extrabold text-hh-ink";
/** 值表 §10.6 弹层主操作：.btn-primary（作用域覆盖共享 AlertDialogAction 的品牌渐变） */
export const HH_DIALOG_ACTION = HH_BTN_PRIMARY;
/** 值表 §10.6 弹层次操作：.btn-ghost（作用域覆盖共享 AlertDialogCancel 的 outline 玻璃变体） */
export const HH_DIALOG_CANCEL =
	"rounded-full border-0 bg-hh-surface text-hh-ink shadow-hh hover:border-transparent hover:bg-hh-fill hover:text-hh-ink";

/** 值表 §10.2 骨架占位（推导值）：surface 卡壳 + fill 条，跟随 .card 语言 */
export const HH_SKELETON_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-none";
export const HH_SKELETON_BAR = "h-4 animate-pulse rounded-full bg-hh-fill";
