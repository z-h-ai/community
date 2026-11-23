import { PostContent } from "@/modules/public/blog/components/PostContent";
import {
	HH_COVER_DETAIL,
	HH_CRUMB_LINK,
	HH_DATE_TEXT,
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_TITLE,
	HH_READING_COLUMN,
	HH_TAG_MUTED,
} from "@/modules/public/blog/components/huahuo-blog";
import { getPostBySlug } from "@/modules/public/blog/utils/lib/posts";
import { getActivePathFromUrlParam } from "@community/lib-shared/content";
import { getBaseUrl } from "@community/lib-shared/utils";
import { getLocale, getTranslations } from "next-intl/server";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";

// Enable ISR: Revalidate every 24 hours for blog posts (content rarely changes)
export const revalidate = 86400;

type Params = {
	path: string;
};

export async function generateMetadata(props: { params: Promise<Params> }) {
	const params = await props.params;

	const { path } = params;

	const locale = await getLocale();
	const slug = getActivePathFromUrlParam(path);
	const post = await getPostBySlug(slug, { locale });

	return {
		title: post?.title,
		description: post?.excerpt,
		openGraph: {
			title: post?.title,
			description: post?.excerpt,
			images: post?.image
				? [
						post.image.startsWith("http")
							? post.image
							: new URL(post.image, getBaseUrl()).toString(),
					]
				: [],
		},
	};
}

/**
 * P073 /blog/[...path] 博客详情（工单 IMPL-R1-13：reading 版型，画布 #FAFAF8）。
 * 视觉：值表 §11.2 阅读列 720px 统一页头/封面/正文宽度（原页头 672px、正文
 * 768px、封面整版心三种宽度混排 → 单一阅读列）；页头 = §2.2 .h1 + 作者/
 * 日期/标签元信息行（avatar.sm 26px、日期 tabular muted、标签 .tag 默认族）；
 * 封面 = §8 媒体 16/10 圆角 24px；返回链接 = §2.2 .crumb 13px muted hover ink；
 * 正文 = PostContent（HH_PROSE 花火排版）。
 * 行为零变化：slug 解析、getPostBySlug、`!post → redirect("/blog")` 失效回退、
 * generateMetadata、revalidate=86400 逐字零改动；日期 Intl en-US 输出不变。
 */
export default async function BlogPostPage(props: { params: Promise<Params> }) {
	const { path } = await props.params;
	const locale = await getLocale();

	const t = await getTranslations();

	const slug = getActivePathFromUrlParam(path);
	const post = await getPostBySlug(slug, { locale });

	if (!post) {
		redirect("/blog");
	}

	const { title, date, authorName, authorImage, tags, image, mdx } = post;

	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className={HH_READING_COLUMN}>
					<div className="mb-6">
						<Link href="/blog" className={HH_CRUMB_LINK}>
							&larr; {t("blog.back")}
						</Link>
					</div>

					<h1 className={HH_PAGE_TITLE}>{title}</h1>

					<div className="mt-3 flex flex-wrap items-center justify-start gap-x-4 gap-y-2">
						{authorName && (
							<div className="flex items-center gap-2">
								{authorImage && (
									<div className="relative size-[26px] shrink-0 overflow-hidden rounded-full border border-hh-line bg-hh-fill">
										<Image
											src={authorImage}
											alt={authorName}
											fill
											sizes="28px"
											className="object-cover object-center"
										/>
									</div>
								)}
								<p className="text-[13px] leading-[1.6] font-semibold text-hh-muted">
									{authorName}
								</p>
							</div>
						)}

						<p className={HH_DATE_TEXT}>
							{Intl.DateTimeFormat("en-US").format(
								new Date(date),
							)}
						</p>

						{tags && (
							<div className="flex flex-1 flex-wrap gap-1.5">
								{tags.map((tag) => (
									<span key={tag} className={HH_TAG_MUTED}>
										#{tag}
									</span>
								))}
							</div>
						)}
					</div>

					{image && (
						<div className={HH_COVER_DETAIL}>
							<Image
								src={image}
								alt={title}
								fill
								sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
								className="object-cover object-center"
							/>
						</div>
					)}

					<PostContent content={mdx} />
				</div>
			</div>
		</div>
	);
}
