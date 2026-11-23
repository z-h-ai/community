import { PostDetail } from "@/modules/public/posts/components/PostDetail";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/posts/components/huahuo-posts";
import {
	getSiteUrl,
	SITE_FALLBACK_OG_IMAGE,
	toMetaDescription,
} from "@/modules/public/shared/lib/og-metadata";
import { db } from "@community/lib-server/database";
import type { Metadata } from "next";
import { notFound } from "next/navigation";

interface PostDetailPageProps {
	params: Promise<{ postId: string }>;
}

export async function generateMetadata({
	params,
}: PostDetailPageProps): Promise<Metadata> {
	const { postId } = await params;
	const post = await db.post.findUnique({
		where: { id: postId },
		select: { title: true, content: true, images: true },
	});

	if (!post) {
		return { title: "帖子详情" };
	}

	// SEOP-3（SEO-05/07）：详情页补 OG；description 剥 Markdown（原样输出 "## …" 原始语法）
	const title =
		post.title || toMetaDescription(post.content, "帖子", 50) || "帖子详情";
	const description = toMetaDescription(post.content, "浏览社区动态");
	const image = post.images?.[0] || SITE_FALLBACK_OG_IMAGE;

	return {
		title: `${title} - 社区动态`,
		description,
		// SEOP-5（SEO-04）：canonical 收敛到规范 id 形态
		alternates: {
			canonical: `${getSiteUrl()}/posts/${postId}`,
		},
		openGraph: {
			title: `${title} - 社区动态`,
			description,
			type: "article",
			images: [image],
		},
		twitter: {
			card: "summary_large_image",
			title: `${title} - 社区动态`,
			description,
			images: [image],
		},
	};
}

export default async function PostDetailPage({ params }: PostDetailPageProps) {
	const { postId } = await params;

	// SEOP-2（SEO-03）：不存在/已删的帖子不再返回 200 空壳（会被搜索引擎
	// 收录垃圾页）——服务端查询兜底 notFound()，对齐 /u 页行为
	const post = await db.post.findUnique({
		where: { id: postId },
		select: { id: true },
	});
	if (!post) {
		notFound();
	}

	// B19 花火迁移（工单 IMPL-R2-12）：画布 #FAFAF8 + 版心 1040px（值表 §1.1/§3，原 max-w-2xl 玻璃壳退出）
	return (
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<PostDetail postId={postId} />
			</div>
		</div>
	);
}
