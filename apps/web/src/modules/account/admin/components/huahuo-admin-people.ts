/**
 * B23 用户与激励六页（P011/P012/P015/P022/P028/P029）域私有花火常量族。
 *
 * 值来源：docs/design-system/rules/huahuo-derived-v1.md 值表（§1.1 十二变量、
 * §2 卡族 24px、§4 按钮、§5 表单、§6 对话框、§10 标签四族、§11.1 admin 表格）。
 * 与 modules/public/tasks/components/huahuo-tasks.ts、
 * modules/account/organizations/components/huahuo-org-settings.ts 同值不同名：
 * 域私有常量族互相不 import（M-02 域隔离），本文件只服务 admin 用户与激励域。
 * 全部为纯 Tailwind 类名常量，无 "use client"，可在服务端与客户端组件共用。
 * D-8：本族不触碰 --brand-main/--brand-gradient/--primary 语义链，页内消费
 * 只用 --hh-* 原生类（bg-hh-orange 等）。
 */

/* ---------------------------------------------------------------- 画布（§1.1） */

/** 页面画布底 #FAFAF8。admin 共享壳（R2-13 域）不提供画布底色，本域在组件根自挂。 */
export const HH_CANVAS = "bg-hh-bg";

/* ---------------------------------------------------------------- 文字（§3） */

/** 页面主标题（值表 §2.2 `.h1`：30px/800/1.2/-.01em，单档无移动双语言）。 */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 页面副标题/说明文字 14px muted。 */
export const HH_PAGE_SUB = "text-sm text-hh-muted";

/** 区块标题（值表 §2.2 `.sec-title h3`：20px/800/-.01em，卡片头/分组头）。 */
export const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 三级标题（卡内标题/列表项标题）。 */
export const HH_H3 = "text-[15px] font-semibold text-hh-ink";

/** 常规正文 muted。 */
export const HH_MUTED_TEXT = "text-sm text-hh-muted";

/** 正文 ink。 */
export const HH_BODY_TEXT = "text-sm text-hh-ink";

/** 小号 muted 说明。 */
export const HH_META = "text-xs text-hh-muted";

/** 表单/卡内字段标签 13px/700 ink。 */
export const HH_FIELD = "text-[13px] font-semibold text-hh-ink";

/** 卡片小标签（ eyebrow，12px/700 muted 全大写间距）。 */
export const HH_CARD_LABEL = "text-xs font-semibold text-hh-muted";

/** 统计数字（值表 §2.2 `.num`：30px/800/1.1、var(--en)=font-brand）。 */
export const HH_STAT_NUM =
	"font-brand text-[30px] leading-[1.1] font-extrabold tabular-nums text-hh-ink";

/* ---------------------------------------------------------------- 卡族（§2） */

/** 标准卡：24px 圆角 + line 描边 + surface 底 + --hh-shadow（§2.1）。 */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-5 shadow-hh";

/** 软卡：fill 底 14px 圆角内嵌面板（§2.3 嵌套子面板）。 */
export const HH_CARD_SOFT =
	"rounded-[14px] border border-hh-line bg-hh-fill p-4";

/** 面板：surface 底 14px 圆角内嵌容器（§2.3，卡内分区）。 */
export const HH_PANEL =
	"rounded-[14px] border border-hh-line bg-hh-surface p-4";

/** 虚线空态卡（§2.4 空态容器 24px 虚线描边）。 */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-dashed border-hh-line bg-hh-surface p-10 text-center";

/** 虚线弱提示卡（更小的内嵌空态）。 */
export const HH_CARD_DASHED_SM =
	"rounded-[14px] border border-dashed border-hh-line bg-hh-surface p-5 text-center";

/** 可点卡 hover：抬升 shadow-lg（§2.2，行为零变化仅视觉）。 */
export const HH_CARD_HOVER = "transition-shadow ease-hh hover:shadow-hh-lg";

/** 空态图标格（§10.2 .badge 图标格 40px 圆 fill 底）。 */
export const HH_EMPTY_ICON =
	"mx-auto flex size-11 items-center justify-center rounded-full bg-hh-fill text-hh-muted";

/* ------------------------------------------------------------ 图标格（§10.2） */

/** 图标格 · 主（橙浅底 + 橙深字 #FBEFE9/#B95E40）。 */
export const HH_ICON_BOX_HOT =
	"flex size-10 shrink-0 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange-d";

/** 图标格 · 弱（fill 底 + muted 字）。 */
export const HH_ICON_BOX_SOFT =
	"flex size-10 shrink-0 items-center justify-center rounded-full bg-hh-fill text-hh-muted";

/** 图标格 · 警（#FFF4D6/#8A6400，值表 §1.2 唯一警告色对）。 */
export const HH_ICON_BOX_WARN =
	"flex size-10 shrink-0 items-center justify-center rounded-full bg-hh-warn-bg text-hh-warn-text";

/** 图标格 · ink（fill 底 + ink 字，中性强调）。 */
export const HH_ICON_BOX_INK =
	"flex size-10 shrink-0 items-center justify-center rounded-full bg-hh-fill text-hh-ink";

/* ------------------------------------------------------------ 标签四族（§10.1） */

/** 标签基座：20px 全圆角 + 细描边 + 12px/600。 */
export const HH_TAG =
	"inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold";

/** 标签 · 默认（fill 底 ink 字）。 */
export const HH_TAG_SOFT = `${HH_TAG} border-hh-line bg-hh-fill text-hh-ink`;

/** 标签 · 弱（透明底 muted 字）。 */
export const HH_TAG_MUTED = `${HH_TAG} border-hh-line bg-transparent text-hh-muted`;

/** 标签 · 热（橙浅底 + 橙深字，强调/活跃）。 */
export const HH_TAG_HOT = `${HH_TAG} border-transparent bg-hh-orange-soft text-hh-orange-d`;

/** 标签 · 警（#FFF4D6/#8A6400，待处理）。 */
export const HH_TAG_WARN = `${HH_TAG} border-transparent bg-hh-warn-bg text-hh-warn-text`;

/** 标签 · ink（ink 底白字，最高强调）。 */
export const HH_TAG_INK = `${HH_TAG} border-transparent bg-hh-ink text-hh-white`;

/**
 * 徽章稀有度 → 花火标签映射（P011 BadgeManagementCenter / UserBadgeAward 共用）。
 * 派生口径：COMMON 中性弱、UNCOMMON 热橙、RARE fill 底 ink、EPIC 警对、LEGENDARY ink 底。
 * 取代旧彩虹映射（gray/green/blue/purple/yellow），D-7 零红零靛蓝。
 */
export const HH_RARITY_TAG: Record<string, string> = {
	COMMON: HH_TAG_MUTED,
	UNCOMMON: HH_TAG_HOT,
	RARE: HH_TAG_SOFT,
	EPIC: HH_TAG_WARN,
	LEGENDARY: HH_TAG_INK,
};

/* ---------------------------------------------------------------- 按钮（§4） */

/** 按钮基座（§4.1 壳 12px 圆角 + 500 字重 + ease-hh 过渡）。 */
export const HH_BTN =
	"inline-flex items-center justify-center gap-2 rounded-[12px] text-sm font-medium transition-all ease-hh focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hh-focus-ring)] disabled:pointer-events-none disabled:opacity-50";

/** 主按钮（值表 §4.2 .btn-primary 橙底白字 + 主投影，仅每屏一个主 CTA；
 *  §1.3 hover 只加深投影不改底色）。bg-none 压掉共享 Button default 档的
 *  brand 渐变（D-8 禁改语义链，只在本域覆盖）。 */
export const HH_BTN_PRIMARY = `${HH_BTN} bg-none bg-hh-orange px-4 py-2 text-hh-white shadow-hh-primary hover:shadow-hh-primary-hover`;

/** 幽灵按钮（值表 §4.3 .btn-ghost surface 底无边框 + --shadow，hover 升 --shadow-lg）。
 *  bg-none 同上，压掉渐变底图。 */
export const HH_BTN_GHOST = `${HH_BTN} bg-none bg-hh-surface px-4 py-2 text-hh-ink shadow-hh hover:shadow-hh-lg`;

/** 小尺寸按钮（值表 §4.4 .btn-sm：32px 高、横 14px、13px）。 */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 危险文字（§11.4 危险动作 = ghost 壳 + 橙深文字，D-7 零红）。 */
export const HH_BTN_DANGER_TEXT = "text-hh-orange-d hover:bg-hh-orange-soft";

/** 圆形图标按钮（§4.5 size-9 圆壳）。bg-none 压掉共享 Button 渐变底图。 */
export const HH_ICON_BTN =
	"inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-none border border-hh-line bg-hh-surface text-hh-muted transition-all ease-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hh-focus-ring)]";

/* ---------------------------------------------------------- 选中态/分段（C-05） */

/** 分段 pill 基座（§9.5 分段控件：透明壳 + muted 字）。 */
export const HH_PILL =
	"inline-flex items-center justify-center gap-1.5 rounded-full border border-transparent px-3.5 py-1.5 text-sm font-medium text-hh-muted transition-all ease-hh hover:text-hh-ink focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-[var(--hh-focus-ring)]";

/** 分段选中态：ink 底白字（C-05：选中 = ink，不是橙）。 */
export const HH_PILL_SELECTED =
	"border-transparent bg-hh-ink text-hh-white hover:text-hh-white";

/* ---------------------------------------------------------------- 表单（§5） */

/** 输入框（§5.1 .input 14px 圆角 + line 描边 + bg 底 + focus 橙圈）。 */
export const HH_INPUT =
	"h-11 w-full rounded-[14px] border border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted/70 transition-all ease-hh focus:border-hh-orange focus:outline-none focus:ring-[3px] focus:ring-[var(--hh-focus-ring)] disabled:cursor-not-allowed disabled:opacity-50";

/** 多行文本域（同 input 语言，最小高度 96px）。 */
export const HH_TEXTAREA =
	"min-h-24 w-full rounded-[14px] border border-hh-line bg-hh-bg px-3.5 py-2.5 text-sm text-hh-ink placeholder:text-hh-muted/70 transition-all ease-hh focus:border-hh-orange focus:outline-none focus:ring-[3px] focus:ring-[var(--hh-focus-ring)] disabled:cursor-not-allowed disabled:opacity-50";

/** 搜索框（§5.2：同 input + 左图标留白）。 */
export const HH_SEARCH_INPUT = HH_INPUT;

/** Select 触发器（同 input 语言，叠压 shared Select 的旧描边/圆角）。 */
export const HH_SELECT_TRIGGER =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg text-sm text-hh-ink shadow-none hover:bg-hh-fill focus:ring-[3px] focus:ring-[var(--hh-focus-ring)] focus:ring-offset-0";

/** 表单错误输入态（D-7：橙描边 + 橙浅底，无红）。 */
export const HH_INPUT_ERR = "border-hh-orange bg-hh-orange-soft";

/** 错误文案（D-7 橙深字 13px）。 */
export const HH_ERROR_TEXT = "text-[13px] font-medium text-hh-orange-d";

/** 复选框/开关 accent（橙 accent，原生 checkbox 用）。 */
export const HH_CHECK_ACCENT = "size-4 accent-hh-orange";

/* ---------------------------------------------------------------- 开关（§5.4） */

/** Switch 叠压（shared Switch 选中态 → 橙 track）。 */
export const HH_SWITCH =
	"data-[state=checked]:bg-hh-orange data-[state=unchecked]:bg-hh-line";

/* ---------------------------------------------------------------- 对话框（§6） */

/** 对话框容器（§6.1 24px 圆角 surface 底 + shadow-lg，叠压 shared DialogContent）。 */
export const HH_DIALOG_CONTENT =
	"max-h-[85vh] gap-0 overflow-y-auto rounded-[24px] border-hh-line bg-hh-surface p-6 shadow-hh-lg sm:max-w-lg";

/** 对话框标题（18px/800 ink）。 */
export const HH_DIALOG_TITLE =
	"text-lg font-extrabold tracking-[-0.01em] text-hh-ink";

/**
 * 对话框容器 · 内滚动变体（容器固定高度 + 内部滚动，供长详情弹窗使用；
 * 与 HH_DIALOG_CONTENT 互斥，避免 overflow 冲突）。
 */
export const HH_DIALOG_CONTENT_FIXED =
	"gap-0 max-h-[85vh] grid-rows-[auto,1fr] overflow-hidden rounded-[24px] border-hh-line bg-hh-surface p-6 shadow-hh-lg";

/** 对话框说明 muted。 */
export const HH_DIALOG_DESC = "text-sm text-hh-muted";

/** 对话框确认按钮（主 CTA 橙，hover 只加深投影；写动作本身零点击，仅视觉）。
 *  bg-none 压掉共享 Button 渐变。 */
export const HH_DIALOG_ACTION = `${HH_BTN} bg-none bg-hh-orange px-4 py-2 text-hh-white shadow-hh-primary hover:shadow-hh-primary-hover`;

/** 对话框取消按钮（ghost 壳：surface 无边框 + 阴影两档）。bg-none 同上。 */
export const HH_DIALOG_CANCEL = `${HH_BTN} bg-none bg-hh-surface px-4 py-2 text-hh-ink shadow-hh hover:shadow-hh-lg`;

/* ---------------------------------------------------------------- 表格（§11.1） */

/** 表格容器（24px 圆角 + line 描边 + surface 底）。 */
export const HH_TABLE_CONTAINER =
	"overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface";

/** 表头单元格（fill 底 12px/700 muted）。 */
export const HH_TABLE_HEAD =
	"h-auto border-hh-line bg-hh-fill px-3.5 py-2.5 text-xs font-semibold text-hh-muted";

/** 单元格（line 分隔 + ink 文字）。 */
export const HH_TABLE_CELL = "border-hh-line px-3.5 py-3 text-sm text-hh-ink";

/** 表格行 hover（§11.1 fill 底 hover）。 */
export const HH_TABLE_ROW_HOVER = "transition-colors ease-hh hover:bg-hh-fill";

/* ---------------------------------------------------------------- 提示条（§7） */

/** 提示条（橙浅底 + 橙深字 14px 圆角）。 */
export const HH_NOTICE =
	"rounded-[14px] border border-hh-orange/25 bg-hh-orange-soft p-3 text-[13px] text-hh-orange-d";

/** 警告条（#FFF4D6/#8A6400，值表 §1.2 唯一警告色对）。 */
export const HH_NOTICE_WARN =
	"rounded-[14px] border border-hh-warn-bg bg-hh-warn-bg p-3 text-[13px] text-hh-warn-text";

/** 中性提示块（fill 底 muted 字）。 */
export const HH_NOTICE_SOFT =
	"rounded-[14px] bg-hh-fill p-3 text-[13px] text-hh-muted";

/** 描述/引用块（fill 底 14px 圆角 muted 正文）。 */
export const HH_BLOCK_SOFT =
	"rounded-[14px] bg-hh-fill p-3 text-sm text-hh-muted";

/* ---------------------------------------------------------------- 骨架（§8） */

/** 骨架卡（24px 圆角 fill 底）。 */
export const HH_SKELETON_CARD =
	"rounded-[24px] border border-hh-line bg-hh-fill p-5";

/** 骨架条（animate-pulse fill 底圆条）。 */
export const HH_SKELETON_BAR = "animate-pulse rounded-full bg-hh-fill";
