import { cn } from "@community/lib-shared/utils";

/**
 * B22 P014 /admin/config 域私有花火常量（工单 IMPL-R2-13 白名单内）。
 *
 * SystemConfigCenter 在 modules/account/admin/components（禁改），本单通过
 * 页级 scoped className 叠压迁移（主 Agent 许可通道）：页面包一层容器，
 * 以 `[&_[data-slot=…]]` / `[&_[class*=…]]` 任意变体压过组件族取值。
 *
 * 取值来源 docs/design-system/rules/huahuo-derived-v1.md：
 * - §10.2 .card（surface/line/24px/p24/--shadow）、§10.6 field、§10.5 .tag 族、
 * - §10.4 按钮语言（主 CTA orange 实底、次级 surface 描边 pill）、
 * - D-7：全批零红零绿零靛蓝（green→orange-d、blue/purple/yellow→ink/fill、
 *   red/destructive→warn 对 #FFF4D6/#8A6400）、D-8：品牌渐变语义链本体不动，
 *   仅页内 bg-none + bg-hh-primary 叠压。
 * 常量族与 debug/dashboard/emails 各域同值不同名（勿跨批 import，先例 huahuo-tasks.ts）。
 */

/** 组件族公共叠压（config/dashboard/emails 同值不同名，各域自持一份） */
const HH_CORE = cn(
	// 页面文字基色：scope 容器继承（不以 text-foreground 通配，避免误伤 *-foreground 变体）
	"text-hh-ink",
	// 组件内 h1 降档为值表 §2.2 .sec-title 语言（壳已有 30px .h1，避免双大标题）
	"[&_h1]:text-xl [&_h1]:leading-[1.3] [&_h1]:font-extrabold [&_h1]:tracking-[-0.01em] [&_h1]:text-hh-ink",
	// 次级文字：muted（含 text-muted-foreground/70 斜杠变体，substring 命中）
	"[&_[class*='text-muted-foreground']]:text-hh-muted",
	// 边线统一 line（命中 border-border/60、border-border/40、border-input）
	"[&_[class*='border-border']]:border-hh-line [&_[class*='border-input']]:border-hh-line",
	// 旧 muted 面板/骨架 → fill；旧 bg-background(/70) → surface
	"[&_[class*='bg-muted']]:bg-hh-fill [&_[class*='bg-background']]:bg-hh-surface",
	// §10.2 .card：24px 圆角 + line 边 + surface 底 + p24 + --shadow（glass 死类无 live 背景，此处为实升级）
	"[&_[data-slot='card']]:rounded-[24px] [&_[data-slot='card']]:border [&_[data-slot='card']]:border-hh-line [&_[data-slot='card']]:bg-hh-surface [&_[data-slot='card']]:p-6 [&_[data-slot='card']]:shadow-hh [&_[data-slot='card']]:backdrop-blur-none",
	"[&_[data-slot='card-title']]:text-[15px] [&_[data-slot='card-title']]:font-bold [&_[data-slot='card-title']]:tracking-[-0.005em] [&_[data-slot='card-title']]:text-hh-ink",
	"[&_[data-slot='card-description']]:text-[13px] [&_[data-slot='card-description']]:text-hh-muted",
	"[&_[data-slot='label']]:text-[13px] [&_[data-slot='label']]:font-semibold [&_[data-slot='label']]:text-hh-ink",
	// 按钮族一律 pill（§10.4）
	"[&_[data-slot='button']]:rounded-full",
	// default 变体靛蓝渐变（D-8 变量本体不动）：页内 bg-none + orange 实底叠压
	"[&_[data-slot='button'].bg-linear-to-br]:bg-none [&_[data-slot='button'].bg-linear-to-br]:bg-hh-primary [&_[data-slot='button'].bg-linear-to-br]:text-hh-white [&_[data-slot='button'].bg-linear-to-br]:shadow-hh-primary [&_[data-slot='button'].bg-linear-to-br:hover]:bg-hh-primary [&_[data-slot='button'].bg-linear-to-br:hover]:shadow-[var(--hh-shadow-primary-hover)]",
	// outline 变体（glass-panel + bg-card/70 玻璃死类）→ surface 描边 pill，hover fill + 抬升
	"[&_[data-slot='button'].glass-panel]:border-0 [&_[data-slot='button'].glass-panel]:bg-hh-surface [&_[data-slot='button'].glass-panel]:text-hh-ink [&_[data-slot='button'].glass-panel]:shadow-hh [&_[data-slot='button'].glass-panel:hover]:border-0 [&_[data-slot='button'].glass-panel:hover]:bg-hh-fill [&_[data-slot='button'].glass-panel:hover]:text-hh-ink [&_[data-slot='button'].glass-panel:hover]:shadow-hh-lg",
	// ghost hover accent → fill
	"[&_[data-slot='button'][class*='hover:bg-accent']:hover]:bg-hh-fill",
	// Badge → §10.5 .tag 胶囊族（保留组件原字号基座，改形状/语义色）
	"[&_[data-slot='badge']]:rounded-full [&_[data-slot='badge']]:h-6 [&_[data-slot='badge']]:px-2.5 [&_[data-slot='badge']]:text-[11px] [&_[data-slot='badge']]:tracking-[0.02em] [&_[data-slot='badge']]:normal-case [&_[data-slot='badge']]:border-hh-line",
	"[&_[data-slot='badge'].bg-muted]:bg-hh-fill [&_[data-slot='badge'].bg-muted]:text-hh-muted [&_[data-slot='badge'].bg-muted]:border-transparent",
	"[&_[data-slot='badge'].bg-primary]:bg-hh-selected [&_[data-slot='badge'].bg-primary]:text-hh-white [&_[data-slot='badge'].bg-primary]:border-transparent",
	"[&_[data-slot='badge'].bg-background]:bg-hh-surface [&_[data-slot='badge'].text-foreground]:text-hh-muted",
	// destructive/success/warning/info 四族语义色映射（D-7）
	"[&_[class*='bg-red-50']]:bg-hh-warn-bg [&_[class*='text-red-700']]:text-hh-warn-text [&_[class*='border-red-200']]:border-hh-warn-bg [&_[class*='hover:bg-red-100']:hover]:bg-hh-warn-bg",
	"[&_[class*='bg-green-50']]:bg-hh-orange-soft [&_[class*='text-green-700']]:text-hh-orange-d [&_[class*='border-green-200']]:border-hh-orange-soft",
	"[&_[class*='bg-amber-50']]:bg-hh-warn-bg [&_[class*='text-amber-700']]:text-hh-warn-text [&_[class*='border-amber-200']]:border-hh-warn-bg",
	"[&_[class*='bg-blue-50']]:bg-hh-fill [&_[class*='text-blue-700']]:text-hh-ink [&_[class*='border-blue-200']]:border-hh-line",
	// 通用散点色映射（D-7）：green→orange-d、blue/purple/yellow→ink/fill、orange-600→hh-orange
	"[&_[class*='text-green-600']]:text-hh-orange-d [&_[class*='text-green-700']]:text-hh-orange-d [&_[class*='text-green-800']]:text-hh-orange-d [&_[class*='text-green-900']]:text-hh-orange-d [&_[class*='text-green-400']]:text-hh-orange-d [&_[class*='bg-green-100']]:bg-hh-orange-soft [&_[class*='border-green-600']]:border-hh-orange-d",
	"[&_[class*='text-blue-600']]:text-hh-ink [&_[class*='text-blue-800']]:text-hh-ink [&_[class*='text-blue-900']]:text-hh-ink [&_[class*='text-blue-400']]:text-hh-ink [&_[class*='bg-blue-100']]:bg-hh-fill",
	"[&_[class*='text-purple-600']]:text-hh-ink [&_[class*='bg-purple-100']]:bg-hh-fill",
	"[&_[class*='text-yellow-600']]:text-hh-ink [&_[class*='bg-yellow-100']]:bg-hh-fill",
	"[&_[class*='text-orange-600']]:text-hh-orange",
	// Switch/Checkbox checked：primary（D-8 语义链消费 token，不动变量本体）
	"[&_[data-slot='switch'][data-state='checked']]:bg-hh-primary [&_[data-slot='switch'][data-state='checked']]:border-hh-primary [&_[data-slot='switch-thumb']]:bg-hh-surface",
	"[&_[data-slot='checkbox']]:border-hh-line [&_[data-slot='checkbox'][data-state='checked']]:border-hh-primary [&_[data-slot='checkbox'][data-state='checked']]:bg-hh-primary [&_[data-slot='checkbox'][data-state='checked']]:text-hh-white",
	// §10.6 field：surface 底 + line 边 + 14px 圆角，focus 橙边 + 橙晕
	"[&_[data-slot='input']]:h-11 [&_[data-slot='input']]:rounded-[14px] [&_[data-slot='input']]:border [&_[data-slot='input']]:bg-hh-surface [&_[data-slot='input']]:px-3.5 [&_[data-slot='input']]:shadow-none [&_[data-slot='input']:focus-visible]:border-hh-orange [&_[data-slot='input']:focus-visible]:ring-hh-orange/20 [&_[data-slot='input']::selection]:bg-hh-orange/20 [&_[data-slot='input']::selection]:text-hh-ink",
	"[&_[data-slot='textarea']]:rounded-[14px] [&_[data-slot='textarea']]:border [&_[data-slot='textarea']]:bg-hh-surface [&_[data-slot='textarea']]:px-3.5 [&_[data-slot='textarea']]:py-3 [&_[data-slot='textarea']]:shadow-none [&_[data-slot='textarea']:focus-visible]:border-hh-orange [&_[data-slot='textarea']:focus-visible]:ring-hh-orange/20",
);

/**
 * P014 config 页级叠压 scope。
 * 保存动作按钮（bg-green-600 + default 渐变）→ orange 实底 pill：写动作零点击红线不变，
 * 仅视觉；未保存 badge（bg-orange-50/text-orange-700/border-orange-300）→ orange-soft 族。
 */
export const HH_CONFIG_SCOPE = cn(
	HH_CORE,
	// 保存配置 / 保存全部（组件自带 bg-green-600 hover:bg-green-700 + default 渐变）
	"[&_[data-slot='button'][class*='bg-green-600']]:bg-none [&_[data-slot='button'][class*='bg-green-600']]:bg-hh-primary [&_[data-slot='button'][class*='bg-green-600']]:text-hh-white [&_[data-slot='button'][class*='bg-green-600']]:shadow-hh-primary [&_[data-slot='button'][class*='hover:bg-green-700']:hover]:bg-hh-primary [&_[data-slot='button'][class*='hover:bg-green-700']:hover]:shadow-[var(--hh-shadow-primary-hover)]",
	// 未保存 badge 橙系（原 tailwind orange 300/50/700 → 花火 orange 族）
	"[&_[class*='bg-orange-50']]:bg-hh-orange-soft [&_[class*='text-orange-700']]:text-hh-orange-d [&_[class*='border-orange-300']]:border-hh-orange/40 [&_[class*='ring-orange-400']]:ring-hh-orange/20",
);
