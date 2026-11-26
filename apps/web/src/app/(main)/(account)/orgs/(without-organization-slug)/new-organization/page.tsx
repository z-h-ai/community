import {
	RestrictedAction,
	canUserDoAction,
	getMembershipLevelName,
} from "@/features/permissions";
import {
	HH_BTN_GHOST,
	HH_CARD_DASHED,
	HH_H3,
	HH_MUTED_TEXT,
	HH_TAG_MUTED,
} from "@/modules/public/organizations/components/huahuo-organizations";
import { EnhancedCreateOrganizationForm } from "@account/organizations/components/EnhancedCreateOrganizationForm";
import { config } from "@community/config";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import type { MembershipLevel } from "@prisma/client";
import { getOrganizationList, getSession } from "@shared/auth/lib/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export default async function NewOrganizationPage() {
	const organizations = await getOrganizationList();
	const session = await getSession();

	if (
		!config.organizations.enable ||
		(!config.organizations.enableUsersToCreateOrganizations &&
			(!config.organizations.requireOrganization ||
				organizations.length > 0))
	) {
		return redirect("/");
	}

	// 检查用户是否有创建组织的权限
	const permissionCheck = canUserDoAction(
		{
			membershipLevel: session?.user?.membershipLevel as MembershipLevel,
			role: session?.user?.role, // SHELL-11: 管理侧角色豁免新朋友门槛
		},
		RestrictedAction.CREATE_ORGANIZATION,
	);

	// 如果没有权限，显示提示信息（P049 达到限制态：花火空态标准容器）
	if (!permissionCheck.allowed) {
		return (
			<div className="mx-auto w-full max-w-md px-4 pt-3 pb-16 lg:pt-9">
				<div className={cn(HH_CARD_DASHED, "space-y-3 text-left")}>
					<h1 className={HH_H3}>无法创建组织</h1>
					<p className={HH_MUTED_TEXT}>{permissionCheck.reason}</p>
					<p className={cn(HH_MUTED_TEXT, "flex items-center gap-2")}>
						当前用户身份：
						<span className={HH_TAG_MUTED}>
							{getMembershipLevelName(
								(session?.user
									?.membershipLevel as MembershipLevel) ||
									null,
							)}
						</span>
					</p>
				</div>
				<div className="mt-6 flex gap-2">
					<Button asChild variant="outline" className={HH_BTN_GHOST}>
						<Link href="/">返回首页</Link>
					</Button>
				</div>
			</div>
		);
	}

	return (
		// DARK-R1 D-ORG-04b：页级版心放开桌面档，避免盖住表单组件的 lg:max-w-4xl 两列平铺
		<div className="mx-auto w-full max-w-2xl px-4 pt-3 pb-16 lg:max-w-4xl lg:pt-9">
			<EnhancedCreateOrganizationForm />
		</div>
	);
}
