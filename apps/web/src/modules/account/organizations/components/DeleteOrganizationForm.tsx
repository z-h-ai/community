"use client";

import { useRouter } from "@/hooks/router";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_CARD,
	HH_MUTED_TEXT,
	HH_TAG_WARN,
} from "@account/organizations/components/huahuo-org-settings";
import { useActiveOrganization } from "@account/organizations/hooks/use-active-organization";
import { useOrganizationListQuery } from "@account/organizations/lib/api";
import { authClient } from "@community/lib-client/auth/client";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { useConfirmationAlert } from "@shared/components/ConfirmationAlertProvider";
import { AlertTriangleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { toast } from "sonner";

export function DeleteOrganizationForm() {
	const t = useTranslations();
	const router = useRouter();
	const { confirm } = useConfirmationAlert();
	const { refetch: reloadOrganizations } = useOrganizationListQuery();
	const { activeOrganization, setActiveOrganization } =
		useActiveOrganization();

	if (!activeOrganization) {
		return null;
	}

	const handleDelete = async () => {
		confirm({
			title: t("organizations.settings.deleteOrganization.title"),
			message: t(
				"organizations.settings.deleteOrganization.confirmation",
			),
			destructive: true,
			onConfirm: async () => {
				const { data, error } = await authClient.organization.delete({
					organizationId: activeOrganization.id,
				});

				if (error) {
					toast.error(
						t(
							"organizations.settings.notifications.organizationNotDeleted",
						),
					);
					return;
				}

				toast.success(
					t(
						"organizations.settings.notifications.organizationDeleted",
					),
				);
				await setActiveOrganization(null);
				await reloadOrganizations();
				router.replace("/orgs");
			},
		});
	};

	// 值表 §11.4 危险区推导（B12 DeleteAccountForm 同族先例）：单独 .card（24px
	// 圆角/1px line），标题与动作文字 orange-d、警示标签 warn 色对 #FFF4D6/#8A6400，
	// 不引入红色；行为零变化：useConfirmationAlert 独立确认链与
	// authClient.organization.delete 调用原样保留。
	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<div className="flex flex-wrap items-center gap-2">
					<CardTitle className="text-base leading-[1.4] font-bold text-hh-orange-d">
						{t("organizations.settings.deleteOrganization.title")}
					</CardTitle>
					<span className={HH_TAG_WARN}>
						<AlertTriangleIcon className="h-3 w-3" />
						{t("organizations.settings.dangerZone.title")}
					</span>
				</div>
				<CardDescription className={HH_MUTED_TEXT}>
					{t("organizations.settings.deleteOrganization.description")}
				</CardDescription>
			</CardHeader>
			<CardContent className="flex justify-end border-t border-hh-line pt-4">
				<Button
					variant="outline"
					onClick={handleDelete}
					className={`${HH_BTN_GHOST} ${HH_BTN_DANGER_TEXT}`}
				>
					{t("organizations.settings.deleteOrganization.submit")}
				</Button>
			</CardContent>
		</Card>
	);
}
