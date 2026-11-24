import { isOrganizationAdminByMembership } from "@/modules/shared/organizations/lib/organization-admin";
import { OrganizationMembersAdmin } from "@account/organizations/components/OrganizationMembersAdmin";
import { OrganizationMembersBlock } from "@account/organizations/components/OrganizationMembersBlock";
import { getActiveOrganization, getSession } from "@shared/auth/lib/server";
import { redirect } from "next/navigation";

export default async function OrganizationSettingsMembersPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const organization = await getActiveOrganization(slug);
	const session = await getSession();

	if (!organization) {
		redirect("/");
	}

	// DEF-ORG-005（B3）× CROSS-07 调用侧对齐：只认组织成员角色，
	// 平台 admin/super_admin 旁路移除（helper 本体修复归 CROSS-07 票）
	const userIsAdmin = isOrganizationAdminByMembership(
		organization,
		session?.user?.id,
	);

	if (userIsAdmin) {
		return <OrganizationMembersAdmin organizationSlug={slug} />;
	}
	return <OrganizationMembersBlock organizationId={organization.id} />;
}
