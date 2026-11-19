"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import {
	AlertTriangleIcon,
	ArrowLeftIcon,
	EyeIcon,
	EyeOffIcon,
	Loader2Icon,
	ShieldCheckIcon,
} from "lucide-react";

import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { useAuthErrorMessages } from "@account/auth/hooks/errors-messages";
import { useSession } from "@account/auth/hooks/use-session";
import { useRouter } from "@/hooks/router";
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
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { useState } from "react";
import * as z from "zod/v4";
import { cn } from "@community/lib-shared/utils";

const formSchema = z.object({
	password: z.string().min(8, "密码至少 8 个字符"),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * 花火表单语言（工单 IMPL-R2-02 · P008）· 视觉真值同 P004：
 * 值表 §10.3 输入/字段/notice、§10.1 主按钮 46px 推导值、§2.2 .h1；
 * 密码强度提示用 `.field small`（12px --muted）+ `.check` 的 orange
 * accent 语义（§10.3），花火无红/绿 token，错误不引入红色。
 * 认证边界（ISOLATE）：`resetPassword({ token, newPassword })`、useSession
 * 登录态判断与重定向零改动；密码显隐为本页专属展示组件（共享 PasswordInput
 * 的 className 只落在包裹层、无法驱动内部 Input 的花火态，故不复用，
 * packages/ui 禁改）。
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

/** 本页专属密码输入：花火输入态 + 显隐切换（值表 §10.3 .input 语言） */
function ResetPasswordField({
	field,
}: {
	field: {
		name: string;
		value: string;
		onChange: (...event: unknown[]) => void;
		onBlur: () => void;
	};
}) {
	const [showPassword, setShowPassword] = useState(false);
	// 共享 form.tsx 的 FormControl 只对 DOM 子元素透传 id/aria，函数组件
	// 会丢失，故此处用 useFormField 重建同一套接线（label/describedby/invalid）。
	const { error, formItemId, formDescriptionId, formMessageId } =
		useFormField();
	const meetsLength = (field.value ?? "").length >= 8;

	return (
		<div className="relative">
			<Input
				type={showPassword ? "text" : "password"}
				id={formItemId}
				className={cn(HH_INPUT, "pr-11")}
				{...field}
				onChange={(e) => field.onChange(e)}
				aria-describedby={
					!error
						? formDescriptionId
						: `${formDescriptionId} ${formMessageId}`
				}
				aria-invalid={!!error}
				autoComplete="new-password"
			/>
			<button
				type="button"
				onClick={() => setShowPassword(!showPassword)}
				aria-label={showPassword ? "隐藏密码" : "显示密码"}
				className="absolute inset-y-0 right-0 flex w-11 items-center justify-center text-hh-muted transition-colors duration-200 ease-hh outline-none hover:text-hh-orange-d focus-visible:ring-[3px] focus-visible:ring-hh-orange/15"
			>
				{showPassword ? (
					<EyeOffIcon className="size-4" />
				) : (
					<EyeIcon className="size-4" />
				)}
			</button>

			<p
				className={cn(
					"mt-1.5 flex items-center gap-1.5 text-xs",
					meetsLength ? "text-hh-orange-d" : "text-hh-muted",
				)}
			>
				<ShieldCheckIcon
					className={cn("size-3.5", meetsLength && "text-hh-orange")}
				/>
				{meetsLength ? "密码长度符合要求" : "至少 8 个字符"}
			</p>
		</div>
	);
}

export function ResetPasswordForm() {
	const t = useTranslations();
	const { user } = useSession();
	const router = useRouter();
	const { getAuthErrorMessage } = useAuthErrorMessages();
	const searchParams = useSearchParams();
	const token = searchParams.get("token");

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			password: "",
		},
	});

	const onSubmit = form.handleSubmit(async ({ password }) => {
		try {
			const { error } = await authClient.resetPassword({
				token: token ?? undefined,
				newPassword: password,
			});

			if (error) {
				throw error;
			}

			if (user) {
				router.push(config.auth.redirectAfterSignIn);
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
				{t("auth.resetPassword.title")}
			</h1>
			<p className="mt-1.5 mb-6 text-sm text-hh-muted">
				{t("auth.resetPassword.message")}{" "}
			</p>

			{form.formState.isSubmitSuccessful ? (
				<div className={HH_NOTICE_OK}>
					<ShieldCheckIcon className="mt-0.5 size-4 shrink-0" />
					<div className="font-semibold">
						{t("auth.resetPassword.hints.success")}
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
							name="password"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_LABEL}>
										{t("auth.resetPassword.newPassword")}
									</FormLabel>
									<FormControl>
										<ResetPasswordField
											field={{
												name: field.name,
												value: field.value ?? "",
												onChange: field.onChange,
												onBlur: field.onBlur,
											}}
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
							{t("auth.resetPassword.submit")}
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
					{t("auth.resetPassword.backToSignin")}
				</Link>
			</div>
		</>
	);
}
