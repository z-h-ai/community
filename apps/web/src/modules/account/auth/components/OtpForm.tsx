"use client";

import { Button } from "@community/ui/ui/button";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon, ArrowLeftIcon, Loader2Icon } from "lucide-react";

import { useRouter } from "@/hooks/router";
import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";
import { useAuthErrorMessages } from "@account/auth/hooks/errors-messages";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { cn } from "@community/lib-shared/utils";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "@community/ui/ui/input-otp";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import * as z from "zod/v4";
import {
	HH_BTN_LG,
	HH_BTN_PRIMARY,
	HH_FIELD_ERROR,
	HhNotice,
	hhOtpSlotClass,
} from "./huahuo-form";

const formSchema = z.object({
	code: z.string().min(6).max(6),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * P010 双因子 OTP 验证 · 工单 IMPL-R2-04。
 *
 * 视觉迁移对齐 P007 验证码页样板（工单 IMPL-R1-02 已签收）：
 * - OTP 槽位走花火输入语言（hhOtpSlotClass：44px/圆角 14/1px line/
 *   active 橙边橙环；字段校验失败时橙边 + orange-soft 底，值表
 *   §10.3 `.input`/`.input.err` 派生）；数字码不加等宽字体
 *   （值表 §2.1 数字族 --en 即 Manrope，站内无 mono token）。
 * - 字段错误文案 --orange-d（HH_FIELD_ERROR）；整页错误 `.notice`
 *   （HhNotice：orange-soft 底 + orange-d 字，零红色）。
 * - 标题（§2.2 .h1）30px/800/-.01em --ink；副文 14px --muted；
 *   返回登录 13px --muted hover --ink（P008 模式）。
 * - 主按钮（§10.1 + §11.3 推导）46px orange 胶囊（HH_BTN_PRIMARY+
 *   HH_BTN_LG）。
 *
 * 认证边界（ISOLATE）：`twoFactor.verifyTotp`、6 位 schema、输满自动
 * 提交、redirectPath 组装零改动；原实现无倒计时/重发交互，按原样
 * 保留（不新增业务能力），已登记交付报告。
 */
export function OtpForm() {
	const t = useTranslations();
	const router = useRouter();
	const { getAuthErrorMessage } = useAuthErrorMessages();
	const searchParams = useSearchParams();

	const invitationId = searchParams.get("invitationId");

	// TEAM-QR-01 安全跟进：回跳目标走统一读取口（站内白名单），URL 上的 redirectTo
	// 不再直达 router.replace（两因子验证后被带离本站）。invitationId 仍优先。
	const safeRedirectTarget = useSafeRedirectTarget({
		fallback: config.auth.redirectAfterSignIn,
	});
	const redirectPath = invitationId
		? `/orgs/organization-invitation/${invitationId}`
		: safeRedirectTarget;

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			code: "",
		},
	});

	const otpError = form.formState.errors.code?.message;

	const onSubmit = form.handleSubmit(async ({ code }) => {
		try {
			const { error } = await authClient.twoFactor.verifyTotp({
				code,
			});

			if (error) {
				throw error;
			}

			router.replace(redirectPath);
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
		<div>
			<div className="mb-6">
				<Link
					href="/auth/login"
					className="inline-flex items-center gap-1.5 text-[13px] text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
				>
					<ArrowLeftIcon className="size-4" />
					{t("auth.verify.backToSignin")}
				</Link>
			</div>

			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.verify.title")}
			</h1>
			<p className="mt-1.5 mb-6 text-sm text-hh-muted">
				{t("auth.verify.message")}
			</p>

			<Form {...form}>
				<form
					className="flex flex-col items-stretch gap-[18px]"
					onSubmit={onSubmit}
				>
					{form.formState.errors.root && (
						<HhNotice
							icon={<AlertTriangleIcon className="size-4" />}
						>
							<span className="font-medium">
								{form.formState.errors.root.message}
							</span>
						</HhNotice>
					)}

					<FormField
						control={form.control}
						name="code"
						render={({ field }) => (
							<FormItem className="gap-2">
								<FormLabel className="text-[13px] font-bold text-hh-ink data-[error=true]:text-hh-orange-d">
									{t("auth.verify.code")}
								</FormLabel>
								<FormControl>
									<div className="flex justify-center">
										<InputOTP
											maxLength={6}
											{...field}
											autoComplete="one-time-code"
											onChange={(value) => {
												field.onChange(value);
												onSubmit();
											}}
										>
											<InputOTPGroup className="gap-1.5 sm:gap-2">
												{[0, 1, 2, 3, 4, 5].map(
													(index) => (
														<InputOTPSlot
															key={index}
															index={index}
															className={hhOtpSlotClass(
																Boolean(
																	otpError,
																),
															)}
														/>
													),
												)}
											</InputOTPGroup>
										</InputOTP>
									</div>
								</FormControl>
								<FormMessage className={HH_FIELD_ERROR} />
							</FormItem>
						)}
					/>

					<Button
						className={cn(HH_BTN_PRIMARY, HH_BTN_LG)}
						type="submit"
						disabled={form.formState.isSubmitting}
					>
						{form.formState.isSubmitting && (
							<Loader2Icon className="mr-1 size-4 animate-spin" />
						)}
						{t("auth.verify.submit")}
					</Button>
				</form>
			</Form>
		</div>
	);
}
