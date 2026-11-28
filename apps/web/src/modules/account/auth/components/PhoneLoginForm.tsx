"use client";

import { useRouter } from "@/hooks/router";
import { sendPhoneOTP } from "@community/lib-client/auth/phone-api";
import {
	AppErrorHandler,
	ErrorType,
} from "@community/lib-client/error/handler";
import { cn } from "@community/lib-shared/utils";
import { validateFullPhoneNumber } from "@community/lib-shared/utils/phone-validation";
import { Button } from "@community/ui/ui/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { PhoneInput } from "@community/ui/ui/phone-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon, ArrowLeftIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import {
	HH_BTN_LG,
	HH_BTN_PRIMARY,
	HH_FIELD_ERROR,
	HH_FIELD_LABEL,
	HH_PHONE_FIELD,
	HhNotice,
} from "./huahuo-form";

type FormValues = {
	phoneNumber: string;
};

/**
 * P006 手机号登录 · 工单 IMPL-R1-02 任务 3/5
 *
 * 视觉迁移（值表 §10.3）：输入 44px/圆角 14/1px line、focus 橙边橙环、
 * 字段错误橙系（不引入红色）、主按钮 46px orange（§11.3 推导）、
 * 整页错误 `.notice` 橙浅底。
 *
 * 认证边界（ISOLATE）：`sendPhoneOTP`、回跳参数传递、跳转路由零改动；
 * 仅把手机号格式校验前移到 UI 层（复用共享 validateFullPhoneNumber，
 * 与 packages/ui PhoneInput 内建规则同一套），错误呈现走橙系字段错误。
 * 真实短信服务本环境不可用，提交成功路径未验（见交付登记）。
 */
export function PhoneLoginForm() {
	const t = useTranslations();
	const router = useRouter();
	const searchParams = useSearchParams();

	const formSchema = z.object({
		phoneNumber: z
			.string()
			.min(1, t("auth.login.errors.phoneRequired"))
			.refine((value) => validateFullPhoneNumber(value).isValid, {
				message: t("auth.login.errors.invalidPhoneNumber"),
			}),
	});

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			phoneNumber: searchParams.get("phoneNumber") ?? "",
		},
	});

	useEffect(() => {
		const phoneNumber = searchParams.get("phoneNumber");
		if (phoneNumber) {
			form.setValue("phoneNumber", phoneNumber);
		}
	}, [form, searchParams]);

	const onSubmit: SubmitHandler<FormValues> = async (values) => {
		form.clearErrors("root");

		const result = await sendPhoneOTP(values.phoneNumber, "LOGIN");

		if (result.error) {
			// PHONE-OTP-R1 嫌疑 (c)：弱网超时给出真实原因与可行动指引
			if (result.error.code === "TIMEOUT") {
				form.setError("root", {
					message: t("auth.login.errors.networkTimeout"),
				});
				return;
			}

			let friendlyMessage = t("auth.login.errors.sendCodeFailed");

			if (
				result.error.message?.includes("rate limit") ||
				result.error.message?.includes("TOO_MANY_REQUESTS") ||
				result.error.message?.includes("请求过于频繁") ||
				result.error.message?.includes("Too Many Requests")
			) {
				const retryAfter = result.error.retryAfter;
				if (retryAfter) {
					friendlyMessage = `${t("auth.login.errors.sendCodeTooFrequent")}，请等待 ${retryAfter} 秒后再试`;
				} else {
					friendlyMessage = t(
						"auth.login.errors.sendCodeTooFrequent",
					);
				}

				const rateLimitError = AppErrorHandler.createError(
					ErrorType.RATE_LIMIT,
					"Rate limit exceeded",
					friendlyMessage,
					429,
					{ retryAfter },
				);
				AppErrorHandler.showErrorToast(rateLimitError);
				return;
			}
			if (result.error.message?.includes("INVALID_PHONE_NUMBER")) {
				friendlyMessage = t("auth.login.errors.invalidPhoneNumber");
			} else if (
				result.error.message?.includes(
					"Missing required environment variable",
				)
			) {
				friendlyMessage = t(
					"auth.login.errors.smsServiceNotConfigured",
				);
			} else {
				friendlyMessage = result.error.message;
			}

			form.setError("root", {
				message: friendlyMessage,
			});
			return;
		}

		// 成功发送验证码，跳转到验证码页面
		const nextSearchParams = new URLSearchParams(searchParams.toString());
		nextSearchParams.set("phoneNumber", values.phoneNumber);
		router.push(`/auth/login/phone/verify?${nextSearchParams.toString()}`);
	};

	return (
		<div>
			<div className="mb-5">
				<Link
					href={`/auth/login${searchParams.toString() ? `?${searchParams.toString()}` : ""}`}
					className="inline-flex items-center gap-1 text-[13px] font-semibold text-hh-muted transition-colors duration-150 hover:text-hh-ink"
				>
					<ArrowLeftIcon className="size-4" />
					{t("auth.login.backToLoginMethods")}
				</Link>
			</div>

			{/* 值表 §2.2 .h1：30px/800/1.2/-.01em（AC-02） */}
			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.login.phoneLogin")}
			</h1>
			<p className="mt-1.5 mb-5 text-[13px] text-hh-muted">
				{t("auth.login.phoneLoginSubtitle")}
			</p>

			<Form {...form}>
				<form
					className="space-y-[18px]"
					onSubmit={form.handleSubmit(onSubmit)}
				>
					{form.formState.errors.root?.message && (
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
						name="phoneNumber"
						render={({ field }) => (
							<FormItem>
								<FormLabel className={HH_FIELD_LABEL}>
									{t("auth.login.phoneNumber")}
								</FormLabel>
								<FormControl>
									<div className={HH_PHONE_FIELD}>
										<PhoneInput
											{...field}
											aria-invalid={Boolean(
												form.formState.errors
													.phoneNumber,
											)}
											defaultCountry="+86"
											showValidation={false}
											placeholder={t(
												"auth.login.phoneInputPlaceholder",
											)}
										/>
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
						{t("auth.login.sendVerificationCode")}
					</Button>
				</form>
			</Form>
		</div>
	);
}
