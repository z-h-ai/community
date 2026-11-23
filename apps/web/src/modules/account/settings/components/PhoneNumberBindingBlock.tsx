"use client";

import { useToast } from "@/hooks/use-toast";
import { PhoneNumberConflictActions } from "@account/auth/components/PhoneNumberConflictActions";
import { HH_PHONE_FIELD } from "@account/auth/components/huahuo-form";
import { useSession } from "@account/auth/hooks/use-session";
import {
	sendPhoneOTP,
	verifyPhoneOTP,
} from "@community/lib-client/auth/phone-api";
import { isPhoneNumberAlreadyInUseError } from "@community/lib-client/auth/phone-errors";
import {
	AppErrorHandler,
	ErrorType,
} from "@community/lib-client/error/handler";
import { Alert } from "@community/ui/ui/alert";
import { Button } from "@community/ui/ui/button";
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
import { PhoneInput } from "@community/ui/ui/phone-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { SettingsItem } from "@shared/components/SettingsItem";
import { AlertTriangleIcon, CheckCircle2Icon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import {
	HH_BTN_PRIMARY,
	HH_FIELD_ERROR,
	HH_FIELD_LABEL,
	HH_NOTICE,
	HH_OTP_SLOT,
	HH_TAG_HOT,
} from "./huahuo-settings";

const phoneBindingSchema = z.object({
	phoneNumber: z.string().min(1, "请输入手机号"),
	otp: z.string().optional(),
});

type PhoneBindingFormValues = z.infer<typeof phoneBindingSchema>;

export function PhoneNumberBindingBlock() {
	const t = useTranslations();
	const { user, reloadSession } = useSession();
	const { toast } = useToast();

	const [isOtpSent, setIsOtpSent] = useState(false);
	const [otpCountdown, setOtpCountdown] = useState(0);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [showPhoneConflictActions, setShowPhoneConflictActions] =
		useState(false);

	const form = useForm<PhoneBindingFormValues>({
		resolver: zodResolver(phoneBindingSchema),
		defaultValues: {
			phoneNumber: "",
			otp: "",
		},
	});

	// 验证码倒计时
	useEffect(() => {
		let timer: NodeJS.Timeout | undefined;
		if (otpCountdown > 0) {
			timer = setTimeout(() => {
				setOtpCountdown((prev) => prev - 1);
			}, 1000);
		}
		return () => {
			if (timer) {
				clearTimeout(timer);
			}
		};
	}, [otpCountdown]);

	// 发送验证码
	const sendOTP = async (phoneNumber: string) => {
		setShowPhoneConflictActions(false);
		setIsSubmitting(true);
		const result = await sendPhoneOTP(phoneNumber, "REGISTRATION");

		if (result.error) {
			// Check if it's a rate limit error and show enhanced toast
			if (
				result.error.message?.includes("rate limit") ||
				result.error.message?.includes("TOO_MANY_REQUESTS") ||
				result.error.message?.includes("请求过于频繁") ||
				result.error.message?.includes("Too Many Requests")
			) {
				const retryAfter = result.error.retryAfter;
				const rateLimitError = AppErrorHandler.createError(
					ErrorType.RATE_LIMIT,
					"Rate limit exceeded",
					retryAfter
						? `发送验证码过于频繁，请等待 ${retryAfter} 秒后再试`
						: "发送验证码过于频繁，请稍后再试",
					429,
					{ retryAfter },
				);
				AppErrorHandler.showErrorToast(rateLimitError);
			} else {
				let friendlyMessage = "发送验证码失败，请重试";

				if (result.error.message?.includes("INVALID_PHONE_NUMBER")) {
					friendlyMessage = "手机号格式不正确";
				} else if (
					isPhoneNumberAlreadyInUseError(result.error.message)
				) {
					friendlyMessage = t(
						"auth.bindPhone.errors.phoneNumberAlreadyInUse",
					);
					setShowPhoneConflictActions(true);
				} else {
					friendlyMessage = result.error.message;
				}

				form.setError("root", { message: friendlyMessage });
			}

			setIsSubmitting(false);
			return false;
		}

		setIsOtpSent(true);
		setOtpCountdown(60);
		setIsSubmitting(false);
		return true;
	};

	const resetToPhoneEntry = () => {
		setIsOtpSent(false);
		setOtpCountdown(0);
		setShowPhoneConflictActions(false);
		form.setValue("otp", "");
		form.clearErrors("root");
	};

	// 验证验证码并绑定手机号
	const verifyAndBind = async (phoneNumber: string, code: string) => {
		setShowPhoneConflictActions(false);
		setIsSubmitting(true);
		const result = await verifyPhoneOTP(
			phoneNumber,
			code,
			"REGISTRATION",
			true,
		);

		if (result.error) {
			// Check if it's a rate limit error and show enhanced toast
			if (
				result.error.message?.includes("rate limit") ||
				result.error.message?.includes("请求过于频繁") ||
				result.error.message?.includes("Too Many Requests")
			) {
				const retryAfter = result.error.retryAfter;
				const rateLimitError = AppErrorHandler.createError(
					ErrorType.RATE_LIMIT,
					"Rate limit exceeded",
					retryAfter
						? `验证请求过于频繁，请等待 ${retryAfter} 秒后再试`
						: "验证请求过于频繁，请稍后再试",
					429,
					{ retryAfter },
				);
				AppErrorHandler.showErrorToast(rateLimitError);
			} else {
				let friendlyMessage = "验证码错误，请重试";

				if (
					result.error.message?.includes("INVALID_OTP") ||
					result.error.message?.includes("OTP_EXPIRED") ||
					result.error.message?.includes("验证码错误或已过期")
				) {
					friendlyMessage = "验证码错误或已过期，请重新获取";
				} else if (
					isPhoneNumberAlreadyInUseError(result.error.message)
				) {
					friendlyMessage = t(
						"auth.bindPhone.errors.phoneNumberAlreadyInUse",
					);
					setShowPhoneConflictActions(true);
				} else {
					friendlyMessage = result.error.message;
				}

				form.setError("root", { message: friendlyMessage });
			}

			setIsSubmitting(false);
			return false;
		}

		// 绑定成功，刷新会话信息
		await reloadSession();

		// 重置表单状态
		form.reset();
		setIsOtpSent(false);
		setOtpCountdown(0);
		setShowPhoneConflictActions(false);
		setIsSubmitting(false);
		return true;
	};

	// 解绑手机号
	const unbindPhone = async () => {
		// 确认对话框
		if (!confirm("确定要解绑手机号吗？解绑后将无法使用手机号登录。")) {
			return;
		}

		setIsSubmitting(true);
		try {
			const response = await fetch("/api/profile/update", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify({
					phoneNumber: null,
				}),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "解绑失败");
			}

			// 解绑成功，刷新会话信息
			await reloadSession();

			toast({
				title: "手机号解绑成功",
				description: "您已成功解绑手机号，需要时可以重新绑定",
			});
		} catch (error) {
			console.error("Unbind phone error:", error);
			// D16：花火无红色系，错误回执走 toast 默认胶囊（值表 §11.3）
			toast({
				title: "解绑手机号失败",
				description:
					error instanceof Error
						? error.message
						: "解绑手机号失败，请重试",
			});
		} finally {
			setIsSubmitting(false);
		}
	};

	const onSubmit = async (values: PhoneBindingFormValues) => {
		form.clearErrors("root");
		setShowPhoneConflictActions(false);
		if (!isOtpSent) {
			// 发送验证码
			await sendOTP(values.phoneNumber);
		} else {
			// 验证验证码并绑定
			if (!values.otp || values.otp.length !== 6) {
				form.setError("otp", { message: "请输入6位验证码" });
				return;
			}
			await verifyAndBind(values.phoneNumber, values.otp);
		}
	};

	// 需要从数据库获取完整的用户信息（包含phoneNumber字段）
	const [userPhone, setUserPhone] = useState<{
		phoneNumber?: string;
		phoneNumberVerified?: boolean;
	}>({});

	useEffect(() => {
		if (user?.id) {
			// 直接使用 session 中的手机号信息，无需额外API调用
			setUserPhone({
				phoneNumber: user.phoneNumber || undefined,
				phoneNumberVerified: user.phoneNumberVerified || undefined,
			});
		}
	}, [user?.id, user?.phoneNumber, user?.phoneNumberVerified]);

	const isPhoneBound = userPhone.phoneNumber && userPhone.phoneNumberVerified;

	return (
		<SettingsItem
			title="手机号绑定"
			description="绑定手机号可以使用短信验证码登录"
		>
			{isPhoneBound ? (
				// 已绑定手机号的状态
				<div className="flex items-center justify-between">
					<div className="flex items-center gap-3">
						{/* 值表 §10.5 `.tag.hot`：orange-soft 底 + orange-d 字（花火无 success 绿） */}
						<span className={HH_TAG_HOT}>
							<CheckCircle2Icon className="h-3.5 w-3.5" />
							已绑定手机号
						</span>
						<div>
							<div className="text-sm font-medium text-hh-ink">
								{userPhone.phoneNumber}
							</div>
						</div>
					</div>
					<Button
						variant="outline"
						size="sm"
						onClick={unbindPhone}
						disabled={isSubmitting}
					>
						{isSubmitting && (
							<Loader2Icon className="mr-2 size-4 animate-spin" />
						)}
						解绑
					</Button>
				</div>
			) : (
				// 绑定手机号表单
				<Form {...form}>
					<form
						onSubmit={form.handleSubmit(onSubmit)}
						className="space-y-4"
					>
						{!isOtpSent ? (
							// 第一步：输入手机号
							<FormField
								control={form.control}
								name="phoneNumber"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={HH_FIELD_LABEL}>
											手机号
										</FormLabel>
										<FormControl>
											<div className={HH_PHONE_FIELD}>
												<PhoneInput
													{...field}
													defaultCountry="+86"
													placeholder="输入手机号"
												/>
											</div>
										</FormControl>
										<FormMessage
											className={HH_FIELD_ERROR}
										/>
									</FormItem>
								)}
							/>
						) : (
							// 第二步：输入验证码
							<>
								{/* 返回按钮 */}
								<div className="flex items-center justify-start mb-4">
									<Button
										variant="ghost"
										size="sm"
										type="button"
										onClick={resetToPhoneEntry}
										className="h-auto p-0 text-sm text-hh-muted transition-colors duration-150 hover:text-hh-ink"
									>
										← 返回修改手机号
									</Button>
								</div>

								{/* 验证码提示信息 */}
								<div className="text-center mb-4 sm:mb-6">
									<div className="text-base sm:text-lg font-medium mb-1 sm:mb-2">
										请输入验证码
									</div>
									<div className="text-sm text-hh-muted">
										验证码已发送至{" "}
										{form.watch("phoneNumber")}
									</div>
								</div>

								{/* 验证码输入框 */}
								<FormField
									control={form.control}
									name="otp"
									render={({ field }) => (
										<FormItem>
											<FormControl>
												<div className="flex justify-center">
													<InputOTP
														value={
															field.value || ""
														}
														onChange={
															field.onChange
														}
														maxLength={6}
													>
														<InputOTPGroup className="gap-1.5 sm:gap-3">
															<InputOTPSlot
																index={0}
																className={
																	HH_OTP_SLOT
																}
															/>
															<InputOTPSlot
																index={1}
																className={
																	HH_OTP_SLOT
																}
															/>
															<InputOTPSlot
																index={2}
																className={
																	HH_OTP_SLOT
																}
															/>
															<InputOTPSlot
																index={3}
																className={
																	HH_OTP_SLOT
																}
															/>
															<InputOTPSlot
																index={4}
																className={
																	HH_OTP_SLOT
																}
															/>
															<InputOTPSlot
																index={5}
																className={
																	HH_OTP_SLOT
																}
															/>
														</InputOTPGroup>
													</InputOTP>
												</div>
											</FormControl>
											<FormMessage
												className={HH_FIELD_ERROR}
											/>
										</FormItem>
									)}
								/>

								{/* 重新发送验证码 */}
								<div className="text-center">
									{otpCountdown > 0 ? (
										<div className="text-sm text-hh-muted">
											{otpCountdown}秒后可重新发送
										</div>
									) : (
										<Button
											variant="link"
											size="sm"
											type="button"
											onClick={() => {
												sendOTP(
													form.watch("phoneNumber"),
												);
											}}
											disabled={isSubmitting}
											className="text-sm text-hh-primary underline-offset-4 hover:underline"
										>
											重新发送验证码
										</Button>
									)}
								</div>
							</>
						)}

						{/* 错误信息 */}
						{form.formState.errors.root?.message && (
							// 值表 §10.3 `.notice`：橙浅底提示条（D-7 错误橙口径，非红）
							<Alert variant="default" className={HH_NOTICE}>
								<AlertTriangleIcon />
								<div className="space-y-3">
									<div className="text-[13px] font-semibold text-hh-orange-d">
										{form.formState.errors.root.message}
									</div>
									{showPhoneConflictActions && (
										<>
											<p className="text-[13px] text-hh-orange-d/90">
												{t(
													"auth.bindPhone.phoneNumberAlreadyInUseHelp",
												)}
											</p>
											<PhoneNumberConflictActions
												phoneNumber={form.watch(
													"phoneNumber",
												)}
												onUseAnotherPhone={
													resetToPhoneEntry
												}
											/>
										</>
									)}
								</div>
							</Alert>
						)}

						{/* 提交按钮 */}
						<Button
							type="submit"
							className={`${HH_BTN_PRIMARY} w-full`}
							disabled={isSubmitting}
						>
							{isSubmitting && (
								<Loader2Icon className="mr-2 size-4 animate-spin" />
							)}
							{!isOtpSent ? "发送验证码" : "验证并绑定"}
						</Button>
					</form>
				</Form>
			)}
		</SettingsItem>
	);
}
