import { cn } from "@community/lib-shared/utils";

/**
 * B07 提交作品四页（P035/P034 表单链 + P085 投票页 + P087 轮播页）本批私有的
 * 花火样式常量 · 工单 IMPL-R2-05。
 *
 * 取值全部来自 docs/design-system/rules/huahuo-derived-v1.md（值表）：
 * - §10.3 表单：`.input/.select/.textarea` 44px / 圆角 14px / 1px line / 底
 *   var(--bg)；focus 橙边 + 0 0 0 3px rgba(217,119,87,.15) + 白底；`.err`
 *   橙边 + orange-soft 底（与 focus 共边色）；`.field` 必填 em 橙色左 4px。
 * - §10.3 `.drop`：1.5px dashed rgba(20,20,19,.2)、圆角 16px、居中、
 *   底 var(--bg)、hover 边橙。
 * - §10.3 `.chips`：36px 胶囊、fill 底 13px/600、选中橙底白字；`.check` 16px、
 *   accent 橙。
 * - §10.1 按钮：40px 胶囊 14px/600、primary=orange 投影两档（hover 只抬投影）、
 *   长表单主操作 46px 宽 100%（§11.3 推导）。
 * - §11.4 唯一「警告」色对 #FFF4D6/#8A6400 只作警示状态；花火无红色系
 *   （§1.2 无 error token）：共享基类的 aria-invalid 红系由 IMPL-S-05 统一
 *   处理，本批在页面侧按 EmailLoginForm 样板（FIX-R2-03）以同值 aria-invalid
 *   变体覆盖，两端取值一致不漂移。
 *
 * 壳层/卡片/标签/notice/字段文案常量复用 huahuo-events.ts（B06 已签收，
 * 只 import 不改）。
 */

/** 值表 §2.2 `.kicker`（眉题）：12px/700/.14em/uppercase/var(--orange) */
export const HH_KICKER =
	"text-xs font-bold tracking-[0.14em] uppercase text-hh-orange";

/** 值表 §10.3 `.input`：44px / 圆角 14 / 1px line / 底 bg；focus 橙边 + 橙环 + 白底 */
export const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-sm text-hh-ink placeholder:text-hh-muted shadow-none transition-[border-color,box-shadow] duration-150 focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:shadow-[var(--hh-focus-ring)] focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:shadow-none aria-invalid:ring-hh-orange/15";

/** 值表 §10.3 `.textarea`：96px 高、12px 14px 内距 */
export const HH_TEXTAREA = cn(HH_INPUT, "min-h-24 py-3");

/** 值表 §10.3 `.select`（触发器）：同 `.input` 语言，右侧留图标位 */
export const HH_SELECT_TRIGGER =
	"!h-11 !w-full !rounded-[14px] !border-hh-line !bg-hh-bg !px-3.5 !text-sm !text-hh-ink !shadow-none data-[placeholder]:!text-hh-muted hover:!bg-hh-bg focus-visible:!border-hh-orange focus-visible:!shadow-[var(--hh-focus-ring)] aria-invalid:!border-hh-orange aria-invalid:!bg-hh-orange-soft aria-invalid:!shadow-none [&_svg]:!text-hh-muted";

/** 值表 §10.3 必填 `em`：橙色、左距 4px */
export const HH_REQUIRED_STAR = "ml-1 text-hh-orange";

/** 值表 §10.3 `.check`：16px 方框、accent 橙、选中橙底白字 */
export const HH_CHECKBOX =
	"mt-0.5 size-4 rounded-[4px] border-hh-line shadow-none aria-invalid:border-hh-orange data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";

/** 值表 §10.3 单选圆点：line 边、选中橙底 */
export const HH_RADIO_ITEM =
	"size-4 border-hh-line bg-hh-bg shadow-none aria-invalid:border-hh-orange data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary";

/** 值表 §10.3 `.chips` 多选 chip：36px、fill 底 13px/600、选中橙底白字 */
export const HH_CHIP =
	"!h-9 !rounded-full !border-transparent !bg-hh-fill !px-3.5 !text-[13px] !font-semibold !text-hh-ink !shadow-none hover:!bg-hh-orange-soft hover:!text-hh-orange-d data-[state=checked]:!bg-hh-primary data-[state=checked]:!text-hh-white data-[state=on]:!bg-hh-primary data-[state=on]:!text-hh-white";

/** 值表 §10.3 `.drop`：1.5px 虚线、16px 圆角、居中、底 bg、hover 橙边 */
export const HH_DROP_ZONE =
	"cursor-pointer rounded-[16px] border-[1.5px] border-dashed border-[var(--hh-line-dash-strong)] bg-hh-bg px-6 py-6 text-center transition-colors duration-200 ease-hh hover:border-hh-orange";

/** 值表 §10.3 `.drop` 拖拽中/hover 同款橙边（语义 active） */
export const HH_DROP_ZONE_ACTIVE = "border-hh-orange";

/** 值表 §11.4 唯一警告色对：#FFF4D6 底 #8A6400 字（警示提示条） */
export const HH_NOTICE_WARN =
	"rounded-[14px] bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text";

/** 值表 §11.3 长表单主操作：46px、宽 100%、orange 投影两档 */
export const HH_SUBMIT_LG =
	"!h-[46px] !w-full !rounded-full !border-transparent !bg-none !bg-hh-primary !px-[18px] !text-sm !font-semibold !text-hh-white !shadow-hh-primary hover:!bg-hh-orange-d hover:!text-hh-white hover:!shadow-[var(--hh-shadow-primary-hover)]";

/** 值表 §10.3 `.search`：44px、圆角 16、surface 底 + --shadow、无边框 */
export const HH_SEARCH_TRIGGER =
	"!h-11 !w-full !justify-between !rounded-[16px] !border-transparent !bg-hh-surface !px-4 !text-sm !font-normal !text-hh-ink !shadow-hh hover:!bg-hh-surface hover:!text-hh-ink hover:!shadow-hh data-[state=open]:!shadow-hh-lg [&_svg]:!text-hh-muted";
