import { cn } from "@community/lib-shared/utils";

/**
 * B22 P016 /admin/dashboard 域私有花火常量（工单 IMPL-R2-13 白名单内）。
 *
 * SuperAdminDashboard 在 modules/account/admin/components（禁改），页级 scoped
 * className 叠压迁移（主 Agent 许可通道）。
 *
 * 指标色映射（D-7：全批零红零绿零靛蓝；值表 §2.2 .num 语言）：
 * - text-green-600（今日新增/成功类）→ orange-d（正 accents）
 * - text-blue/purple/yellow-600 → ink（中性强调）
 * - text-orange-600 → hh-orange（原 tailwind orange 600 非花火值）
 * - Badge destructive（待处理>0）→ warn 对 #FFF4D6/#8A6400（花火唯一警告色）
 * - 边框 border-green-600 → orange-d
 * 常量族与 config/debug/emails 各域同值不同名（勿跨批 import，先例 huahuo-tasks.ts）。
 */

/** 组件族公共叠压（与 config/emails 同值不同名，各域自持一份） */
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
	"[&_[class*='text-green-600']]:text-hh-orange-d [&_[class*='text-green-700']]:text-hh-orange-d [&_[class*='text-green-800']]:text-hh-orange-d [&_[class*='text-green-900']]:text-hh-orange-d [&_[class*='text-green-400']]:text-hh-orange-d [&_[class*='bg-green-100']]:bg-hh-orange-soft [&_[class*='border-green-600']]:border-hh-orange-d",
	"[&_[class*='text-blue-600']]:text-hh-ink [&_[class*='text-blue-800']]:text-hh-ink [&_[class*='text-blue-900']]:text-hh-ink [&_[class*='text-blue-400']]:text-hh-ink [&_[class*='bg-blue-100']]:bg-hh-fill",
	"[&_[class*='text-purple-600']]:text-hh-ink [&_[class*='bg-purple-100']]:bg-hh-fill",
	"[&_[class*='text-yellow-600']]:text-hh-ink [&_[class*='bg-yellow-100']]:bg-hh-fill",
	"[&_[class*='text-orange-600']]:text-hh-orange",
);

/** P016 dashboard 页级叠压 scope（指标大数字保留组件原字号，仅映射色相）。 */
export const HH_DASHBOARD_SCOPE = cn(HH_CORE);
