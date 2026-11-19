import { DeleteOrganizationForm } from "@account/organizations/components/DeleteOrganizationForm";
import { HH_SEC_TITLE } from "@account/organizations/components/huahuo-org-settings";
import { getTranslations } from "next-intl/server";

export async function generateMetadata() {
	const t = await getTranslations();

	return {
		title: t("organizations.settings.dangerZone.title"),
	};
}

export default async function OrganizationSettingsDangerZonePage() {
	const t = await getTranslations();

	// 值表 §11.4 危险区推导：区块标题 .sec-title（20px/800）+ 危险卡独立成卡
	// （DeleteOrganizationForm warn 色对 + orange-d 动作文字，零红）；
	// 删除确认链（useConfirmationAlert destructive）零改动，仅视觉迁移。
	return (
		<div className="space-y-4 sm:space-y-6">
			<div>
				<h2 className={HH_SEC_TITLE}>
					{t("organizations.settings.dangerZone.title")}
				</h2>
			</div>
			<DeleteOrganizationForm />
		</div>
	);
}
