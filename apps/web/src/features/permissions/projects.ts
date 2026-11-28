import { db } from "@community/lib-server/database/prisma/client";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { canManageEvent } from "./events";

/** 判定作品能否在活动之外直接打开所需的最小作品字段 */
export interface ProjectOutsideEventInput {
	id: string;
	userId: string;
	isSubmission: boolean;
	/** 作者是否授权社区展示——已授权的活动作品对所有人开放直接查看 */
	communityUseAuth: boolean;
}

/** 当前访问者的最小会话字段（session.user 的子集） */
export interface ProjectViewer {
	id: string;
	role?: string | null;
}

/**
 * 作品能否以「独立作品」形态被当前访问者直接打开
 * （/projects/[projectId] SSR 及其 metadata 与
 * GET /api/projects/public/detail/:id 共用同一判定）
 *
 * 作品隔离（F2）：活动投稿流创建的作品（isSubmission=true）不在公开作品面收录
 * （作品列表 / 同作者「更多作品」/ 名片 / sitemap 只列个人作品），但线上既有深链
 * ——投稿详情「来源项目」、收藏、社区帖子——都指向活动作品的项目页，直接查看
 * 一刀切 404 对活动站过于 disruptive。直接查看因此与公开活动画廊同源，按「作者
 * 是否授权社区展示」分流：
 * - 个人作品不经本闸，恒为 true（可见性仍由调用方既有的 isComplete/profilePublic
 *   口径决定）；
 * - 活动作品且已授权社区展示（communityUseAuth=true）→ 任何人可打开，与该作品
 *   出现在活动画廊的条件一致；
 * - 活动作品且未授权社区展示 → 不进公开画廊，也不作为独立作品对外开放，仅管理者
 *   可打开：作者本人、平台管理员（/admin/projects 的「查看」直达作品页，门槛同为
 *   isAdmin）、管理着该作品所属任一活动的用户（复用 canManageEvent：活动组织者 /
 *   活动管理员 / 组织 owner|admin，与报名管理端点同门槛，报名管理页的作品链接
 *   不被打断）；游客与其余用户不可见。
 *
 * 入参字段均为必填：判定依赖的 userId / isSubmission / communityUseAuth 必须真的被
 * 查询出来，显式 select 漏字段会直接编译失败。两端必须共用本函数，否则会出现
 * 「首屏正常、refetch 变不存在」的口径分裂。
 */
export async function canViewProjectOutsideEvent(
	project: ProjectOutsideEventInput,
	viewer?: ProjectViewer | null,
): Promise<boolean> {
	if (!project.isSubmission) {
		return true;
	}
	// 已授权社区展示：与公开活动画廊同一口径，无需再看访问者身份
	if (project.communityUseAuth) {
		return true;
	}
	if (!viewer) {
		return false;
	}
	if (project.userId === viewer.id || isAdmin(viewer)) {
		return true;
	}

	const submissions = await db.eventProjectSubmission.findMany({
		where: { projectId: project.id },
		select: { eventId: true },
	});
	for (const submission of submissions) {
		if (await canManageEvent(submission.eventId, viewer.id)) {
			return true;
		}
	}
	return false;
}
