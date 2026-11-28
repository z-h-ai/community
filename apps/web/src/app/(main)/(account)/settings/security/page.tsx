import { getEnabledOAuthProviders } from "@account/auth/constants/oauth-providers";
import { ActiveSessionsBlock } from "@account/settings/components/ActiveSessionsBlock";
import { ChangePasswordForm } from "@account/settings/components/ChangePassword";
import { ConnectedAccountsBlock } from "@account/settings/components/ConnectedAccountsBlock";
import { EventsTokenBlock } from "@account/settings/components/EventsTokenBlock";
import { PasskeysBlock } from "@account/settings/components/PasskeysBlock";
import { PhoneNumberBindingBlock } from "@account/settings/components/PhoneNumberBindingBlock";
import { SetPasswordForm } from "@account/settings/components/SetPassword";
import { TwoFactorBlock } from "@account/settings/components/TwoFactorBlock";
import { config } from "@community/config";
import { getServerQueryClient } from "@community/lib-server/server";
import { userAccountQueryKey, userPasskeyQueryKey } from "@shared/auth/lib/api";
import {
	getSession,
	getUserAccounts,
	getUserPasskeys,
} from "@shared/auth/lib/server";
import { SettingsList } from "@shared/components/SettingsList";
import { getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";

export async function generateMetadata() {
	const t = await getTranslations();

	return {
		title: t("settings.account.security.title"),
	};
}

export default async function AccountSettingsPage() {
	const session = await getSession();

	if (!session) {
		return redirect("/auth/login");
	}

	const userAccounts = await getUserAccounts();

	// better-auth listUserAccounts 返回字段是 providerId（无 provider），
	// 按 .provider 判定恒 undefined → 已设密码用户被误判「未设置」
	const userHasPassword = userAccounts?.some(
		(account: { providerId?: string }) =>
			account.providerId === "credential",
	);

	const queryClient = getServerQueryClient();

	await queryClient.prefetchQuery({
		queryKey: userAccountQueryKey,
		queryFn: () => getUserAccounts(),
	});

	if (config.auth.enablePasskeys) {
		await queryClient.prefetchQuery({
			queryKey: userPasskeyQueryKey,
			queryFn: () => getUserPasskeys(),
		});
	}

	return (
		<SettingsList>
			{config.auth.enablePasswordLogin &&
				(userHasPassword ? (
					<ChangePasswordForm />
				) : (
					<SetPasswordForm />
				))}
			<PhoneNumberBindingBlock />
			{/* WX-AUTH-01：至少有一个启用的 OAuth provider 才渲染。此前只判
			    enableSocialLogin（恒 true），微信登录关闭时仍露出「连接微信」 */}
			{config.auth.enableSocialLogin &&
				getEnabledOAuthProviders().length > 0 && (
					<ConnectedAccountsBlock />
				)}
			{config.auth.enablePasskeys && <PasskeysBlock />}
			{config.auth.enableTwoFactor && <TwoFactorBlock />}
			<EventsTokenBlock />
			<ActiveSessionsBlock />
		</SettingsList>
	);
}
