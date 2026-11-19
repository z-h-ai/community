import { PostListItem } from "@/modules/public/blog/components/PostListItem";
import {
	HH_KICKER,
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
} from "@/modules/public/blog/components/huahuo-blog";
import { getAllPosts } from "@/modules/public/blog/utils/lib/posts";
import { getLocale, getTranslations } from "next-intl/server";

export async function generateMetadata() {
	const t = await getTranslations();
	return {
		title: t("blog.title"),
	};
}

/**
 * P074 /blog 博客列表（工单 IMPL-R1-13：list 版型，画布 #FAFAF8）。
 * 视觉：页头 = 值表 §2.2 page-head（kicker 眉题 + .h1 + 14px muted 副文，
 * 容器下 24px）；栅格 = §3 .grid gap 16px、§8 断点口径 lg=901px 单列切换。
 * 行为零变化：getAllPosts → published/locale 过滤 → date 降序 → PostListItem
 * 数据链与 key 逐字零改动。
 */
export default async function BlogListPage() {
	const locale = await getLocale();
	const t = await getTranslations();

	const posts = await getAllPosts();

	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="mb-6">
					<p className={HH_KICKER}>Blog</p>
					<h1 className={HH_PAGE_TITLE}>{t("blog.title")}</h1>
					<p className={HH_PAGE_SUB}>{t("blog.description")}</p>
				</div>

				<div className="grid gap-4 lg:grid-cols-2">
					{posts
						.filter(
							(post) => post.published && locale === post.locale,
						)
						.sort(
							(a, b) =>
								new Date(b.date).getTime() -
								new Date(a.date).getTime(),
						)
						.map((post) => (
							<PostListItem post={post} key={post.path} />
						))}
				</div>
			</div>
		</div>
	);
}
