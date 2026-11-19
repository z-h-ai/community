import { getHomeCopy } from "@/modules/public/home/huahuo/home-copy";
import { HuahuoHome } from "@/modules/public/home/huahuo/huahuo-home";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

/**
 * P070 首页入口 · 工单 IMPL-R1-01 任务 1–3
 *
 * - 渲染：`HuahuoHome`（P070 专属组件，见 modules/public/home/huahuo/），
 *   纯 SSR；`force-dynamic` 保持与全站一致的新鲜度，刷新走同源路由（无 CSR
 *   二次取数、无第二数据源）。
 * - 数据：模块内 `loadHomeData()` 双态接线（DEMO_JSON 开 → createDemoReader；
 *   关 → 真实读取路径），真实路径失败降级引导壳，不进错误边界。
 * - 旧的 `LandingPageSections`（九个旧视觉 section）被 /about 页共用，本单不改
 *   不删，需求已登记交付「依赖登记」由主 Agent 派单。
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
	const locale = await getLocale();
	const t = await getTranslations("hero");
	const copy = getHomeCopy(locale);

	const title = `${t("v2.titlePart1")}${t("v2.titlePart2")} · ${t("v2.communityTag")}`;
	const description = `${t("v2.subtitle1")} ${copy.recentTitle} · ${copy.wallTitle}`;

	return {
		title,
		description,
		openGraph: {
			title,
			description,
			type: "website",
		},
	};
}

export default async function HomePage() {
	const locale = await getLocale();

	return <HuahuoHome locale={locale} />;
}
