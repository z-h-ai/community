import { cn } from "@community/lib-shared/utils";

/**
 * B12 个人账号设置域（P063 danger-zone / P064 general / P065 notifications /
 * P066 privacy / P067 security 及其页内组件）本批私有的花火样式常量 ·
 * 工单 IMPL-R2-08。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §1.1 画布/版心、§2.2 文字层级（.h1 30/800/-.01em、.h3 16/700、
 *   .page-head 副文 14px muted、字段 label 13px/700、small 12px muted）。
 * - §10.2 卡片：.card surface+1px line+24px 圆角+24px 内距+--shadow；
 *   .card.soft（fill 底）；.card.dashed（空态标准容器）。
 * - §10.5 标签：.tag 24px 高、12px/600；hot/warn 两色 + ink
 *   （花火无红色系，warn #FFF4D6/#8A6400 是唯一警告色对）。
 * - §10.1 按钮：40px 胶囊基类与 primary/ghost 变体；disabled opacity .4 +
 *   cursor（§12 补 opacity 过渡）；active scale .97；primary=orange 两档投影。
 *   与 auth 域 huahuo-form.tsx / B10 huahuo-profile.ts 同值不同文件：
 *   常量模块不跨域 import（auth 文件带 "use client"，被服务端组件引入会把
 *   client 边界拖进 RSC 图），故在此按同值复写，取值源唯一（值表）不漂移。
 *   例外（工单 T-ACCOUNT-FIX-01 AC-19）：`.input` 以 auth 域
 *   huahuo-form.tsx 为单源 re-export——该常量经核实无服务端组件消费方，
 *   re-export 绑定不会被 RSC 图取值。
 * - §10.3 表单：.input 44px/圆角 14/1px line/底 var(--bg)；focus 橙边 +
 *   0 0 0 3px rgba(217,119,87,.15) + 底 #fff；.input.err 橙边 + orange-soft 底
 *   （D-7 错误橙口径，覆盖共享 Input 的 aria-invalid 红系；共享 Input 已随
 *   S-05 全局生效，本文件同值保证页内自定义控件一致）。
 * - §11.4 设置页推导：区块 = secTitle + .card + .row 行列表（label + 当前值 +
 *   右侧 .btn-ghost .btn-sm）；危险区 = 单独 .card，动作文字 var(--orange-d)
 *   （花火无红色系）；布尔项 .check/开关 accent orange（选中 = CTA 橙）；
 *   多选选中态 ink（C-05：选中不是橙，本域无多选 chips，预留 tag/ink）。
 * - 共享 SettingsList/SettingsItem（modules/shared/components/）为工单禁碰件
 *   （B12 外另有 orgs settings×2 + me/edit 消费方），其壳仍是布局中性
 *   bg-card/border-border 容器 → 本域以内容层（控件/文字/按钮/图标/标签）
 *   花火化交付，区块外壳待共享件属主统一收敛（依赖登记见交付报告）。
 */

/** 值表 §1.1 画布：页面底 #FAFAF8（壳层 TopBar 68px 桌面 / 56px 移动之外） */
export const HH_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";

/** 值表 §正文 `.main/.page`：版心 1040px 居中；移动左右 16px 上 12px、桌面左右 32px 上 36px */
export const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";

/** 值表 §2.2 `.h1`：30px/800/1.2/-.01em */
export const HH_PAGE_TITLE =
	"text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.page-head p`：14px、上 6px、muted */
export const HH_PAGE_SUB = "mt-1.5 text-sm leading-[1.6] text-hh-muted";

/** 值表 §2.2 `.h3`：16px/700/1.4（区块内标题） */
export const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §10.3 `.field label`：13px/700（分组小标题/字段标签） */
export const HH_GROUP_TITLE = "text-[13px] font-bold text-hh-ink";

/** 值表 §10.3 `.field small` / `.muted`：12px muted 说明 */
export const HH_GROUP_HELP = "text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3 `.field label`：13px/700（错误态随 FormLabel data-error 换橙深） */
export const HH_FIELD_LABEL = cn(
	"text-[13px] font-bold text-hh-ink",
	"data-[error=true]:text-hh-orange-d",
);

/** 值表 §10.3 字段错误：橙系文字（覆盖 FormMessage 默认 destructive，D-7） */
export const HH_FIELD_ERROR = "text-xs font-medium text-hh-orange-d";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
export const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明（次级信息卡） */
export const HH_CARD_SOFT =
	"rounded-[24px] border border-transparent bg-hh-fill p-4 shadow-none";

/** 值表 §10.5 `.sp-item` / §10.3 `.notice` 族：14px 圆角子面板（区块内分组行卡） */
export const HH_PANEL =
	"rounded-[14px] border border-hh-line bg-hh-surface p-4 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线 + 居中 + padding 40px 24px（空态标准容器） */
export const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface px-6 py-10 text-center shadow-none";

/** 值表 §10.7 行列表（admin `.row`）：gap 12px、下边 1px line */
export const HH_ROW = "flex items-center gap-3 border-b border-hh-line py-3.5";

/** 值表 §10.7 `.row` 末行去边 */
export const HH_ROW_LAST = "border-b-0";

/** 值表 §10.5 `.tag` 基类：24px、横 10px、12px/600、只读胶囊 */
export const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";

/** 值表 §10.5 `.tag`（默认）：fill 底 muted 字 */
export const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");

/** 值表 §10.5 `.tag.hot`：orange-soft 底 orange-d 字（生效/已绑定态） */
export const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.5 `.tag.warn`：#FFF4D6 底 #8A6400 字（唯一警告色对，状态标签专用） */
export const HH_TAG_WARN = cn(HH_TAG, "bg-hh-warn-bg text-hh-warn-text");

/** 值表 §10.1 `.btn` 基类（含 §12 opacity 过渡修正与 disabled 语义） */
export const HH_BTN = cn(
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform,opacity,background,color] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]",
	"disabled:pointer-events-auto disabled:cursor-not-allowed disabled:opacity-40 disabled:shadow-none",
);

/** 值表 §10.1 `.btn-primary`（静止投影 .28 / hover .38，底色不变）。
 * `bg-none` 压掉 Button 原生 default 变体的品牌渐变，确保主按钮为纯花火橙。 */
export const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`（白底 + shadow，hover 升 shadow-lg） */
export const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-hh-lg",
);

/** 值表 §10.1 `.btn-sm`：32px 高、横 14px、13px（§11.4 行内/次要操作标准档） */
export const HH_BTN_SM = "h-8 gap-1.5 px-3.5 text-[13px]";

/** 值表 §11.4 危险区推导：ghost 按钮壳 + orange-d 动作文字（花火无红色系） */
export const HH_BTN_DANGER_TEXT = "text-hh-orange-d";

/** 值表 §10.1 图标按钮（.btn-ghost 语言 + 36px 圆）：会话/凭据行内移除键 */
export const HH_ICON_BTN =
	"size-9 shrink-0 rounded-full border-hh-line bg-hh-surface text-hh-muted shadow-hh hover:bg-hh-fill hover:text-hh-ink hover:shadow-hh-lg";

/** 值表 §10.3 `.input`：44px / 圆角 14 / 1px line / 底 bg；focus 橙边 + 橙环；
 * `.input.err`（D-7）：错误橙边 + orange-soft 底（同边色，仅底色区分）。
 * AC-19 输入单源收敛：本域该常量改由 auth 域 huahuo-form.tsx 单源导出
 * （同值），此处按原导出名 re-export，`./huahuo-settings` 消费方不受影响。 */
export { HH_INPUT } from "@/modules/account/auth/components/huahuo-form";

/**
 * 值表 §10.3 `.select`（token 版：44px/圆角 14/带边/底 bg，弹窗表单档）。
 * 作用域覆盖共享 SelectTrigger（packages/ui 禁碰），含错误橙口径。
 */
export const HH_SELECT_TRIGGER =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-0 text-sm text-hh-ink shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:ring-hh-orange/15 focus-visible:shadow-[var(--hh-focus-ring)] aria-invalid:border-hh-orange aria-invalid:ring-hh-orange/15 data-[placeholder]:text-hh-muted";

/** 值表 §11.4 开关推导：选中 = CTA 橙（.chips `:checked + span` 橙底白字同源） */
export const HH_SWITCH =
	"data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";

/**
 * PasswordInput 作用域（packages/ui 禁碰，经 data-slot 选择器整体迁移）：
 * 内层 Input 按 §10.3 `.input` 44px/圆角 14/1px line/focus 橙环 + D-7 错误橙；
 * 可见性切换按钮（无 data-slot，直接子元素）从品牌色改 orange/ink 语言。
 * 特异性 (0,2,0) 高于 Input 原语基类，与 auth 域 HH_PHONE_FIELD 同法。
 */
export const HH_PASSWORD_FIELD = cn(
	"[&_[data-slot=input]]:h-11 [&_[data-slot=input]]:rounded-[14px] [&_[data-slot=input]]:border-hh-line [&_[data-slot=input]]:bg-hh-bg [&_[data-slot=input]]:px-3.5 [&_[data-slot=input]]:text-sm [&_[data-slot=input]]:text-hh-ink [&_[data-slot=input]]:shadow-none [&_[data-slot=input]]:transition-[border-color,box-shadow] [&_[data-slot=input]]:duration-150",
	"[&_[data-slot=input]:focus-visible]:border-hh-orange [&_[data-slot=input]:focus-visible]:bg-hh-surface [&_[data-slot=input]:focus-visible]:shadow-[var(--hh-focus-ring)] [&_[data-slot=input]:focus-visible]:ring-hh-orange/15",
	"[&_[data-slot=input][aria-invalid=true]]:border-hh-orange [&_[data-slot=input][aria-invalid=true]]:bg-hh-orange-soft [&_[data-slot=input][aria-invalid=true]]:shadow-none",
	"[&>button]:text-hh-orange [&>button]:transition-colors [&>button]:duration-150 [&>button:hover]:text-hh-orange-d [&>button:focus-visible]:text-hh-orange-d",
);

/** 值表 §10.3 `.notice`：橙浅底提示条（区块内错误/警示统一容器） */
export const HH_NOTICE =
	"flex items-start gap-2 rounded-[14px] border-0 bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §11.4 唯一警告色对：#FFF4D6 底 #8A6400 字（凭据揭示等高风险提示条） */
export const HH_NOTICE_WARN =
	"rounded-[14px] border-0 bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text";

/** 值表 §10.3 复选/OTP 槽位：圆角 14、1px line、底 bg、focus 橙边 + 橙环。
 * AC-23 对齐 auth 域 hhOtpSlotClass：data-[active=true] 橙边 + 3px 橙 15% 环、
 * aria-invalid（hasError）橙边 + orange-soft 底（`.input.err`，仅视觉）。 */
export const HH_OTP_SLOT =
	"w-11 h-11 rounded-[14px] border border-hh-line bg-hh-bg text-lg font-bold text-hh-ink shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:shadow-[var(--hh-focus-ring)] data-[active=true]:border-hh-orange data-[active=true]:ring-[3px] data-[active=true]:ring-hh-orange/15 data-[active=true]:shadow-none aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none";
