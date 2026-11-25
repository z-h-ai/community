import { PostFeed } from "@/modules/public/posts/components/PostFeed";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/posts/components/huahuo-posts";
import {
	SITE_FALLBACK_OG_IMAGE,
	getSiteUrl,
} from "@/modules/public/shared/lib/og-metadata";
import type { Metadata } from "next";

// SEOP-3（SEO-05）：列表页补 OG（原列表页完全无 og: 标签，社交分享无预览）
export const metadata: Metadata = {
	title: "动态 - 社区",
	description: "浏览社区动态，分享想法、学习笔记和作品",
	openGraph: {
		title: "动态 - 社区",
		description: "浏览社区动态，分享想法、学习笔记和作品",
		url: `${getSiteUrl()}/posts`,
		type: "website",
		images: [SITE_FALLBACK_OG_IMAGE],
	},
	twitter: {
		card: "summary",
		title: "动态 - 社区",
		description: "浏览社区动态，分享想法、学习笔记和作品",
		images: [SITE_FALLBACK_OG_IMAGE],
	},
};

export default async function PostsPage({
	searchParams,
}: {
	searchParams: Promise<{ create?: string | string[] }>;
}) {
	// T-PUB-TABBAR-CREATE：TabBar「发动态」直达 /posts?create=true，落地即自动打开发帖弹窗
	const { create } = await searchParams;
	const createParam = Array.isArray(create) ? create[0] : create;
	const defaultCreateOpen = createParam === "true";

	// B19 花火迁移（工单 IMPL-R2-12）：画布 #FAFAF8 + 版心 1040px（值表 §1.1/§3，原 max-w-2xl 玻璃壳退出）
	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<PostFeed defaultCreateOpen={defaultCreateOpen} />
			</div>
		</div>
	);
}
