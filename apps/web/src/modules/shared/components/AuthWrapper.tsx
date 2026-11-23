import { config } from "@community/config";
import { Footer } from "@shared/components/Footer";
import { ColorModeToggle } from "@community/ui/shared/ColorModeToggle";
import { LocaleSwitch } from "@community/ui/shared/LocaleSwitch";
import { Logo } from "@community/ui/shared/Logo";
import { cn } from "@community/lib-shared/utils";
import { updateLocale } from "@i18n/lib/update-locale";
import Link from "next/link";
import { type PropsWithChildren, Suspense } from "react";

/**
 * 认证/账户聚焦壳 · 工单 IMPL-S-04（角色 S：AuthWrapper 卡壳花火化）
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（下称「值表」）+
 * rules/full-style.md。QA-04 §9.1 登记的旧视觉（rounded-xl bg-card border-border
 * shadow-sm，bg-card = rgba(255,255,255,.78) 玻璃底、border = 旧蓝灰
 * rgba(15,23,42,.08)）全部清除：
 *
 * - 画布（§1.1 --bg #FAFAF8 页面底，与 HH_CANVAS/StatusState 同口径）。
 * - 卡片舞台横幅（paper 层）：全出血 bg-hh-paper + 上下 1px --line（§5 分隔线语言）。
 *   paper 全出血带为花火真实用法（style.css:302 .slide.s-paper）；auth 域在花火
 *   参考目录无对应页，垂直内距 py-8/lg:py-12 取 slide 内距 48px（桌面，§10.8）与
 *   移动 28px 的就近档，为推导值（登记，不当源测量值引用）。
 * - 卡片（§10.2 .card）：surface 底、1px --line 边、圆角 24px、内距 24px、--shadow
 *  （§6，含 1px 描边环）；lg:p-8 桌面加距沿用既有内容节奏。与 StatusState 卡容器
 *   及 HH_CARD 常量同值，避免同语言多份取值漂移。
 * - 文案/正文层级由 globals.css 基线承接（15px/1.6 Manrope 栈）；加载指示不在
 *   壳层渲染（零新增 DOM 分支），children 的加载/守卫态用 ink/orange 语义
 *   （如 email-verified 的 Loader2 orange）。
 *
 * 兼容性（工单硬性要求）：
 * - props 接口零变化：{ children, contentClass?: string } 原样；contentClass 仍以
 *   cn(tailwind-merge) 后置合并，orgs layout 的 `w-full !max-w-none p-0 border-0
 *   bg-transparent shadow-none` 与改前逐类同结果（p-0 压 p-6、shadow-none 压
 *   shadow-hh、bg-transparent 压 bg-hh-surface、border-0 压 border-width；
 *   lg:p-8 为带变体组不受 p-0 影响，改前亦然）。
 * - 渲染条件零变化：无 session 判定、无守卫/重定向、children 恒渲染。
 * - 壳内禁改件的旧 token 残留（本单不改，登记移交）：Footer minimal 变体
 *   text-foreground/60 text-xs（modules/shared/components/Footer.tsx）、
 *   ColorModeToggle/LocaleSwitch 的 ghost Button（packages/ui）、children 侧
 *   BindPhoneForm 卡壳加载态 Loader2 text-muted-foreground 旧灰 spinner
 *   （modules/account/auth/components/BindPhoneForm.tsx:288-294）→ auth 域批次。
 */

export function AuthWrapper({
	children,
	contentClass,
}: PropsWithChildren<{ contentClass?: string }>) {
	return (
		<div className="flex min-h-screen w-full py-6 bg-hh-bg">
			<div className="flex w-full flex-col items-center justify-between gap-8">
				<div className="container">
					<div className="flex items-center justify-between">
						<Link href="/" className="block">
							<Logo />
						</Link>

						<div className="flex items-center justify-end gap-2">
							{config.i18n.enabled && (
								<Suspense>
									<LocaleSwitch
										onLocaleChange={updateLocale}
									/>
								</Suspense>
							)}
							<ColorModeToggle />
						</div>
					</div>
				</div>

				<div className="w-full border-y border-hh-line bg-hh-paper">
					<div className="container flex justify-center py-8 lg:py-12">
						<main
							className={cn(
								"w-full max-w-md rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh lg:p-8",
								contentClass,
							)}
						>
							{children}
						</main>
					</div>
				</div>

				<Footer variant="minimal" />
			</div>
		</div>
	);
}
