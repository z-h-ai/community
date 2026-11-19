import { ChangeEmailForm } from "@account/settings/components/ChangeEmailForm";
import { UserLanguageForm } from "@account/settings/components/UserLanguageForm";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
} from "@account/settings/components/huahuo-settings";
import { config } from "@community/config";
import { Button } from "@community/ui/ui/button";
import { getSession } from "@shared/auth/lib/server";
import { SettingsItem } from "@shared/components/SettingsItem";
import { SettingsList } from "@shared/components/SettingsList";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";

export async function generateMetadata() {
	const t = await getTranslations();

	return {
		title: t("settings.account.title"),
	};
}

export default async function AccountSettingsPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	const t = await getTranslations();

	return (
		<SettingsList>
			{/* Profile Settings Redirect Notice */}
			<SettingsItem
				title={t("settings.profileSettings.title", {
					default: "Profile Settings",
				})}
				description={t("settings.profileSettings.description", {
					default:
						"Manage your profile information, role, and collaboration preferences",
				})}
			>
				<Button
					asChild
					variant="outline"
					className={[HH_BTN_GHOST, HH_BTN_SM].join(" ")}
				>
					<Link href="/me/edit">
						{t("settings.profileSettings.goToProfile", {
							default: "Go to Profile Settings",
						})}
					</Link>
				</Button>
			</SettingsItem>

			{config.i18n.enabled && <UserLanguageForm />}
			<ChangeEmailForm />
		</SettingsList>
	);
}
