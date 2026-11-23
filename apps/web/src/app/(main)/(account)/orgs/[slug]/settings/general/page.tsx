import { ChangeOrganizationNameForm } from "@account/organizations/components/ChangeOrganizationNameForm";
import { DeleteOrganizationForm } from "@account/organizations/components/DeleteOrganizationForm";
import { OrganizationCommunityForm } from "@account/organizations/components/OrganizationCommunityForm";
import { OrganizationCoverImageForm } from "@account/organizations/components/OrganizationCoverImageForm";
import { OrganizationLogoForm } from "@account/organizations/components/OrganizationLogoForm";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
} from "@account/organizations/components/huahuo-org-settings";
import { Button } from "@community/ui/ui/button";
import { getActiveOrganization } from "@shared/auth/lib/server";
import { ExternalLink } from "lucide-react";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export async function generateMetadata() {
	const t = await getTranslations();

	return {
		title: t("organizations.settings.title"),
	};
}

export default async function OrganizationSettingsPage({
	params,
}: {
	params: Promise<{ slug: string }>;
}) {
	const { slug } = await params;
	const organization = await getActiveOrganization(slug);

	if (!organization) {
		redirect("/");
	}

	// 值表 §11.4 设置页推导：表单分组 = 每组一张 .card（HH_CARD，各表单组件内
	// 持有）；危险操作独立成卡置于末尾（DeleteOrganizationForm warn 色对），
	// 确认链零改动。SettingsList 移除仅影响容器间距，权限门禁零变化。
	// 版心/画布由 settings/layout.tsx 的 HH_PAGE_SHELL 持有（B15 交付，零触碰）。
	return (
		<div>
			{/* 组织首页链接（值表 §10.1 `.btn-ghost .btn-sm`） */}
			<div className="mb-6 flex justify-center sm:justify-end">
				<Link
					href={`/orgs/${organization.slug}`}
					target="_blank"
					rel="noopener noreferrer"
				>
					<Button
						variant="outline"
						size="sm"
						className={`${HH_BTN_GHOST} ${HH_BTN_SM} flex w-full items-center gap-2 sm:w-auto`}
					>
						<ExternalLink className="h-4 w-4" />
						查看组织首页
					</Button>
				</Link>
			</div>

			{/* 表单分组（logo/封面/名称/社区信息 → 危险区收尾） */}
			<div className="space-y-4 sm:space-y-6">
				<OrganizationLogoForm />
				<OrganizationCoverImageForm />
				<ChangeOrganizationNameForm />
				<OrganizationCommunityForm />
				<DeleteOrganizationForm />
			</div>
		</div>
	);
}
