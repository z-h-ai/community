"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_FIELD_ERROR,
	HH_H3,
	HH_INPUT,
} from "@/modules/account/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import {
	Github,
	Globe,
	MessageCircle,
	PencilIcon,
	Twitter,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { Control } from "react-hook-form";

/** 值表 §2.1 `.meta dt`（12px muted 小标）+ --en 数字/拉丁（font-brand） */
const HH_META_LABEL =
	"font-brand text-[11px] uppercase tracking-wide text-hh-muted";

interface SocialAccountsSectionProps {
	control: Control<any>;
	onSave?: () => Promise<boolean>;
	isLoading?: boolean;
}

export function SocialAccountsSection({
	control,
	onSave,
	isLoading,
}: SocialAccountsSectionProps) {
	const t = useTranslations();
	const [isEditing, setIsEditing] = useState(false);

	const handleSave = async () => {
		if (onSave) {
			const success = await onSave();
			if (success) {
				setIsEditing(false);
			}
		}
	};

	const handleCancel = () => {
		setIsEditing(false);
	};

	return (
		<Card className={cn(HH_CARD, "gap-4")}>
			<CardHeader className="border-b border-hh-line pb-3">
				<div className="flex items-center justify-between">
					<div>
						<CardTitle className={HH_H3}>
							{t("profile.tabs.socialAccounts")}
						</CardTitle>
						<CardDescription className="mt-1 text-sm leading-[1.6] text-hh-muted">
							{t("profile.socialAccounts.description")}
						</CardDescription>
					</div>
					{!isEditing && (
						<Button
							variant="outline"
							size="sm"
							onClick={() => setIsEditing(true)}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<PencilIcon className="mr-1 h-3 w-3" />
							编辑
						</Button>
					)}
				</div>
			</CardHeader>
			<CardContent className="space-y-4 pt-4">
				{!isEditing ? (
					// 查看模式
					<div className="space-y-4">
						<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
							<FormField
								control={control}
								name="githubUrl"
								render={({ field }) => {
									const extractedValue = field.value
										? field.value.includes("github.com")
											? field.value.replace(
													/https?:\/\/(www\.)?github\.com\//,
													"",
												)
											: field.value
										: "";
									return (
										<div className="flex items-start gap-3 rounded-[14px] border border-hh-line bg-hh-fill p-3">
											<Github className="mt-0.5 h-4 w-4 shrink-0 text-hh-muted" />
											<div>
												<div className={HH_META_LABEL}>
													{t(
														"profile.social.githubUsername",
													)}
												</div>
												<div className="font-brand text-sm font-semibold text-hh-ink">
													{extractedValue ? (
														<span className="text-hh-ink">
															github.com/
															{extractedValue}
														</span>
													) : (
														"未填写"
													)}
												</div>
											</div>
										</div>
									);
								}}
							/>

							<FormField
								control={control}
								name="twitterUrl"
								render={({ field }) => {
									const extractedValue = field.value
										? field.value.includes("twitter.com") ||
											field.value.includes("x.com")
											? field.value.replace(
													/https?:\/\/(www\.)?(twitter\.com|x\.com)\//,
													"",
												)
											: field.value
										: "";
									return (
										<div className="flex items-start gap-3 rounded-[14px] border border-hh-line bg-hh-fill p-3">
											<Twitter className="mt-0.5 h-4 w-4 shrink-0 text-hh-muted" />
											<div>
												<div className={HH_META_LABEL}>
													{t(
														"profile.social.twitterUsername",
													)}
												</div>
												<div className="font-brand text-sm font-semibold text-hh-ink">
													{extractedValue ? (
														<span className="text-hh-ink">
															x.com/
															{extractedValue}
														</span>
													) : (
														"未填写"
													)}
												</div>
											</div>
										</div>
									);
								}}
							/>
						</div>

						<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
							<FormField
								control={control}
								name="websiteUrl"
								render={({ field }) => (
									<div className="flex items-start gap-3 rounded-[14px] border border-hh-line bg-hh-fill p-3">
										<Globe className="mt-0.5 h-4 w-4 shrink-0 text-hh-muted" />
										<div>
											<div className={HH_META_LABEL}>
												{t("profile.social.website")}
											</div>
											<div className="font-brand text-sm font-semibold text-hh-ink">
												{field.value ? (
													<span className="text-hh-ink">
														{field.value}
													</span>
												) : (
													"未填写"
												)}
											</div>
										</div>
									</div>
								)}
							/>

							<FormField
								control={control}
								name="wechatId"
								render={({ field }) => (
									<div className="flex items-start gap-3 rounded-[14px] border border-hh-line bg-hh-fill p-3">
										<MessageCircle className="mt-0.5 h-4 w-4 shrink-0 text-hh-muted" />
										<div>
											<div className={HH_META_LABEL}>
												{t("profile.social.wechat")}
											</div>
											<div className="font-brand text-sm font-semibold text-hh-ink">
												{field.value || "未填写"}
											</div>
										</div>
									</div>
								)}
							/>
						</div>
					</div>
				) : (
					// 编辑模式
					<div className="space-y-4">
						{/* FORM-SOLO-R1 B1：编辑态输入字段栅格纯单列 */}
						<div className="grid grid-cols-1 gap-4">
							<FormField
								control={control}
								name="githubUrl"
								render={({ field }) => {
									// Extract username from URL or use as-is if it's already a username
									const extractedValue = field.value
										? field.value.includes("github.com")
											? field.value.replace(
													/https?:\/\/(www\.)?github\.com\//,
													"",
												)
											: field.value
										: "";

									return (
										<FormItem>
											<FormLabel
												className={HH_META_LABEL}
											>
												{t(
													"profile.social.githubUsername",
												)}
											</FormLabel>
											<FormControl>
												<div className="relative">
													<span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-brand text-sm text-hh-muted">
														github.com/
													</span>
													<Input
														value={extractedValue}
														onChange={(e) => {
															const username =
																e.target.value;
															// Store as full URL
															field.onChange(
																username
																	? `https://github.com/${username}`
																	: "",
															);
														}}
														placeholder="username"
														className={cn(
															HH_INPUT,
															"pl-24",
														)}
													/>
												</div>
											</FormControl>
											<FormMessage
												className={HH_FIELD_ERROR}
											/>
										</FormItem>
									);
								}}
							/>

							<FormField
								control={control}
								name="twitterUrl"
								render={({ field }) => {
									// Extract username from URL or use as-is if it's already a username
									const extractedValue = field.value
										? field.value.includes("twitter.com") ||
											field.value.includes("x.com")
											? field.value.replace(
													/https?:\/\/(www\.)?(twitter\.com|x\.com)\//,
													"",
												)
											: field.value
										: "";

									return (
										<FormItem>
											<FormLabel
												className={HH_META_LABEL}
											>
												{t(
													"profile.social.twitterUsername",
												)}
											</FormLabel>
											<FormControl>
												<div className="relative">
													<span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-brand text-sm text-hh-muted">
														x.com/
													</span>
													<Input
														value={extractedValue}
														onChange={(e) => {
															const username =
																e.target.value;
															// Store as full URL
															field.onChange(
																username
																	? `https://x.com/${username}`
																	: "",
															);
														}}
														placeholder="username"
														className={cn(
															HH_INPUT,
															"pl-16",
														)}
													/>
												</div>
											</FormControl>
											<FormMessage
												className={HH_FIELD_ERROR}
											/>
										</FormItem>
									);
								}}
							/>
						</div>

						<FormField
							control={control}
							name="websiteUrl"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_META_LABEL}>
										{t("profile.social.website")}
									</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder="https://yourwebsite.com"
											className={HH_INPUT}
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						<FormField
							control={control}
							name="wechatId"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_META_LABEL}>
										{t("profile.social.wechat")}
									</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder={t(
												"profile.social.wechatPlaceholder",
											)}
											className={HH_INPUT}
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						{/* 操作按钮 */}
						<div className="flex justify-end gap-3 border-t border-hh-line pt-4">
							<Button
								type="button"
								variant="outline"
								onClick={handleCancel}
								disabled={isLoading}
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							>
								取消
							</Button>
							<Button
								type="button"
								onClick={handleSave}
								disabled={isLoading}
								className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
							>
								{isLoading
									? t("profile.social.saving")
									: t("profile.social.saveSocialAccounts")}
							</Button>
						</div>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
