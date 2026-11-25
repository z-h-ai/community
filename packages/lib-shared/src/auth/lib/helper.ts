interface ActiveOrganizationMember {
	userId?: string | null;
	role?: string | null;
}

interface ActiveOrganization {
	members?: ActiveOrganizationMember[] | null;
}

/**
 * CROSS-07（B3）：平台 admin/super_admin 不再视作组织管理员，组织管理
 * 判定只认组织成员角色（owner/admin）。调用侧请优先使用
 * `isOrganizationAdminByMembership`（apps/web org 域守卫口径）。
 */
export function isOrganizationAdmin(
	organization?: ActiveOrganization | null,
	user?: {
		id: string;
	} | null,
) {
	const userOrganizationRole = organization?.members?.find((member: any) => {
		if ("userId" in member && typeof member.userId === "string") {
			return member.userId === user?.id;
		}
		return false;
	})?.role;

	return ["owner", "admin"].includes(userOrganizationRole ?? "");
}
