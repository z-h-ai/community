"use client";

import { useRouter } from "@/hooks/router";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
} from "@community/ui/ui/form";
import { Switch } from "@community/ui/ui/switch";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import {
	HH_BTN_PRIMARY,
	HH_CARD,
	HH_FIELD_LABEL,
	HH_GROUP_HELP,
	HH_SWITCH,
	HH_TAG_HOT,
	HH_TAG_MUTED,
} from "./huahuo-settings";

const privacySettingsSchema = z.object({
	profilePublic: z.boolean(),
	showEmail: z.boolean(),
	showWechat: z.boolean(),
});

type PrivacySettingsFormData = z.infer<typeof privacySettingsSchema>;

interface PrivacySettingsFormProps {
	user: {
		profilePublic: boolean | null;
		showEmail: boolean | null;
		showWechat: boolean | null;
	};
}

export function PrivacySettingsForm({ user }: PrivacySettingsFormProps) {
	const t = useTranslations();
	const { toast } = useToast();
	const router = useRouter();
	const [isLoading, setIsLoading] = useState(false);

	const form = useForm<PrivacySettingsFormData>({
		resolver: zodResolver(privacySettingsSchema),
		defaultValues: {
			profilePublic: user.profilePublic ?? true,
			showEmail: user.showEmail ?? true,
			showWechat: user.showWechat ?? false,
		},
	});

	const onSubmit = async (data: PrivacySettingsFormData) => {
		setIsLoading(true);
		try {
			const response = await fetch("/api/user/privacy-settings", {
				method: "PATCH",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(data),
			});

			if (!response.ok) {
				throw new Error("Failed to update privacy settings");
			}

			toast({
				title: t("settings.privacy.saveSuccess"),
				description: t("settings.privacy.saveSuccessDescription"),
			});

			// 刷新 RSC：隐私设置存库后页面上的开关/下游展示（如主页公开态）
			// 依赖服务端回读，不刷新则界面停留在旧状态
			router.refresh();
		} catch (error) {
			// D16：花火无红色系，错误回执走 toast 默认胶囊（值表 §11.3）
			toast({
				title: t("settings.privacy.saveError"),
				description: t("settings.privacy.saveErrorDescription"),
			});
		} finally {
			setIsLoading(false);
		}
	};

	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<CardTitle className="text-base leading-[1.4] font-bold text-hh-ink">
					{t("privacySettings.title")}
				</CardTitle>
				<CardDescription className={HH_GROUP_HELP}>
					{t("privacySettings.description")}
				</CardDescription>
			</CardHeader>
			<CardContent>
				<Form {...form}>
					<form
						onSubmit={form.handleSubmit(onSubmit)}
						className="space-y-6"
					>
						<FormField
							control={form.control}
							name="profilePublic"
							render={({ field }) => (
								<FormItem className="flex flex-row items-center justify-between rounded-[14px] border border-hh-line bg-hh-surface p-4">
									<div className="space-y-0.5">
										<FormLabel className={HH_FIELD_LABEL}>
											{t("profile.privacy.publicProfile")}
										</FormLabel>
										<FormDescription
											className={HH_GROUP_HELP}
										>
											{t(
												"profile.privacy.publicProfileDescription",
											)}
										</FormDescription>
									</div>
									<FormControl>
										<Switch
											className={HH_SWITCH}
											checked={field.value}
											onCheckedChange={field.onChange}
										/>
									</FormControl>
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="showEmail"
							render={({ field }) => (
								<FormItem className="flex flex-row items-center justify-between rounded-[14px] border border-hh-line bg-hh-surface p-4">
									<div className="space-y-0.5">
										<FormLabel className={HH_FIELD_LABEL}>
											{t("profile.privacy.showEmail")}
											{/* 值表 §10.5 `.tag.hot`：默认公开 */}
											<span className={HH_TAG_HOT}>
												默认: 公开
											</span>
										</FormLabel>
										<FormDescription
											className={HH_GROUP_HELP}
										>
											{t(
												"profile.privacy.showEmailDescription",
											)}
										</FormDescription>
									</div>
									<FormControl>
										<Switch
											checked={field.value}
											onCheckedChange={field.onChange}
										/>
									</FormControl>
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="showWechat"
							render={({ field }) => (
								<FormItem className="flex flex-row items-center justify-between rounded-[14px] border border-hh-line bg-hh-surface p-4">
									<div className="space-y-0.5">
										<FormLabel className={HH_FIELD_LABEL}>
											{t("profile.privacy.showWechat")}
											{/* 值表 §10.5 `.tag`：默认私密 */}
											<span className={HH_TAG_MUTED}>
												默认: 私密
											</span>
										</FormLabel>
										<FormDescription
											className={HH_GROUP_HELP}
										>
											{t(
												"profile.privacy.showWechatDescription",
											)}
										</FormDescription>
									</div>
									<FormControl>
										<Switch
											checked={field.value}
											onCheckedChange={field.onChange}
										/>
									</FormControl>
								</FormItem>
							)}
						/>

						<div className="border-t border-hh-line pt-4">
							<Button
								type="submit"
								disabled={isLoading}
								className={`${HH_BTN_PRIMARY} w-full`}
							>
								{isLoading
									? t("settings.privacy.saving")
									: t("settings.privacy.save")}
							</Button>
						</div>
					</form>
				</Form>
			</CardContent>
		</Card>
	);
}
