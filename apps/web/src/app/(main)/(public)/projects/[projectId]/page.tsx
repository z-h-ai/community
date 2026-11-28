import {
	type ProjectViewer,
	canViewProjectOutsideEvent,
} from "@/features/permissions/projects";
import { ProjectDetailClient } from "@/modules/public/projects/detail/ProjectDetailClient";
import {
	SITE_FALLBACK_OG_IMAGE,
	getSiteUrl,
	toMetaDescription,
} from "@/modules/public/shared/lib/og-metadata";
import { db } from "@community/lib-server/database";
import { getSession } from "@shared/auth/lib/server";
import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { notFound } from "next/navigation";

// Enable ISR: Revalidate every 30 minutes for projects
// dynamicParams: 允许运行时生成未预渲染的项目页面
export const dynamicParams = true;
export const revalidate = 1800;

async function getProjectForMetadata(
	projectId: string,
	viewer?: ProjectViewer | null,
) {
	// :projectId 路径参数兼容项目 id 与 shortId 双标识（非 CUID 主键的项目无法按 shortId 命中）
	const project = await db.project.findFirst({
		where: { OR: [{ id: projectId }, { shortId: projectId }] },
		select: {
			id: true,
			userId: true,
			isSubmission: true,
			// canViewProjectOutsideEvent 的判定字段，显式 select 必须带全
			communityUseAuth: true,
			shortId: true,
			title: true,
			description: true,
			screenshots: true,
		},
	});
	// 作品隔离（F2）：对当前访问者不可直接打开的活动作品（未授权社区展示、或投稿
	// 全部被驳回，且非管理者），metadata 与页面同为「作品不存在」，不把作品标题/
	// 描述/截图漏进 404 页的 <head>
	if (!project || !(await canViewProjectOutsideEvent(project, viewer))) {
		return null;
	}
	return project;
}

async function getProject(projectId: string, viewer?: ProjectViewer | null) {
	// :projectId 路径参数兼容项目 id 与 shortId 双标识（非 CUID 主键的项目无法按 shortId 命中）
	const project = await db.project.findFirst({
		where: { OR: [{ id: projectId }, { shortId: projectId }] },
		include: {
			user: {
				select: {
					id: true,
					name: true,
					username: true,
					userRoleString: true,
					image: true,
				},
			},
			_count: {
				select: {
					likes: true,
					comments: true,
				},
			},
		},
	});

	// 作品隔离（F2）：活动作品（isSubmission=true）直接查看与公开活动画廊同源——
	// 已授权社区展示且至少一场投稿处于公开状态的，任何人可打开（投稿详情「来源
	// 项目」/收藏/社区帖子深链到这里；被审核驳回的除外）；其余仅作者本人、平台
	// 管理员、所属活动管理者可打开。规则与 GET /api/projects/public/detail/:id
	// 共用，避免首屏与 refetch 口径分裂。
	// 判定先于浏览量累计，被拦下的访问不计数
	if (
		!project ||
		!project.user ||
		!(await canViewProjectOutsideEvent(project, viewer))
	) {
		return null;
	}

	// W2 评论计数统一口径：活路径写统一 comment 表（entityType=PROJECT），
	// 旧 ProjectComment[] 关系（_count.comments）恒 0；按可见评论口径统计
	//（status=ACTIVE 且未软删，与 queries/comments.ts getEntityCommentStats 一致）
	const [commentCount] = await Promise.all([
		db.comment.count({
			where: {
				entityType: "PROJECT",
				entityId: project.id,
				status: "ACTIVE",
				isDeleted: false,
			},
		}),
		// Increment view count
		db.project.update({
			where: { id: project.id },
			data: { viewCount: { increment: 1 } },
		}),
	]);

	return {
		...project,
		_count: { ...project._count, comments: commentCount },
	};
}

async function getUserLike(projectId: string, userId?: string) {
	if (!userId) {
		return null;
	}

	return await db.projectLike.findUnique({
		where: {
			projectId_userId: {
				projectId,
				userId,
			},
		},
	});
}

async function getUserBookmark(projectId: string, userId?: string) {
	if (!userId) {
		return null;
	}

	return await db.projectBookmark.findUnique({
		where: {
			projectId_userId: {
				projectId,
				userId,
			},
		},
	});
}

async function getMoreProjectsFromUser(
	userId: string,
	excludeProjectId: string,
) {
	return await db.project.findMany({
		where: {
			userId,
			id: { not: excludeProjectId },
			// 作品隔离（F2）：「更多作品」只推荐个人作品，活动作品留在活动里
			isSubmission: false,
		},
		include: {
			user: {
				select: {
					id: true,
					name: true,
					username: true,
					userRoleString: true,
					image: true,
				},
			},
			_count: {
				select: {
					likes: true,
					comments: true,
				},
			},
		},
		orderBy: {
			createdAt: "desc",
		},
		take: 3,
	});
}

export async function generateMetadata({
	params,
}: {
	params: Promise<{ projectId: string }>;
}): Promise<Metadata> {
	const { projectId } = await params;
	const locale = await getLocale();
	// 作品隔离（F2）：metadata 与页面同口径——活动作品按访问者判定能否独立打开
	const session = await getSession();
	const project = await getProjectForMetadata(projectId, session?.user);

	if (!project) {
		return {
			title: "Project Not Found",
		};
	}

	const isZh = locale?.startsWith("zh");
	const pageTitle = isZh
		? `了解项目：${project.title}`
		: `${project.title} | Community Projects`;
	const shareTitle = isZh ? pageTitle : project.title;
	const fallback = isZh
		? "查看社区项目的详细介绍。"
		: "Explore this Zhihui project.";
	// SEOP-3（SEO-07）：description 剥 Markdown 取纯文本前 ~160 字
	//（原样输出 "## 无障碍地图…" 原始语法）；og:image 用首张截图，缺省回全站兜底
	const description = toMetaDescription(project.description, fallback);
	const image = project.screenshots?.[0] || SITE_FALLBACK_OG_IMAGE;

	return {
		title: pageTitle,
		description,
		// SEOP-5（SEO-04）：canonical 收敛到规范 shortId/id 形态——双标识
		//（id 与 shortId 均可打开）只让一个 URL 进索引
		alternates: {
			canonical: `${getSiteUrl()}/projects/${project.shortId || project.id}`,
		},
		openGraph: {
			title: shareTitle,
			description,
			images: [image],
		},
		twitter: {
			card: "summary_large_image",
			title: shareTitle,
			description,
			images: [image],
		},
	};
}

interface ProjectDetailPageProps {
	params: Promise<{ projectId: string }>;
}

export default async function ProjectDetailPage({
	params,
}: ProjectDetailPageProps) {
	const { projectId } = await params;
	const session = await getSession();

	// 获取初始数据用于SSR，如果项目不存在会返回null
	const project = await getProject(projectId, session?.user);

	// 如果项目不存在，返回404
	if (!project) {
		notFound();
	}

	// 获取用户交互数据作为初始数据
	const [userLike, userBookmark] = session?.user?.id
		? await Promise.all([
				getUserLike(project.id, session.user.id),
				getUserBookmark(project.id, session.user.id),
			])
		: [null, null];

	// 构造初始数据
	const initialData = {
		...project,
		userLike: !!userLike,
		userBookmark: !!userBookmark,
	};

	return (
		<ProjectDetailClient
			projectId={projectId}
			currentUserId={session?.user?.id}
			initialData={initialData}
		/>
	);
}
