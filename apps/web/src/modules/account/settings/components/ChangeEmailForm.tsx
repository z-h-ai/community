"use client";

import { useSession } from "@account/auth/hooks/use-session";
import { authClient } from "@community/lib-client/auth/client";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { SettingsItem } from "@shared/components/SettingsItem";
import { useTranslations } from "next-intl";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";
import { HH_BTN_PRIMARY, HH_BTN_SM, HH_INPUT } from "./huahuo-settings";

const formSchema = z.object({
	email: z.string().trim().email(),
});

type FormSchema = z.infer<typeof formSchema>;

export function ChangeEmailForm() {
	const { user, reloadSession } = useSession();
	const t = useTranslations();

	const form = useForm<FormSchema>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: user?.email ?? "",
		},
	});

	const onSubmit = form.handleSubmit(async ({ email }) => {
		const { error } = await authClient.changeEmail({
			newEmail: email,
		});

		if (error) {
			// 根据具体错误类型显示不同的提示信息
			if (
				error.message?.includes("Email already exists") ||
				error.status === 400
			) {
				toast.error(
					t(
						"settings.account.changeEmail.notifications.emailAlreadyExists",
						{
							email,
						},
					),
				);
			} else if (
				error.message?.includes("Invalid email") ||
				error.status === 422
			) {
				toast.error(
					t(
						"settings.account.changeEmail.notifications.invalidEmail",
					),
				);
			} else {
				toast.error(
					t("settings.account.changeEmail.notifications.error"),
				);
			}
			return;
		}

		toast.success(
			t("settings.account.changeEmail.notifications.success", {
				email,
			}),
		);

		reloadSession();
	});

	return (
		<SettingsItem
			title={t("settings.account.changeEmail.title")}
			description={t("settings.account.changeEmail.description")}
		>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					onSubmit();
				}}
			>
				{/* 值表 §10.3 `.input`：44px/圆角 14/1px line/focus 橙环；错误橙随 aria-invalid */}
				<Input
					type="email"
					className={HH_INPUT}
					{...form.register("email")}
				/>

				<div className="mt-4 flex justify-end">
					<Button
						type="submit"
						className={`${HH_BTN_PRIMARY} ${HH_BTN_SM}`}
						disabled={
							form.formState.isSubmitting ||
							!(
								form.formState.isValid &&
								form.formState.dirtyFields.email
							)
						}
					>
						{t("settings.save")}
					</Button>
				</div>
			</form>
		</SettingsItem>
	);
}
