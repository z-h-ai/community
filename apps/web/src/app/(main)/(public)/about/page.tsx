import { HuahuoHome } from "@/modules/public/home/huahuo/huahuo-home";
import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";

/**
 * P072 /about · 工单 IMPL-R1-02 任务 1–2
 *
 * 方向 (a)「同版复用」：与首页共用 huahuo-home 组件族（P070 交付物）。
 * 依据（页卡「与首页共享 LandingPageSections，记录是否保留同版」）：
 * 1. P070 迁移后 `LandingPageSections`（九个旧视觉 section）的全站消费者
 *    仅剩本页（rg 核验：/(home) 页只是文档注释引用），旧实现已与首页视觉脱钩；
 * 2. 选 (b) 花火化 LandingPageSections 会为本页单独维护第二套落地版型，
 *    与首页必然漂移，违背页卡「共享变更联动」的核对目标；
 * 3. 选 (a) 后旧组件消费者清零，闭环 IMPL-R1-01 登记「旧组件退役」：
 *    LandingPageSections 与九个旧 section 已删除（rg 复核零消费方），
 *    ContactForm 不在退役范围（/contact 仍在消费）。
 * 文案语义不变：本页历史上就是渲染首页 sections，故沿用 home 词表与
 * `page.home` metadata，仅视觉随组件族走 hh token。
 */

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("page.home");

	return {
		title: t("title"),
		description: t("description"),
	};
}

export default async function AboutPage() {
	const locale = await getLocale();

	return <HuahuoHome locale={locale} />;
}
