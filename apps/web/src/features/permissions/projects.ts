import { db } from "@community/lib-server/database/prisma/client";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { canManageEvent } from "./events";

/** 判定作品能否在活动之外打开所需的最小作品字段 */
export interface ProjectOutsideEventInput {
	id: string;
	userId: string;
	isSubmission: boolean;
}

/** 当前访问者的最小会话字段（session.user 的子集） */
export interface ProjectViewer {
	id: string;
	role?: string | null;
}

/**
 * 作品能否以「独立作品」形态被当前访问者打开
 * （/projects/[projectId] SSR 与 GET /api/projects/public/detail/:id 共用）
 *
 * 作品隔离（F2）：活动投稿流创建的作品（isSubmission=true）只属于活动，不作为
 * 独立作品对访客开放——此前它与个人作品混在公开作品列表、同作者「更多作品」
 * 和独立详情里。
 * - 个人作品不经本闸，恒为 true（可见性仍由既有 isComplete/profilePublic 口径决定）；
 * - 活动作品仅以下三类可打开，游客一律不可见：
 *   1. 作者本人（与作品详情 W2 owner 放行同口径）；
 *   2. 平台管理员（/admin/projects 的「查看」直达作品页，该页门槛同为 isAdmin）；
 *   3. 管理着该作品所属任一活动的用户——复用 canManageEvent（活动组织者 /
 *      活动管理员 / 组织 owner|admin），与报名管理端点同门槛，保证报名管理页里
 *      的作品链接不被打断。
 *
 * 两端必须共用本函数，否则会出现「首屏正常、refetch 变不存在」的口径分裂。
 */
export async function canViewProjectOutsideEvent(
	project: ProjectOutsideEventInput,
	viewer?: ProjectViewer | null,
): Promise<boolean> {
	if (!project.isSubmission) {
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
