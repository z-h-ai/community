"use client";

import {
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_GROUP_HELP,
	HH_GROUP_TITLE,
	HH_PANEL,
	HH_SWITCH,
} from "@account/settings/components/huahuo-settings";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Label } from "@community/ui/ui/label";
import { Switch } from "@community/ui/ui/switch";
import { BellIcon, MailIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";

interface NotificationPreference {
	id: string;
	userId: string;
	projectCommentEmail: boolean;
	projectCommentPush: boolean;
	projectLikeEmail: boolean;
	projectLikePush: boolean;
	organizationEmail: boolean;
	organizationPush: boolean;
	eventEmail: boolean;
	eventPush: boolean;
	eventReminderEmail: boolean;
	systemEmail: boolean;
	systemPush: boolean;
	socialEmail: boolean;
	socialPush: boolean;
}

interface NotificationPreferencesFormProps {
	preferences: NotificationPreference;
	category: "project" | "organization" | "event" | "system" | "social";
}

// 每个分组只负责自己的字段：保存时仅序列化本组字段（端点 schema 全
// optional、update 只写提供的字段），否则各分组持有的整份快照会把其他
// 分组已保存的偏好用旧值静默覆盖（PV-ACCOUNT-1）
const CATEGORY_FIELDS: Record<
	NotificationPreferencesFormProps["category"],
	Array<keyof NotificationPreference>
> = {
	project: [
		"projectCommentEmail",
		"projectCommentPush",
		"projectLikeEmail",
		"projectLikePush",
	],
	organization: ["organizationEmail", "organizationPush"],
	event: ["eventEmail", "eventPush", "eventReminderEmail"],
	system: ["systemEmail", "systemPush"],
	social: ["socialEmail", "socialPush"],
};

export function NotificationPreferencesForm({
	preferences,
	category,
}: NotificationPreferencesFormProps) {
	const t = useTranslations("app.notifications.settings.form");
	const [localPreferences, setLocalPreferences] = useState(preferences);
	const [isSaving, setIsSaving] = useState(false);

	const updatePreference = (
		field: keyof NotificationPreference,
		value: boolean,
	) => {
		setLocalPreferences((prev) => ({
			...prev,
			[field]: value,
		}));
	};

	const savePreferences = async () => {
		setIsSaving(true);

		try {
			// 只上送本分组字段，避免其他分组的旧快照覆盖其已保存值
			const payload = Object.fromEntries(
				CATEGORY_FIELDS[category].map((field) => [
					field,
					localPreferences[field],
				]),
			);
			const response = await fetch("/api/notifications/preferences", {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(payload),
			});

			if (response.ok) {
				toast.success(t("saved"));
			} else {
				throw new Error("保存失败");
			}
		} catch (error) {
			console.error("Error saving preferences:", error);
			toast.error(t("saveFailed"));
		} finally {
			setIsSaving(false);
		}
	};

	const renderPreferenceGroup = (
		title: string,
		description: string,
		pushField: keyof NotificationPreference,
		emailField?: keyof NotificationPreference,
	) => (
		<div className={HH_PANEL}>
			<div>
				<h4 className={cn("mb-0.5", HH_GROUP_TITLE)}>{title}</h4>
				<p className={HH_GROUP_HELP}>{description}</p>
			</div>

			<div className="space-y-3">
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-2">
						<BellIcon className="h-4 w-4 text-hh-muted" />
						<Label className="text-[13px] font-semibold text-hh-ink">
							{t("inAppNotifications")}
						</Label>
					</div>
					<Switch
						className={HH_SWITCH}
						checked={localPreferences[pushField] as boolean}
						onCheckedChange={(checked) =>
							updatePreference(pushField, checked)
						}
					/>
				</div>

				{emailField && (
					<div className="flex items-center justify-between">
						<div className="flex items-center gap-2">
							<MailIcon className="h-4 w-4 text-hh-muted" />
							<Label className="text-sm">
								{t("emailNotifications")}
							</Label>
						</div>
						<Switch
							checked={localPreferences[emailField] as boolean}
							onCheckedChange={(checked) =>
								updatePreference(emailField, checked)
							}
						/>
					</div>
				)}
			</div>
		</div>
	);

	let content: JSX.Element | null;

	switch (category) {
		case "project":
			content = (
				<div className="space-y-4">
					{renderPreferenceGroup(
						t("items.projectComment.title"),
						t("items.projectComment.description"),
						"projectCommentPush",
						"projectCommentEmail",
					)}
					{renderPreferenceGroup(
						t("items.projectLike.title"),
						t("items.projectLike.description"),
						"projectLikePush",
						"projectLikeEmail",
					)}
				</div>
			);
			break;

		case "organization":
			content = (
				<div className="space-y-4">
					{renderPreferenceGroup(
						t("items.organizationActivity.title"),
						t("items.organizationActivity.description"),
						"organizationPush",
						"organizationEmail",
					)}
				</div>
			);
			break;

		case "event":
			content = (
				<div className="space-y-4">
					{renderPreferenceGroup(
						t("items.eventNotification.title"),
						t("items.eventNotification.description"),
						"eventPush",
						"eventEmail",
					)}
					<div className={HH_PANEL}>
						<div>
							<h4 className={cn("mb-0.5", HH_GROUP_TITLE)}>
								{t("items.eventReminder.title")}
							</h4>
							<p className={HH_GROUP_HELP}>
								{t("items.eventReminder.description")}
							</p>
						</div>

						<div className="space-y-3">
							<div className="flex items-center justify-between">
								<div className="flex items-center gap-2">
									<MailIcon className="h-4 w-4 text-hh-muted" />
									<Label className="text-sm">
										{t("emailNotifications")}
									</Label>
								</div>
								<Switch
									className={HH_SWITCH}
									checked={
										localPreferences.eventReminderEmail
									}
									onCheckedChange={(checked) =>
										updatePreference(
											"eventReminderEmail",
											checked,
										)
									}
								/>
							</div>
						</div>
					</div>
				</div>
			);
			break;

		case "system":
			content = (
				<div className="space-y-4">
					{renderPreferenceGroup(
						t("items.systemNotification.title"),
						t("items.systemNotification.description"),
						"systemPush",
						"systemEmail",
					)}
				</div>
			);
			break;

		case "social":
			content = (
				<div className="space-y-4">
					{renderPreferenceGroup(
						t("items.socialInteraction.title"),
						t("items.socialInteraction.description"),
						"socialPush",
						"socialEmail",
					)}
				</div>
			);
			break;

		default:
			content = null;
	}

	return (
		<div className="space-y-4">
			{content}

			<div className="border-t border-hh-line pt-4">
				<Button
					onClick={savePreferences}
					disabled={isSaving}
					className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
				>
					{isSaving ? t("saving") : t("saveSettings")}
				</Button>
			</div>
		</div>
	);
}
