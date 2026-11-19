import { cn } from "@community/lib-shared/utils";

/**
 * B14 组织创建与邀请域（P049 new-organization / P050 invitation complete-profile /
 * P051 invitation / P095 apply / P096 invite-member）及其消费表单组件
 * （modules/public/organizations/components/{OrganizationApplicationForm,
 * OrganizationMemberInvitationForm}.tsx + modules/account/organizations/components/
 * {EnhancedCreateOrganizationForm,OrganizationInvitationModal,
 * InvitationProfileCompletionForm}.tsx，工单 IMPL-R2-09 白名单内）
 * 本批私有的花火表单样式常量。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §10.3 表单：字段 label 13px/700（错误态随 FormLabel data-error 换橙深）、
 *   small 12px muted；`.input` 44px/圆角 14/1px line/底 var(--bg)；focus 橙边 +
 *   0 0 0 3px rgba(217,119,87,.15) + 底 #fff；`.input.err`（D-7）错误橙边 +
 *   orange-soft 底（覆盖共享 Input 的 aria-invalid 红系；共享 Input 已随 S-05
 *   全局生效，此处同值保证页内控件一致）；只读输入底 var(--fill)。
 * - §10.3 `.notice`：横 16px、上 12px、圆角 14px、13px、orange-d/orange-soft
 *   （整页/区块错误提示标准容器）；花火无红色系，唯一警告色对 = warn
 *   #FFF4D6/#8A6400（§1.3/§10.5 tag.warn，用于琥珀色警示条换肤）；
 *   中性信息条以 fill/muted 同形派生。
 * - §11.3 长表单/多步流程推导：步骤指示复用 §10.7 `.stagebar` 语言
 *   （已完成 ink、当前 orange、未到 fill）；主操作 46px（event.js:51/171
 *   内联推导），次操作 `.btn-ghost`；校验错误橙系不引入红色。
 * - §10.3 多选 chip `.chips`：span 高 36px、横 14px、圆角 999px、13px/600、
 *   底 var(--fill)；`:checked + span` 底 var(--orange) 字白（选中 = CTA 橙，
 *   与 C-05「列表页签选中 ink」不同域：chip 多选选中用橙）。
 * 卡片/按钮/标签基族与 B13 huahuo-organizations.ts 同目录同值，直接复用
 * 不复写（同目录同域常量族，文件零触碰仅 import）。
 */

/** 值表 §10.3 `.field label`：13px/700（错误态随 FormLabel data-error 换橙深） */
export const HH_FIELD_LABEL = cn(
	"text-[13px] font-bold text-hh-ink",
	"data-[error=true]:text-hh-orange-d",
);

/** 值表 §10.3 `.field label`（组标题档）：13px/700，无错误态（字段组/段落小标题） */
export const HH_GROUP_LABEL = "text-[13px] font-bold text-hh-ink";

/** 值表 §10.3 `.field small`：12px muted 说明 */
export const HH_FIELD_HELP = "mt-1.5 text-xs leading-[1.6] text-hh-muted";

/** 值表 §10.3 字段错误：橙系文字（覆盖 FormMessage 默认 destructive，D-7） */
export const HH_FIELD_ERROR = "text-xs font-medium text-hh-orange-d";

/**
 * 值表 §10.3 `.input`：44px / 圆角 14 / 1px line / 底 var(--bg)；focus 橙边 +
 * 橙环 + 底 #fff；`.input.err`（D-7）：错误橙边 + orange-soft 底。
 */
export const HH_INPUT =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 focus-visible:outline-none aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none aria-invalid:ring-hh-orange/15";

/** 值表 §10.3 `.textarea`：96px 档派生（12px 14px 内距、resize 纵向），余同 `.input` */
export const HH_TEXTAREA = cn(HH_INPUT, "h-auto min-h-24 py-3");

/** 值表 §10.3 `.select`（token 版：44px/圆角 14/带边/底 bg）作用域覆盖共享
 * SelectTrigger/触发按钮（packages/ui 禁碰），含错误橙口径。 */
export const HH_SELECT_TRIGGER =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-0 text-sm text-hh-ink shadow-none transition-[border-color,box-shadow] duration-150 hover:bg-hh-fill focus-visible:border-hh-orange focus-visible:ring-hh-orange/15 focus-visible:shadow-[var(--hh-focus-ring)] data-[placeholder]:text-hh-muted";

/** 值表 §10.3 `.notice`：橙浅底提示条（错误/警示统一容器，图标由调用方排） */
export const HH_NOTICE =
	"rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";

/** 值表 §1.3/§10.5 唯一警告色对：#FFF4D6 底 #8A6400 字（琥珀警示条换肤专用） */
export const HH_NOTICE_WARN =
	"rounded-[14px] bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text";

/** 值表 §10.2 `.card.soft` 派生中性信息条：fill 底 muted 字（非错误提示） */
export const HH_NOTICE_SOFT =
	"rounded-[14px] bg-hh-fill px-4 py-3 text-[13px] leading-[1.6] text-hh-muted";

/** 值表 §11.3 主操作推导：高 46px（event.js:51/171 内联用法） */
export const HH_BTN_LG = "h-[46px]";

/** 值表 §10.3 多选 chip 基类（`.chips span`）：36px 高、横 14px、圆角 999px、13px/600 */
export const HH_CHIP =
	"inline-flex h-9 shrink-0 cursor-pointer select-none items-center gap-1 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-200 ease-hh";

/**
 * 值表 §11.3 步骤指示（`.stagebar` 语言派生到编号圆点）：
 * 已完成 ink 底白字 / 当前 orange 底白字 / 未到 fill 底 muted 字。
 */
export const HH_STEP_DONE = "bg-hh-ink text-hh-white";
export const HH_STEP_CURRENT = "bg-hh-primary text-hh-white shadow-hh-primary";
export const HH_STEP_TODO = "bg-hh-fill text-hh-muted";
export const HH_STEP_TRACK_DONE = "bg-hh-ink";
export const HH_STEP_TRACK_TODO = "bg-hh-fill";
