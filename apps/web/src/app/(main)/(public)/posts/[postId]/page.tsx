import { PostDetail } from "@/modules/public/posts/components/PostDetail";
import {
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
} from "@/modules/public/posts/components/huahuo-posts";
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
		select: { title: true, content: true },
	});

	const title = post?.title || post?.content?.slice(0, 50) || "帖子详情";

	return {
		title: `${title} - 社区动态`,
		description: post?.content?.slice(0, 160),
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
