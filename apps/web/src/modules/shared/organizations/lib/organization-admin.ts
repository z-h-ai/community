/**
 * CROSS-07 口径（调用侧对齐，DEF-ORG-005 B3）：平台 admin/super_admin 不
 * 视作组织管理员，组织管理判定仅认组织成员角色（owner/admin）。
 *
 * `isOrganizationAdmin`（@community/lib-shared/auth/lib/helper）本体仍带
 * 平台角色旁路，helper 修复归 CROSS-07 票；org 域页面级守卫按已裁口径在
 * 调用侧对齐到本函数。只收紧不放宽：组织 owner/admin 判定结果与原实现
 * 完全一致，仅移除平台角色旁路。
 */

interface OrganizationMemberLike {
	userId?: string | null;
	role?: string | null;
}

interface OrganizationWithMembersLike {
	members?: OrganizationMemberLike[] | null;
}

export function isOrganizationAdminByMembership(
	organization: OrganizationWithMembersLike | null | undefined,
	userId: string | null | undefined,
): boolean {
	if (!organization?.members || !userId) {
		return false;
	}
	return organization.members.some(
		(member) =>
			member.userId === userId &&
			(member.role === "owner" || member.role === "admin"),
	);
}
