"use client";

import { useSession } from "@account/auth/hooks/use-session";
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
import { useMutation } from "@tanstack/react-query";
import { AlertTriangleIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
	HH_BTN_DANGER_TEXT,
	HH_BTN_GHOST,
	HH_CARD,
	HH_GROUP_HELP,
	HH_TAG_WARN,
} from "./huahuo-settings";

export function DeleteAccountForm() {
	const t = useTranslations();
	const { reloadSession } = useSession();
	const { confirm } = useConfirmationAlert();
	const router = useRouter();

	const deleteUserMutation = useMutation({
		mutationFn: async () => {
			const { error } = await authClient.deleteUser({});

			if (error) {
				throw error;
			}
		},
		onSuccess: async () => {
			toast.success(
				t("settings.account.deleteAccount.notifications.success"),
			);
			// 使用 Better Auth 的 signOut 方法确保完全登出
			await authClient.signOut();
			router.push("/auth/login");
		},
		onError: () => {
			toast.error(
				t("settings.account.deleteAccount.notifications.error"),
			);
		},
	});

	const confirmDelete = () => {
		confirm({
			title: t("settings.account.deleteAccount.title"),
			message: t("settings.account.deleteAccount.confirmation"),
			onConfirm: async () => {
				await deleteUserMutation.mutateAsync();
			},
		});
	};

	// 值表 §11.4 危险区推导：单独 .card（24px 圆角/1px line），警示语义走
	// 花火橙系（标题/动作文字 orange-d + .tag.warn 状态标签），不引入红色；
	// 行为零变化：确认弹窗与删除调用原样保留。
	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<div className="flex flex-wrap items-center gap-2">
					<CardTitle className="text-base leading-[1.4] font-bold text-hh-orange-d">
						{t("settings.account.deleteAccount.title")}
					</CardTitle>
					<span className={HH_TAG_WARN}>
						<AlertTriangleIcon className="h-3 w-3" />
						{t("settings.dangerZone.title")}
					</span>
				</div>
				<CardDescription className={HH_GROUP_HELP}>
					{t("settings.account.deleteAccount.description")}
				</CardDescription>
			</CardHeader>
			<CardContent className="flex justify-end border-t border-hh-line pt-4">
				<Button
					variant="outline"
					onClick={() => confirmDelete()}
					className={`${HH_BTN_GHOST} ${HH_BTN_DANGER_TEXT}`}
				>
					{t("settings.account.deleteAccount.submit")}
				</Button>
			</CardContent>
		</Card>
	);
}
