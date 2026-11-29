"use client";
import { clearCache } from "@/actions/clear-cache";
import { useRouter } from "@/hooks/router";
import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";
import { useSession } from "@account/auth/hooks/use-session";
import { UserRoleInput } from "@account/profile/components/UserRoleInput";
import { UserAvatarUpload } from "@account/settings/components/UserAvatarUpload";
import { authClient } from "@community/lib-client/auth/client";
import { cn } from "@community/lib-shared/utils";
import { PROFILE_LIMITS } from "@community/lib-shared/utils/profile-limits";
import { Button } from "@community/ui/ui/button";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { Textarea } from "@community/ui/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";

const formSchema = z.object({
	username: z
		.string()
		.min(2, "用户名至少需要2个字符")
		.max(20, "用户名不能超过20个字符")
		.regex(
			/^[a-zA-Z0-9][a-zA-Z0-9_]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/,
			"用户名只能包含字母、数字和下划线，且不能以下划线开头或结尾",
		)
		.optional(),
	userRoleString: z
		.string()
		.min(1, "请选择或输入您的主要角色")
		.max(PROFILE_LIMITS.userRoleStringMax, "个人角色不能超过7个字"),
	bio: z.string().max(200, "个人简介不能超过200字").optional(),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * 花火表单语言（工单 IMPL-R2-04 · P048）· 视觉真值同 P004/P008：
 * docs/design-system/rules/huahuo-derived-v1.md（值表）。
 * - 输入（§10.3 .input）：44px/圆角 14/1px line/底 --bg；focus 橙边 +
 *   环 rgba(217,119,87,.15)；错误态 aria-invalid 橙边 #D97757 +
 *   orange-soft #FBEFE9 底、文案 --orange-d，零红色。
 * - 多行文本（§10.3 .textarea）：高 96px、padding 12px 14px、
 *   resize:vertical（覆盖共享 Textarea 的 field-sizing-content）。
 * - 字段 label 13px/700；说明 12px --muted；保存失败 `.notice`
 *   （orange-soft/orange-d，值表 §11.3 整页错误口径）。
 * - 主操作（§10.1 + §11.3 推导）46px 宽 100% orange 胶囊；跳过为
 *   次操作 `.btn-ghost .btn-sm`（32px ghost 胶囊）。
 * 认证边界（ISOLATE）：`authClient.updateUser`、onboardingComplete
 * 置位、clearCache、跳过与重定向逻辑零改动；本文件只动视觉类名。
 * 卡壳消费 AuthWrapper（其花火化由 IMPL-S-04 并行持有，本页禁改）。
 */
const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-[15px] text-hh-ink placeholder:text-hh-muted shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";
const HH_TEXTAREA =
	"min-h-24 resize-y rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-3 text-[15px] leading-[1.6] text-hh-ink placeholder:text-hh-muted shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";
const HH_LABEL =
	"text-[13px] font-bold text-hh-ink data-[error=true]:text-hh-orange-d";
const HH_MESSAGE = "text-[13px] text-hh-orange-d";
const HH_HELP = "mt-1.5 text-xs leading-[1.6] text-hh-muted";
const HH_NOTICE_ERROR =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";
const HH_SUBMIT =
	"h-[46px] w-full rounded-full bg-none bg-hh-orange text-sm font-semibold text-hh-white shadow-hh-primary transition-[box-shadow,transform,opacity] duration-200 ease-hh hover:bg-hh-orange hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:shadow-[var(--hh-focus-ring)]";
const HH_GHOST_SM =
	"inline-flex h-8 items-center justify-center gap-1 rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-muted shadow-hh transition-[box-shadow,transform,color] duration-200 ease-hh outline-none hover:text-hh-ink hover:shadow-hh-lg active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";

export function OnboardingForm() {
	const t = useTranslations();
	const router = useRouter();
	const { user } = useSession();

	// TEAM-QR-01 安全跟进：回跳目标走统一读取口（站内白名单）；缺失或不合法 → "/"
	const redirectTo = useSafeRedirectTarget({ fallback: "/" });

	// 检测是否为微信登录用户
	const isWechatUser = useMemo(() => {
		return user?.wechatId || user?.wechatOpenId || user?.wechatUnionId;
	}, [user]);

	// 检测是否有头像（社交登录通常已有头像）
	const hasAvatar = useMemo(() => {
		return user?.image && user.image !== "";
	}, [user]);

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			username: user?.username ?? "",
			userRoleString: user?.userRoleString ?? "",
			bio: user?.bio ?? "",
		},
	});

	useEffect(() => {
		if (user) {
			form.setValue("username", user.username ?? "");
			form.setValue("userRoleString", user.userRoleString ?? "");
			form.setValue("bio", user.bio ?? "");
		}
	}, [user, form]);

	const onSubmit: SubmitHandler<FormValues> = async ({
		username,
		userRoleString,
		bio,
	}) => {
		form.clearErrors("root");

		try {
			const updateData: Record<string, any> = {
				userRoleString,
				bio: bio || null,
				onboardingComplete: true,
			};

			// 只有非微信用户或没有用户名的用户才更新用户名
			if (!isWechatUser && username) {
				updateData.username = username;
			}

			await authClient.updateUser(updateData as any);

			await clearCache();
			router.replace(redirectTo);
		} catch (e) {
			form.setError("root", {
				type: "server",
				message: "保存失败，请重试",
			});
		}
	};

	return (
		<div className="mx-auto max-w-2xl">
			<div className="mb-8 text-center">
				<h1 className="font-brand mb-2 text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
					欢迎来到智回！
				</h1>
				<p className="text-sm text-hh-muted">
					欢迎 {user?.name}！完善您的个人资料，让社区成员更好地了解您
				</p>
			</div>

			<Form {...form}>
				<form
					className="flex flex-col items-stretch gap-[18px]"
					onSubmit={form.handleSubmit(onSubmit)}
				>
					{/* 用户名字段 - 仅对非微信用户显示 */}
					{!isWechatUser && (
						<FormField
							control={form.control}
							name="username"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_LABEL}>
										用户名（可选）
									</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder="设置一个简短的用户名，如：zhang_san"
											className={HH_INPUT}
											autoComplete="username"
										/>
									</FormControl>
									<FormDescription className={HH_HELP}>
										用户名将作为您的个人页面链接，如：/u/your_username。如果不设置，将使用默认的用户ID
									</FormDescription>
									<FormMessage className={HH_MESSAGE} />
								</FormItem>
							)}
						/>
					)}

					{/* 头像字段 - 仅对没有头像的用户显示 */}
					{!hasAvatar && (
						<FormItem className="gap-2">
							<FormLabel className={HH_LABEL}>
								头像（可选）
							</FormLabel>
							<FormDescription className={cn(HH_HELP, "mb-2")}>
								设置一个头像可以让其他成员更容易记住您
							</FormDescription>
							<FormControl>
								<div className="flex justify-center">
									<UserAvatarUpload
										onSuccess={() => {
											return;
										}}
										onError={(message) => {
											toast.error(
												message ??
													"头像上传失败，请重试",
											);
										}}
									/>
								</div>
							</FormControl>
						</FormItem>
					)}

					{/* 个人角色 - 必填 */}
					<UserRoleInput
						control={form.control}
						name="userRoleString"
						required
					/>

					{/* 个人简介 */}
					<FormField
						control={form.control}
						name="bio"
						render={({ field }) => (
							<FormItem className="gap-2">
								<FormLabel className={HH_LABEL}>
									个人简介（可选）
								</FormLabel>
								<FormControl>
									<Textarea
										{...field}
										placeholder="简单介绍一下您自己、您的经验或当前在做的事情..."
										rows={4}
										maxLength={200}
										className={HH_TEXTAREA}
									/>
								</FormControl>
								<FormDescription className={HH_HELP}>
									让社区成员了解您的背景和兴趣
								</FormDescription>
								<FormMessage className={HH_MESSAGE} />
							</FormItem>
						)}
					/>

					{/* 表单错误信息 */}
					{form.formState.errors.root && (
						<div className={HH_NOTICE_ERROR} role="alert">
							<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
							<div className="font-medium">
								{form.formState.errors.root.message}
							</div>
						</div>
					)}

					{/* 提交按钮 */}
					<Button
						type="submit"
						disabled={form.formState.isSubmitting}
						className={HH_SUBMIT}
					>
						{form.formState.isSubmitting && (
							<Loader2Icon className="size-4 animate-spin" />
						)}
						{form.formState.isSubmitting ? "保存中..." : "完成设置"}
					</Button>

					{/* 跳过选项 */}
					<div className="text-center">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={async () => {
								try {
									await authClient.updateUser({
										onboardingComplete: true,
									} as any);
									await clearCache();
									router.replace(redirectTo);
								} catch {
									// 静默处理错误，用户可以重试
								}
							}}
							className={HH_GHOST_SM}
						>
							暂时跳过，稍后设置
						</Button>
					</div>
				</form>
			</Form>
		</div>
	);
}
