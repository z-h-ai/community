import { cn } from "@community/lib-shared/utils";

/**
 * B24+B25 后台内容组织管理与模板七页（工单 IMPL-R2-14 白名单内：
 * app/(main)/(account)/admin/{comments,events,organizations,projects,tasks,templates}/**）
 * 本批私有的花火样式常量族。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §2.2 文字层级（.h1 30/800/-.01em、.page-head p 14px muted、.kicker 12/700/.14em、
 *   .num 30/800/1.1 var(--en)）。
 * - §10.2 卡片（.card 24px/内距 24px、.card.soft、.card.dashed 空态标准容器）。
 * - §10.5 标签四族（默认/hot/warn/ink）+ §1.2 #FFF4D6/#8A6400 唯一警告对（花火无红色系）。
 * - §10.1 按钮（.btn 40px 胶囊、.btn-primary orange + 两档投影、.btn-ghost、.btn-sm）。
 * - §10.4 页签/筛选选中语言（选中 = ink 底白字，C-05：selected≠primary）。
 * - §10.3/§10.6 弹层 .box（surface、圆角 24px、padding 30px、--shadow-lg）。
 * - §11.1 管理表格（推导值）：表头 12px/600 muted、表体 14px 下边线 hover fill、
 *   数值列 var(--en)、容器 .card 去内距圆角裁切（.gcard 语言）。
 * 常量族与 B13/B15/B18 各域同值不同名：admin 域独立维护，勿 import 他批域
 * （先例：tasks 域 huahuo-tasks.ts、projects 域 huahuo-projects.ts 各自独立）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（(main) 壳 body 走旧 --background，页内自挂） */
export const HH_CANVAS =
	"min-h-[calc(100vh-120px)] bg-hh-bg lg:min-h-[calc(100vh-140px)]";

/**
 * 值表 §3 `.page` 版心 1040px 居中。admin 共享壳（layout，R2-13 域）已提供
 * 1040px 版心 + px-4 lg:px-8 + py 外距（T-ADMIN-FIX-01 版心统一批次），本批页内
 * 只补版心宽度与底部节奏，不再叠侧距。
 */
export const HH_PAGE_SHELL = "mx-auto w-full max-w-[1040px] pb-16";

/** 值表 §2.2 `.page-head` 容器：下距 24px */
export const HH_PAGE_HEAD = "mb-6";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em（页面主标题） */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.kicker`：12px/700/.14em/uppercase/橙（页头小眉题） */
export const HH_KICKER =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（卡内区块标题） */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4 */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted 辅文 */
export const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.num`：30px/800/1.1、var(--en)（统计大数字） */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级信息块） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-6 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.2 `.gcard`（去内距 + 圆角裁切）：列表/详情卡壳，§11.1 表格容器同法 */
export const HH_CARD_FLUSH =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（精选/进行中） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对；花火无红色系） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.5 `.tag.ink`：ink 底白字（系统级/权威身份） */
export const HH_TAG_INK = cn(HH_TAG, "bg-hh-ink text-hh-white");

/** 值表 §10.1 `.btn` 基类：40px 胶囊、横 18px、14px/600、disabled opacity .4、active scale .97 */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影（bg-none 压掉共享 Button 渐变，D-8 页内叠压） */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 升 --shadow-lg（底色不变） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-surface hover:text-hh-ink hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（行内/次要操作） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.4 危险操作文本：orange-d 字（花火无红色系） */
export const HH_DANGER_TEXT = "text-hh-orange-d";

/**
 * 值表 §10.4 页签/分段器选中语言（`.tabs`/`.seg`）：容器 surface + --shadow +
 * 圆角 999 + padding 3px；触发器 28px 高、圆角 999、13px/600、未选中 muted；
 * 选中 = ink 底白字（C-05：selected≠primary）。作用域叠压共享 TabsList/TabsTrigger。
 */
export const HH_TABS_LIST =
	"max-w-full gap-1 overflow-x-auto rounded-full border-0 bg-hh-surface p-1 shadow-hh scrollbar-hide";
export const HH_TABS_TRIGGER =
	"h-8 rounded-full border-transparent px-3 text-[13px] font-semibold text-hh-muted shadow-none transition-[background,color] duration-200 ease-hh data-[state=active]:border-transparent data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:shadow-none hover:bg-hh-fill hover:text-hh-ink data-[state=active]:hover:bg-hh-selected data-[state=active]:hover:text-hh-white";

/**
 * 值表 §11.1 管理表格（推导值）：表头 12px/600 muted、padding 10px 14px、下边 1px line；
 * 表体行 14px、padding 12px 14px、下边 1px line、hover 底 fill；数值列 var(--en)。
 * 通过 className 叠压共享 Table/TableHead/TableRow/TableCell（packages/ui 只消费）。
 */
export const HH_TABLE_HEAD =
	"h-auto px-3.5 py-2.5 text-xs font-semibold text-hh-muted border-hh-line";
export const HH_TABLE_HEAD_ROW = "border-hh-line hover:bg-transparent";
export const HH_TABLE_ROW =
	"border-hh-line transition-colors duration-150 hover:bg-hh-fill";
export const HH_TABLE_CELL = "px-3.5 py-3 align-middle text-hh-ink";
/** 数值/日期列：var(--en)（--font-brand）+ tabular */
export const HH_TABLE_NUM = "font-brand tabular-nums text-sm";

/**
 * 值表 §10.6 `.box` 弹层：surface 底、圆角 24px、padding 30px、--shadow-lg
 * （className 叠压共享 DialogContent/DialogTitle）。
 */
export const HH_DIALOG_CONTENT =
	"max-h-[90vh] gap-4 overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg";
export const HH_DIALOG_TITLE =
	"text-lg leading-[1.3] font-extrabold text-hh-ink";
export const HH_DIALOG_DESC = "text-[13px] leading-[1.6] text-hh-muted";
export const HH_DIALOG_PANEL =
	"rounded-[14px] border border-transparent bg-hh-fill p-3 text-[13px] leading-[1.6] text-hh-ink";
/** 弹层主操作：.btn-primary（叠压共享 Button 渐变/红线 destructive 变体，D-7 无红） */
export const HH_DIALOG_ACTION = HH_BTN_PRIMARY;
/** 弹层危险主操作：橙深底白字（花火无红色系，destructive 语义 → orange-d） */
export const HH_DIALOG_ACTION_DANGER = cn(
	HH_BTN_PRIMARY,
	"bg-hh-orange-d shadow-none hover:bg-hh-orange-d",
);
/** 弹层次操作：.btn-ghost（叠压共享 outline 变体） */
export const HH_DIALOG_CANCEL =
	"rounded-full border-0 bg-hh-surface text-hh-ink shadow-hh hover:border-transparent hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh";

/** 值表 §10.2 骨架占位（推导值）：surface 卡壳 + fill 条，跟随 .card 语言 */
export const HH_SKELETON_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-none";
export const HH_SKELETON_BAR = "h-4 animate-pulse rounded-full bg-hh-fill";

/** 值表 §2.2 `.crumb` 语言（13px muted）：列表返回链接（返回钮 hover 变 ink） */
export const HH_BACK_LINK =
	"inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border-0 bg-transparent px-2 text-[13px] font-semibold text-hh-muted transition-colors duration-200 ease-hh outline-none hover:text-hh-ink focus-visible:shadow-[var(--hh-focus-ring)]";
