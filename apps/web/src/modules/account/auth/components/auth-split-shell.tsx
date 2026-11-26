import { Logo } from "@community/ui/shared/Logo";
import { SparklesIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import type { PropsWithChildren } from "react";

/**
 * DARK-R1-ACCOUNT · T1 · auth 桌面「品牌区 + 表单区」分栏壳
 *
 * 缺陷：auth 全部 11 页桌面（≥lg）是居中窄卡（AuthWrapper main max-w-md
 * 382–430px），工单 DARK-RESPONSIVE-R1 要求桌面「该宽的地方宽」。
 *
 * 修法（<lg 零变化）：
 * - 卡片放宽由 auth/layout.tsx 通过 AuthWrapper 既有 contentClass 注入
 *   （`lg:max-w-5xl lg:p-0 lg:overflow-hidden`，twMerge 后置合并压掉
 *   lg:p-8；max-w-md 仍在 <lg 生效）——共享 AuthWrapper 本体零改动。
 * - 本组件在卡片内部做两栏：左栏品牌区（hidden lg:flex，移动端不渲染
 *   视觉），右栏表单区承载 children。移动端外层是普通 div + 无样式包裹，
 *   与改前单列逐像素同构（块级子元素边距折叠行为不变，故 <lg 不用 flex）。
 * - 品牌区文案全部复用既有 hero.* i18n key（en/zh 均已存在），零新增 key；
 *   颜色全部语义 token（bg-hh-orange-soft / text-hh-ink / border-hh-line /
 *   bg-hh-orange 的透明度派生），暗色由 globals.css .dark 的 --hh-* 反转
 *   自动协调（orange-soft 暗色为 16% 橙的透明叠层，无刺眼白块）。
 */

/** 品牌区卖点清单（既有 hero.features.item1–4，勿改 key） */
const FEATURE_KEYS = ["item1", "item2", "item3", "item4"] as const;

export async function AuthSplitShell({ children }: PropsWithChildren) {
	const t = await getTranslations();

	return (
		<div className="w-full lg:grid lg:grid-cols-2 lg:items-stretch">
			{/* 品牌区：仅桌面渲染；底色 orange-soft 与右栏 surface 由 1px line 分隔 */}
			<aside className="relative hidden overflow-hidden bg-hh-orange-soft lg:flex lg:flex-col lg:justify-between lg:gap-10 lg:border-r lg:border-hh-line lg:p-10 xl:p-12">
				{/* 花火装饰（纯视觉，token 派生透明度，双主题自适应） */}
				<div
					aria-hidden
					className="pointer-events-none absolute -right-20 -bottom-24 size-72 rounded-full bg-hh-orange/10"
				/>
				<div
					aria-hidden
					className="pointer-events-none absolute -top-16 right-8 size-40 rounded-full border border-dashed border-hh-orange/30"
				/>
				<div
					aria-hidden
					className="pointer-events-none absolute top-28 -left-12 size-24 rounded-full bg-hh-orange/10"
				/>

				<div className="relative">
					{/* 品牌标识：缩小一档（覆盖 Logo 内部 img 尺寸，不改共享组件） */}
					<Logo className="[&>div]:mr-0 [&_img]:h-9" />
				</div>

				<div className="relative">
					<p className="inline-flex items-center rounded-full border border-hh-line bg-hh-surface px-3 py-1 text-xs font-bold text-hh-orange-d">
						{t("hero.v2.communityTag")}
					</p>
					<h2 className="mt-4 font-brand text-[32px] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink xl:text-[38px]">
						{t("hero.v2.titlePart1")}
						<br />
						<span className="text-hh-orange">
							{t("hero.v2.titlePart2")}
						</span>
					</h2>
					<p className="mt-4 text-sm leading-[1.7] text-hh-muted">
						{t("hero.v2.subtitle1")}
					</p>
					<p className="mt-1 text-sm leading-[1.7] text-hh-muted">
						{t("hero.v2.subtitle2")}
					</p>
				</div>

				<div className="relative">
					<p className="text-[13px] font-bold text-hh-ink">
						{t("hero.features.title")}
					</p>
					<ul className="mt-3 space-y-2.5">
						{FEATURE_KEYS.map((item) => (
							<li
								key={item}
								className="flex items-center gap-2.5 text-[13px] leading-[1.6] text-hh-ink"
							>
								<span
									aria-hidden
									className="size-1.5 shrink-0 rounded-full bg-hh-orange"
								/>
								{t(`hero.features.${item}`)}
							</li>
						))}
					</ul>
				</div>

				<p className="relative flex items-center gap-2 text-[13px] font-semibold text-hh-muted">
					<SparklesIcon
						aria-hidden
						className="size-4 text-hh-orange"
					/>
					{t("hero.v2.socialProof")}
				</p>
			</aside>

			{/* 表单区：桌面自带内距（卡片 lg:p-0），移动端零附加样式 */}
			<div className="min-w-0 lg:flex lg:flex-col lg:justify-center lg:px-10 lg:py-10 xl:px-12 xl:py-12">
				{children}
			</div>
		</div>
	);
}
