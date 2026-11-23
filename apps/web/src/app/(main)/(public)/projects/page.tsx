import { ProjectsTabs } from "@/modules/public/projects/components/ProjectsTabs";
import {
	SITE_FALLBACK_OG_IMAGE,
	getSiteUrl,
} from "@/modules/public/shared/lib/og-metadata";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

// SEOP-3（SEO-05）：列表页补 OG（原列表页完全无 og: 标签，社交分享无预览）
export async function generateMetadata(): Promise<Metadata> {
	const t = await getTranslations("projects");
	const title = t("meta.title");
	const description = t("meta.description");

	return {
		title,
		description,
		openGraph: {
			title,
			description,
			url: `${getSiteUrl()}/projects`,
			type: "website",
			images: [SITE_FALLBACK_OG_IMAGE],
		},
		twitter: {
			card: "summary",
			title,
			description,
			images: [SITE_FALLBACK_OG_IMAGE],
		},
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
