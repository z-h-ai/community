"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import {
	AlertTriangleIcon,
	ArrowLeftIcon,
	Loader2Icon,
	MailboxIcon,
} from "lucide-react";

import { authClient } from "@community/lib-client/auth/client";
import { useAuthErrorMessages } from "@account/auth/hooks/errors-messages";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
	useFormField,
} from "@community/ui/ui/form";
import { useTranslations } from "next-intl";
import Link from "next/link";
import type { ControllerRenderProps } from "react-hook-form";
import { useForm } from "react-hook-form";
import * as z from "zod/v4";
import { cn } from "@community/lib-shared/utils";

const formSchema = z.object({
	email: z.string().email("请输入有效的邮箱地址"),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * 花火表单语言（工单 IMPL-R2-02 · P003）· 视觉真值同 P004：
 * 值表 §10.3 输入/字段/notice、§10.1 主按钮 46px 推导值、§2.2 .h1。
 * 花火无红/绿 token（§1.2）：错误用 --warn-bg/--warn-text、
 * 发送成功用 --orange-soft/--orange-d，不引入红色。
 * 认证边界（ISOLATE）：`requestPasswordReset` 提交与 `getAuthErrorMessage`
 * 分流零改动；邮件服务本环境不可用，提交路径登记「未验」。
 */
const HH_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-[15px] text-hh-ink placeholder:text-hh-muted shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";
const HH_LABEL =
	"text-[13px] font-bold text-hh-ink data-[error=true]:text-hh-orange-d";
const HH_MESSAGE = "text-[13px] text-hh-orange-d";
const HH_NOTICE_ERROR =
	"flex items-start gap-2 rounded-[14px] bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text";
const HH_NOTICE_OK =
	"flex items-start gap-2 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] leading-[1.6] text-hh-orange-d";
const HH_SUBMIT =
	"h-[46px] w-full rounded-full bg-none bg-hh-orange text-sm font-semibold text-hh-white shadow-hh-primary transition-[box-shadow,transform,opacity] duration-200 ease-hh hover:bg-hh-orange hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";

/**
 * FIX-R2-03（QA-04 缺陷 D1）· aria-invalid 直落 <input> 本体。
 * Radix Slot 只把 FormControl 的 id / aria-describedby / aria-invalid
 * 合并到直接 DOM 子元素；本页邮箱图标定位包了 div.relative，aria-invalid
 * 落在包装层上，共享 Input 的 aria-invalid:* 变体永不激活（失焦后边/底色
 * 回退 line/hh-bg）。与 P008 ResetPasswordField 同构：用共享 form.tsx
 * 导出的 useFormField 重建同一套接线，把 id、aria-describedby、
 * aria-invalid 直写进 <Input>；视觉值仍取 HH_INPUT 的橙系错误态
 * （边 --orange #D97757、底 --orange-soft #FBEFE9），正常态零改动、
 * 不引入红色。
 */
function EmailFieldControl({
	field,
	placeholder,
}: {
	field: ControllerRenderProps<FormValues, "email">;
	placeholder: string;
}) {
	const { error, formItemId, formDescriptionId, formMessageId } =
		useFormField();

	return (
		<div className="relative">
			<MailboxIcon className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-hh-muted" />
			<Input
				id={formItemId}
				className={cn(HH_INPUT, "pl-10")}
				placeholder={placeholder}
				autoComplete="email"
				{...field}
				aria-describedby={
					!error
						? formDescriptionId
						: `${formDescriptionId} ${formMessageId}`
				}
				aria-invalid={!!error}
			/>
		</div>
	);
}

export function ForgotPasswordForm() {
	const t = useTranslations();
	const { getAuthErrorMessage } = useAuthErrorMessages();

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: "",
		},
	});

	const onSubmit = form.handleSubmit(async ({ email }) => {
		try {
			const redirectTo = new URL(
				"/auth/reset-password",
				window.location.origin,
			).toString();

			const { error } = await authClient.requestPasswordReset({
				email,
				redirectTo,
			});

			if (error) {
				throw error;
			}
		} catch (e) {
			form.setError("root", {
				message: getAuthErrorMessage(
					e && typeof e === "object" && "code" in e
						? (e.code as string)
						: undefined,
				),
			});
		}
	});

	return (
		<>
			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.forgotPassword.title")}
			</h1>
			<p className="mt-1.5 mb-6 text-sm text-hh-muted">
				{t("auth.forgotPassword.message")}{" "}
			</p>

			{form.formState.isSubmitSuccessful ? (
				<div className={HH_NOTICE_OK}>
					<MailboxIcon className="mt-0.5 size-4 shrink-0" />
					<div>
						<div className="font-semibold">
							{t("auth.forgotPassword.hints.linkSent.title")}
						</div>
						<p className="mt-1 opacity-80">
							{t("auth.forgotPassword.hints.linkSent.message")}
						</p>
					</div>
				</div>
			) : (
				<Form {...form}>
					<form
						className="flex flex-col items-stretch gap-[18px]"
						onSubmit={onSubmit}
					>
						{form.formState.errors.root && (
							<div className={HH_NOTICE_ERROR} role="alert">
								<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
								<div className="font-medium">
									{form.formState.errors.root.message}
								</div>
							</div>
						)}

						<FormField
							control={form.control}
							name="email"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_LABEL}>
										{t("auth.forgotPassword.email")}
									</FormLabel>
									<FormControl>
										<EmailFieldControl
											field={field}
											placeholder={t(
												"auth.login.emailInputPlaceholder",
											)}
										/>
									</FormControl>
									<FormMessage className={HH_MESSAGE} />
								</FormItem>
							)}
						/>

						<Button
							className={HH_SUBMIT}
							type="submit"
							disabled={form.formState.isSubmitting}
						>
							{form.formState.isSubmitting && (
								<Loader2Icon className="size-4 animate-spin" />
							)}
							{t("auth.forgotPassword.submit")}
						</Button>
					</form>
				</Form>
			)}

			<div className="mt-6 text-center">
				<Link
					href="/auth/login"
					className="inline-flex items-center gap-1.5 text-[13px] text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
				>
					<ArrowLeftIcon className="size-4" />
					{t("auth.forgotPassword.backToSignin")}
				</Link>
			</div>
		</>
	);
}
