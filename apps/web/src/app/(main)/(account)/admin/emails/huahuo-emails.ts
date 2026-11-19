import { cn } from "@community/lib-shared/utils";

/**
 * B22 P018/P019/P020 /admin/emails/{analytics,campaigns,dashboard} 域私有花火常量
 * （工单 IMPL-R2-13 白名单内，三页共用一个 scope）。
 *
 * EmailAnalytics / EmailCampaignManagement / EmailManagementDashboard 在
 * modules/account/admin/components（禁改），页级 scoped className 叠压迁移。
 *
 * 关键映射（值表 §11.1 管理表格推导 + D-7 零红零绿零靛蓝）：
 * - 表格：表头 11px/700/.1em/uppercase/muted（kicker 降档）、行 hover fill、line 分隔；
 * - select pill 34px、search input §10.6 field 语言；
 * - 类型徽章五族：NEWSLETTER(blue)→ink 实底白字、NOTIFICATION(green)→orange-soft/orange-d、
 *   MARKETING(purple)→fill/muted、SYSTEM(red)→warn 对、ANNOUNCEMENT(yellow)→fill/ink；
 * - 状态徽章变体：default→selected ink、secondary→fill/muted、destructive/outline→warn 对/surface；
 * - recharts 折线/柱/饼 stroke|fill 属性选择器重着色（#8884d8→orange、#82ca9d→orange-d、
 *   #ffc658→ink、#ff7300→muted、COLORS 饼图五值同映射；axis/grid/tick → line/muted）；
 *   图例文字 inline style 需 !important 压过。
 * 发送/投递类写动作按钮仅视觉橙化，红线零点击（取证见 harness）。
 * 常量族与 config/dashboard/debug 各域同值不同名（勿跨批 import）。
 */

/** 组件族公共叠压（与 config/dashboard 同值不同名，各域自持一份） */
const HH_CORE = cn(
	"text-hh-ink",
	"[&_h1]:text-xl [&_h1]:leading-[1.3] [&_h1]:font-extrabold [&_h1]:tracking-[-0.01em] [&_h1]:text-hh-ink",
	"[&_[class*='text-muted-foreground']]:text-hh-muted",
	"[&_[class*='border-border']]:border-hh-line [&_[class*='border-input']]:border-hh-line",
	"[&_[class*='bg-muted']]:bg-hh-fill [&_[class*='bg-background']]:bg-hh-surface",
	"[&_[data-slot='card']]:rounded-[24px] [&_[data-slot='card']]:border [&_[data-slot='card']]:border-hh-line [&_[data-slot='card']]:bg-hh-surface [&_[data-slot='card']]:p-6 [&_[data-slot='card']]:shadow-hh [&_[data-slot='card']]:backdrop-blur-none",
	"[&_[data-slot='card-title']]:text-[15px] [&_[data-slot='card-title']]:font-bold [&_[data-slot='card-title']]:tracking-[-0.005em] [&_[data-slot='card-title']]:text-hh-ink",
	"[&_[data-slot='card-description']]:text-[13px] [&_[data-slot='card-description']]:text-hh-muted",
	"[&_[data-slot='label']]:text-[13px] [&_[data-slot='label']]:font-semibold [&_[data-slot='label']]:text-hh-ink",
	"[&_[data-slot='button']]:rounded-full",
	"[&_[data-slot='button'].bg-linear-to-br]:bg-none [&_[data-slot='button'].bg-linear-to-br]:bg-hh-primary [&_[data-slot='button'].bg-linear-to-br]:text-hh-white [&_[data-slot='button'].bg-linear-to-br]:shadow-hh-primary [&_[data-slot='button'].bg-linear-to-br:hover]:bg-hh-primary [&_[data-slot='button'].bg-linear-to-br:hover]:shadow-[var(--hh-shadow-primary-hover)]",
	"[&_[data-slot='button'].glass-panel]:border-0 [&_[data-slot='button'].glass-panel]:bg-hh-surface [&_[data-slot='button'].glass-panel]:text-hh-ink [&_[data-slot='button'].glass-panel]:shadow-hh [&_[data-slot='button'].glass-panel:hover]:border-0 [&_[data-slot='button'].glass-panel:hover]:bg-hh-fill [&_[data-slot='button'].glass-panel:hover]:text-hh-ink [&_[data-slot='button'].glass-panel:hover]:shadow-hh-lg",
	"[&_[data-slot='button'][class*='hover:bg-accent']:hover]:bg-hh-fill",
	"[&_[data-slot='badge']]:rounded-full [&_[data-slot='badge']]:h-6 [&_[data-slot='badge']]:px-2.5 [&_[data-slot='badge']]:text-[11px] [&_[data-slot='badge']]:tracking-[0.02em] [&_[data-slot='badge']]:normal-case [&_[data-slot='badge']]:border-hh-line",
	"[&_[data-slot='badge'].bg-muted]:bg-hh-fill [&_[data-slot='badge'].bg-muted]:text-hh-muted [&_[data-slot='badge'].bg-muted]:border-transparent",
	"[&_[data-slot='badge'].bg-primary]:bg-hh-selected [&_[data-slot='badge'].bg-primary]:text-hh-white [&_[data-slot='badge'].bg-primary]:border-transparent",
	"[&_[data-slot='badge'].bg-background]:bg-hh-surface [&_[data-slot='badge'].text-foreground]:text-hh-muted",
	"[&_[class*='bg-red-50']]:bg-hh-warn-bg [&_[class*='text-red-700']]:text-hh-warn-text [&_[class*='border-red-200']]:border-hh-warn-bg [&_[class*='hover:bg-red-100']:hover]:bg-hh-warn-bg",
	"[&_[class*='bg-green-50']]:bg-hh-orange-soft [&_[class*='text-green-700']]:text-hh-orange-d [&_[class*='border-green-200']]:border-hh-orange-soft",
	"[&_[class*='bg-amber-50']]:bg-hh-warn-bg [&_[class*='text-amber-700']]:text-hh-warn-text [&_[class*='border-amber-200']]:border-hh-warn-bg",
	"[&_[class*='bg-blue-50']]:bg-hh-fill [&_[class*='text-blue-700']]:text-hh-ink [&_[class*='border-blue-200']]:border-hh-line",
	"[&_[class*='text-green-600']]:text-hh-orange-d [&_[class*='text-green-700']]:text-hh-orange-d [&_[class*='text-green-800']]:text-hh-orange-d [&_[class*='text-green-900']]:text-hh-orange-d [&_[class*='text-green-400']]:text-hh-orange-d [&_[class*='border-green-600']]:border-hh-orange-d",
	"[&_[class*='text-blue-600']]:text-hh-ink [&_[class*='text-blue-900']]:text-hh-ink [&_[class*='text-blue-400']]:text-hh-ink",
	"[&_[class*='text-purple-600']]:text-hh-ink [&_[class*='bg-purple-100']]:bg-hh-fill",
	"[&_[class*='text-yellow-600']]:text-hh-ink [&_[class*='bg-yellow-100']]:bg-hh-fill",
	"[&_[class*='text-orange-600']]:text-hh-orange",
	// §10.6 field：search input / textarea / select pill 34px
	"[&_[data-slot='input']]:h-11 [&_[data-slot='input']]:rounded-[14px] [&_[data-slot='input']]:border [&_[data-slot='input']]:bg-hh-surface [&_[data-slot='input']]:px-3.5 [&_[data-slot='input']]:shadow-none [&_[data-slot='input']:focus-visible]:border-hh-orange [&_[data-slot='input']:focus-visible]:ring-hh-orange/20 [&_[data-slot='input']::selection]:bg-hh-orange/20 [&_[data-slot='input']::selection]:text-hh-ink",
	"[&_[data-slot='textarea']]:rounded-[14px] [&_[data-slot='textarea']]:border [&_[data-slot='textarea']]:bg-hh-surface [&_[data-slot='textarea']]:px-3.5 [&_[data-slot='textarea']]:py-3 [&_[data-slot='textarea']]:shadow-none [&_[data-slot='textarea']:focus-visible]:border-hh-orange [&_[data-slot='textarea']:focus-visible]:ring-hh-orange/20",
	"[&_[data-slot='select-trigger']]:h-[34px] [&_[data-slot='select-trigger']]:rounded-full [&_[data-slot='select-trigger']]:border [&_[data-slot='select-trigger']]:bg-hh-surface [&_[data-slot='select-trigger']]:px-3.5 [&_[data-slot='select-trigger']]:shadow-none [&_[data-slot='select-trigger']:focus-visible]:border-hh-orange [&_[data-slot='select-trigger']:focus-visible]:ring-hh-orange/20",
);

/** P018/P019/P020 emails 三页共用页级叠压 scope。 */
export const HH_EMAILS_SCOPE = cn(
	HH_CORE,
	// §11.1 管理表格：表头 kicker 降档、行 hover fill、line 分隔、13px 单元格
	"[&_[data-slot='table-head']]:h-11 [&_[data-slot='table-head']]:px-3 [&_[data-slot='table-head']]:text-[11px] [&_[data-slot='table-head']]:font-bold [&_[data-slot='table-head']]:tracking-[0.1em] [&_[data-slot='table-head']]:uppercase [&_[data-slot='table-head']]:text-hh-muted",
	"[&_[data-slot='table-cell']]:px-3 [&_[data-slot='table-cell']]:text-[13px] [&_[data-slot='table-cell']]:text-hh-ink",
	"[&_[data-slot='table-row']]:border-hh-line [&_[data-slot='table-row']:hover]:bg-hh-fill [&_[data-slot='table-head']]:border-hh-line",
	// 类型徽章五族（campaigns getTypeBadge 的 bg-*-100/text-*-800 → 花火 tag 族）
	"[&_[class*='bg-blue-100']]:bg-hh-ink [&_[class*='text-blue-800']]:text-hh-white",
	"[&_[class*='bg-purple-100']]:bg-hh-fill [&_[class*='text-purple-800']]:text-hh-muted",
	"[&_[class*='bg-yellow-100']]:bg-hh-fill [&_[class*='text-yellow-800']]:text-hh-ink",
	"[&_[class*='bg-red-100']]:bg-hh-warn-bg [&_[class*='text-red-800']]:text-hh-warn-text",
	"[&_[class*='bg-green-100']]:bg-hh-orange-soft",
	// recharts 重着色：折线 stroke / 柱与饼 fill（属性选择器压过 presentation attribute）
	"[&_[stroke='#8884d8']]:stroke-hh-orange [&_[stroke='#82ca9d']]:stroke-hh-orange-d [&_[stroke='#ffc658']]:stroke-hh-ink [&_[stroke='#ff7300']]:stroke-hh-muted",
	"[&_[fill='#8884d8']]:fill-hh-orange [&_[fill='#82ca9d']]:fill-hh-orange-d [&_[fill='#ffc658']]:fill-hh-ink [&_[fill='#ff7300']]:fill-hh-muted",
	"[&_[fill='#0088FE']]:fill-hh-orange [&_[fill='#00C49F']]:fill-hh-orange-d [&_[fill='#FFBB28']]:fill-hh-ink [&_[fill='#FF8042']]:fill-hh-muted [&_[fill='#8884D8']]:fill-hh-warn-text",
	// 坐标轴/网格/图例（图例文字为 inline style，需 !important）
	"[&_.recharts-cartesian-grid-line]:stroke-hh-line [&_.recharts-cartesian-axis-tick-value]:fill-hh-muted [&_.recharts-cartesian-axis-tick-line]:stroke-hh-line [&_.recharts-text]:fill-hh-muted [&_.recharts-legend-item-text]:text-hh-muted! [&_.recharts-legend-item-text]:text-[13px]",
);
