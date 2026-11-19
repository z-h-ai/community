import { ProjectsTabs } from "@/modules/public/projects/components/ProjectsTabs";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("projects");

	return {
		title: t("meta.title"),
		description: t("meta.description"),
	};
}

/**
 * P103 项目发现入口 · 工单 IMPL-R1-11
 *
 * 版心：值表 §3 `.page` max-width 1040px 居中、桌面 padding 36px 32px、
 * 移动 12px 上距 + 16px 侧距（lg=901px，C-03）——与 B01 P088 /projects/events
 * 页壳同值（HH_PAGE_SHELL）。数据面零改动：仅 getSession → ProjectsTabs。
 */
export default async function ProjectsPage() {
	const session = await getSession();

	return (
		<div className="mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
			<ProjectsTabs isAuthenticated={!!session?.user} />
		</div>
	);
}
