"use client";

import { useRouter } from "@/hooks/router";
import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";
import { sessionQueryKey } from "@account/auth/lib/api";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import {
	sendPhoneOTP,
	verifyPhoneOTP,
} from "@community/lib-client/auth/phone-api";
import { isPhoneNumberAlreadyInUseError } from "@community/lib-client/auth/phone-errors";
import {
	type WeChatBindMergeErrorCode,
	type WeChatBindSuccess,
	bindWeChatPlaceholderByPhone,
} from "@community/lib-client/auth/wechat-bind-api";
import {
	AppErrorHandler,
	ErrorType,
} from "@community/lib-client/error/handler";
import { isWeChatPlaceholderEmail } from "@community/lib-shared/auth/wechat-placeholder";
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
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "@community/ui/ui/input-otp";
import { PhoneInput } from "@community/ui/ui/phone-input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangleIcon, CheckCircleIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import { useSession } from "../hooks/use-session";
import { PhoneNumberConflictActions } from "./PhoneNumberConflictActions";
import { WeChatEmailBindSection } from "./WeChatEmailBindSection";
import {
	HH_BTN_GHOST,
	HH_BTN_LG,
	HH_BTN_PRIMARY,
	HH_FIELD_ERROR,
	HH_FIELD_LABEL,
	HH_PHONE_FIELD,
	HhNotice,
	HhStagebar,
	hhOtpSlotClass,
} from "./huahuo-form";
import {
	isOtpInputError,
	mergeIncompleteText,
	weChatBindErrorText,
} from "./wechat-bind-errors";

type FormValues = {
	phoneNumber: string;
	otp?: string;
};

/**
 * P001 绑定手机号 · 工单 IMPL-R1-02 任务 3/5
 *
 * 视觉迁移（值表 §10.3/§11.3）：手机号输入与验证码槽位走花火输入语言
 * （44px/圆角 14/1px line/focus 橙边橙环/错误橙边 + orange-soft 底），
 * 成功与整页错误统一 `.notice` 橙浅底（花火无红/绿语义色，不引入新色相），
 * 主按钮 46px orange、次操作（暂时跳过）`.btn-ghost`。
 *
 * 认证边界（ISOLATE）：`sendPhoneOTP`/`verifyPhoneOTP`、reloadSession、
 * 未登录/已绑定守卫、redirectPath 与号码冲突分支零改动；仅把手机号格式
 * 校验前移到 UI 层（复用共享 validateFullPhoneNumber）。真实短信不可用，
 * 绑定成功/冲突路径登记「未验」。
 */
export function BindPhoneForm() {
	const t = useTranslations();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { user, loaded: sessionLoaded, reloadSession } = useSession();

	const [isOtpSent, setIsOtpSent] = useState(false);
	const [otpCountdown, setOtpCountdown] = useState(0);
	const [bindingSuccess, setBindingSuccess] = useState(false);
	const [showPhoneConflictActions, setShowPhoneConflictActions] =
		useState(false);
	// WX-LAUNCH-01：微信首次登录（登录态是占位邮箱 + 没有手机号的临时账号）
	const isWeChatFirstLogin = Boolean(
		user && !user.phoneNumber && isWeChatPlaceholderEmail(user.email),
	);
	// 进过首次登录流程就保持这个形态：并入原账号后登录态换成原账号，
	// isWeChatFirstLogin 会变回 false，页面不该在成功提示期间退回「可跳过」的样子
	const [weChatFirstLoginEntered, setWeChatFirstLoginEntered] =
		useState(false);
	useEffect(() => {
		if (isWeChatFirstLogin) {
			setWeChatFirstLoginEntered(true);
		}
	}, [isWeChatFirstLogin]);
	const isWeChatFirstLoginFlow =
		isWeChatFirstLogin || weChatFirstLoginEntered;
	/**
	 * 微信首次登录流程里，离开本页必须整页加载。
	 *
	 * 临时账号停在绑定页时，页面上每个链接（底部导航的活动/我的、logo…）的预取请求
	 * 都被 proxy 闸门改写成「回 /auth/bind-phone」，Next 把这些改写结果留在路由缓存里。
	 * 绑定完成后登录态已经换了，此时再用 router.replace 会命中过期缓存，被原地带回
	 * 本页（2026-12-02 线上微信内实测：合并成功后停在「正在跳转」，一个请求都不发）。
	 * 整页加载不读路由缓存，也顺带丢掉按临时账号缓存的所有页面数据。
	 */
	const leavePage = useCallback(
		(href: string) => {
			if (isWeChatFirstLoginFlow) {
				window.location.replace(href);
				return;
			}
			router.replace(href);
		},
		[router, isWeChatFirstLoginFlow],
	);
	/** 首次登录绑定刚完成：离开交给收尾逻辑（先让用户看到结果提示），页面守卫不抢跳 */
	const leaveHandledRef = useRef(false);
	/** true = 微信并入了手机号 / 邮箱对应的原账号 */
	const [mergedIntoExisting, setMergedIntoExisting] = useState(false);
	/** 已登录原账号但临时账号没能并入：暂停自动跳转，让用户看到说明 */
	const [mergeNotice, setMergeNotice] =
		useState<WeChatBindMergeErrorCode | null>(null);
	const [isSigningOut, setIsSigningOut] = useState(false);
	// 成功提示后的延迟跳转：页面卸载时清掉，否则用户已离开还会被迟到的一跳带走
	const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	useEffect(
		() => () => {
			if (redirectTimerRef.current) {
				clearTimeout(redirectTimerRef.current);
			}
		},
		[],
	);

	// TEAM-QR-01 安全跟进：回跳目标走统一读取口（站内白名单）。proxy 对本页豁免
	// 登录回跳校验，此前已绑定手机号的登录用户只要打开
	// /auth/bind-phone?redirectTo=https://evil.example 就会被立刻带离本站。
	const redirectPath = useSafeRedirectTarget({
		fallback: config.auth.redirectAfterSignIn,
	});

	const form = useForm<FormValues>({
		resolver: zodResolver(
			z.object({
				phoneNumber: z
					.string()
					.min(1, "手机号不能为空")
					.refine((value) => validateFullPhoneNumber(value).isValid, {
						message: t("auth.bindPhone.errors.invalidPhoneNumber"),
					}),
				otp: z.string().optional(),
			}),
		),
		defaultValues: {
			phoneNumber: "",
			otp: "",
		},
	});

	const otpError = form.formState.errors.otp?.message;

	// 检查用户是否已登录且已绑定手机号
	useEffect(() => {
		if (leaveHandledRef.current) {
			return;
		}
		if (sessionLoaded && user) {
			if (user.phoneNumber && user.phoneNumberVerified) {
				// 已登录原账号但合并未完成：等用户看完说明再走
				if (mergeNotice || bindingSuccess) {
					return;
				}
				// 已绑定手机号，跳转
				leavePage(redirectPath);
			}
		} else if (sessionLoaded && !user) {
			// 未登录，跳转到登录页
			leavePage("/auth/login");
		}
	}, [
		user,
		sessionLoaded,
		redirectPath,
		leavePage,
		mergeNotice,
		bindingSuccess,
	]);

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

	// 发送手机验证码
	const sendPhoneOtp = async (fullPhoneNumber: string) => {
		setShowPhoneConflictActions(false);
		const result = await sendPhoneOTP(fullPhoneNumber, "VERIFY");

		if (result.error) {
			let friendlyMessage = t("auth.bindPhone.errors.sendCodeFailed");

			// Check if it's a rate limit error
			if (
				result.error.message?.includes("rate limit") ||
				result.error.message?.includes("TOO_MANY_REQUESTS") ||
				result.error.message?.includes("请求过于频繁") ||
				result.error.message?.includes("Too Many Requests")
			) {
				const retryAfter = result.error.retryAfter;
				if (retryAfter) {
					friendlyMessage = `${t("auth.bindPhone.errors.sendCodeTooFrequent")}，请等待 ${retryAfter} 秒后再试`;
				} else {
					friendlyMessage = t(
						"auth.bindPhone.errors.sendCodeTooFrequent",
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
				return false;
			}
			if (result.error.message?.includes("INVALID_PHONE_NUMBER")) {
				friendlyMessage = t("auth.bindPhone.errors.invalidPhoneNumber");
			} else if (isPhoneNumberAlreadyInUseError(result.error.message)) {
				friendlyMessage = t(
					"auth.bindPhone.errors.phoneNumberAlreadyInUse",
				);
				setShowPhoneConflictActions(true);
			} else if (
				result.error.message?.includes(
					"Missing required environment variable",
				)
			) {
				friendlyMessage = t(
					"auth.bindPhone.errors.smsServiceNotConfigured",
				);
			} else {
				friendlyMessage = result.error.message;
			}

			form.setError("root", {
				message: friendlyMessage,
			});
			return false;
		}

		setIsOtpSent(true);
		setOtpCountdown(60);
		return true;
	};

	/**
	 * 微信首次登录绑定完成后的统一收尾（手机路径与邮箱路径共用）：
	 * 先尝试刷新会话（偶发刷新失败也不挡成功提示与跳转），若有 mergeError 则停下来
	 * 说明原因、由用户点击「继续」后再离开；否则展示成功/合并提示，稍后整页回跳。
	 */
	const finishWeChatBind = async (result?: WeChatBindSuccess) => {
		// 刷新会话后登录态可能已是带手机号的原账号：页面守卫不能抢在结果提示之前跳走
		leaveHandledRef.current = true;
		try {
			await reloadSession();
		} catch {
			// ignore - 绑定已成功（cookie 已下发），允许继续展示提示并跳转
		}
		queryClient.invalidateQueries({ queryKey: sessionQueryKey });

		if (result?.mergeError) {
			setMergeNotice(result.mergeError);
			// 合并未完成时留在本页，后续去向由用户点「继续」决定；恢复守卫（它会因 mergeNotice 不跳）
			leaveHandledRef.current = false;
			return;
		}
		setBindingSuccess(true);
		setMergedIntoExisting(Boolean(result?.merged));
		// 延迟跳转，让用户看到成功/合并提示
		redirectTimerRef.current = setTimeout(() => {
			redirectTimerRef.current = null;
			leavePage(redirectPath);
		}, 2000);
	};

	const handleSignOutWeChatPlaceholder = () => {
		if (isSigningOut) {
			return;
		}
		setIsSigningOut(true);
		authClient.signOut({
			fetchOptions: {
				onSuccess: () => {
					// 会话 cookie 已被 signOut 清掉，整页去登录页（同样不能走被污染的路由缓存）
					leavePage("/auth/login");
				},
				onError: () => {
					setIsSigningOut(false);
				},
			},
		});
	};

	/**
	 * WX-LAUNCH-01：微信首次登录的验证码校验走专用接口——手机号已有账号时并入
	 * 原账号，而不是像原生流程那样报「已被使用」。无论成不成，服务端都可能已经
	 * 换了登录态（并入成功 = 原账号的会话），所以先刷新会话再决定提示与去向。
	 */
	const verifyWeChatFirstLogin = async (phoneNumber: string, otp: string) => {
		const result = await bindWeChatPlaceholderByPhone({
			phoneNumber,
			code: otp,
		});
		if ("error" in result) {
			if (result.error.code === "UNAUTHENTICATED") {
				leavePage("/auth/login");
				return;
			}
			if (result.error.code === "NOT_WECHAT_PLACEHOLDER") {
				try {
					await reloadSession();
				} catch {
					// ignore
				}
				return;
			}
			const spec = weChatBindErrorText(result.error);
			const message =
				spec.seconds !== undefined
					? t(spec.key, { seconds: spec.seconds })
					: t(spec.key);
			if (isOtpInputError(result.error.code)) {
				form.setError("otp", { message });
			}
			form.setError("root", { message });
			return;
		}

		await finishWeChatBind(result.data);
	};

	const resetToPhoneEntry = () => {
		setIsOtpSent(false);
		setOtpCountdown(0);
		setShowPhoneConflictActions(false);
		form.setValue("otp", "");
		form.clearErrors("root");
	};

	const onSubmit: SubmitHandler<FormValues> = async (values) => {
		form.clearErrors("root");
		setShowPhoneConflictActions(false);

		try {
			if (!isOtpSent) {
				// 发送验证码
				await sendPhoneOtp(values.phoneNumber);
			} else {
				// 验证手机验证码并绑定
				if (!values.otp || values.otp.length !== 6) {
					form.setError("otp", {
						message: t("auth.bindPhone.errors.enterSixDigitCode"),
					});
					return;
				}

				if (isWeChatFirstLoginFlow) {
					await verifyWeChatFirstLogin(
						values.phoneNumber,
						values.otp,
					);
					return;
				}

				// 验证手机号验证码
				const { data, error } = await verifyPhoneOTP(
					values.phoneNumber,
					values.otp,
					"VERIFY",
				);

				if (error) {
					let friendlyMessage = t(
						"auth.bindPhone.errors.codeExpiredOrIncorrect",
					);

					if (
						error.message?.includes("INVALID_OTP") ||
						error.message?.includes("OTP_EXPIRED") ||
						error.message?.includes("验证码错误或已过期")
					) {
						friendlyMessage = t(
							"auth.bindPhone.errors.codeExpiredOrIncorrect",
						);
					} else if (isPhoneNumberAlreadyInUseError(error.message)) {
						friendlyMessage = t(
							"auth.bindPhone.errors.phoneNumberAlreadyInUse",
						);
						setShowPhoneConflictActions(true);
					} else {
						friendlyMessage = error.message;
					}

					form.setError("root", {
						message: friendlyMessage,
					});
					return;
				}

				// 绑定成功，显示成功提示
				setBindingSuccess(true);
				setShowPhoneConflictActions(false);

				// 绑定后强制刷新会话，确保跨页面/SSR 的 user 字段（如 phoneNumberVerified）立即生效
				try {
					await reloadSession();
				} catch {
					// ignore - 绑定已成功，允许继续跳转；后续页面会自动刷新会话
				}
				queryClient.invalidateQueries({ queryKey: sessionQueryKey });

				// 延迟跳转，让用户看到成功提示
				setTimeout(() => {
					router.replace(redirectPath);
				}, 1500);
			}
		} catch (e: any) {
			const isPhoneConflict = isPhoneNumberAlreadyInUseError(e?.message);
			setShowPhoneConflictActions(isPhoneConflict);
			form.setError("root", {
				message: isPhoneConflict
					? t("auth.bindPhone.errors.phoneNumberAlreadyInUse")
					: e?.message || t("auth.bindPhone.errors.bindingFailed"),
			});
		}
	};

	// 如果正在加载或未登录，显示加载状态（spinner 灰→花火 muted：值表 §1.1
	// --muted #71706B，工单 IMPL-S-06 S-05 移交项③，S-04 登记）
	if (!sessionLoaded || !user) {
		return (
			<div className="flex items-center justify-center min-h-screen">
				<Loader2Icon className="size-8 animate-spin text-hh-muted" />
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-md">
			{/* 值表 §2.2 .h1：30px/800/1.2/-.01em（AC-04） */}
			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.bindPhone.title")}
			</h1>
			<p className="mt-1.5 mb-5 text-[13px] leading-[1.6] text-hh-muted">
				{isWeChatFirstLoginFlow
					? t("auth.bindPhone.wechatFirstLoginSubtitle")
					: t("auth.bindPhone.subtitle")}
			</p>

			{/* AC-24 stagebar（值表 §11.3）：手机号 → 验证码，isOtpSent 驱动 */}
			<HhStagebar
				className="mb-7"
				steps={[t("auth.bindPhone.phoneNumber"), t("auth.verify.code")]}
				current={isOtpSent ? 2 : 1}
			/>

			{/* 绑定成功提示（花火无 success 色，用 .notice 橙浅底承载） */}
			{bindingSuccess && (
				<HhNotice
					icon={<CheckCircleIcon className="size-4" />}
					className="mb-5"
				>
					<div className="text-sm font-semibold">
						{mergedIntoExisting
							? t("auth.bindPhone.mergedIntoExisting")
							: t("auth.bindPhone.bindingSuccess")}
					</div>
					{mergedIntoExisting && (
						<p className="mt-1 text-[13px] text-hh-orange-d/80">
							{t("auth.bindPhone.mergedIntoExistingHint")}
						</p>
					)}
					<p className="mt-1 text-[13px] text-hh-orange-d/80">
						{t("auth.bindPhone.redirecting")}
						{/* 原生链接：万一自动跳转没发生（如个别 WebView 限制），用户仍能点一下离开 */}
						<a
							href={redirectPath}
							className="ml-1 font-semibold underline underline-offset-4 hover:text-hh-orange-d"
						>
							{t("auth.bindPhone.redirectNow")}
						</a>
					</p>
				</HhNotice>
			)}

			{/* WX-LAUNCH-01：已登录原账号、但临时账号没能并入——说明情况，由用户点继续 */}
			{mergeNotice && (
				<HhNotice
					icon={<AlertTriangleIcon className="size-4" />}
					className="mb-5"
				>
					<span className="text-[13px] font-medium">
						{t(mergeIncompleteText(mergeNotice).key)}
					</span>
					<Button
						variant="ghost"
						size="sm"
						type="button"
						className={cn(HH_BTN_GHOST, "mt-3")}
						onClick={() => {
							setMergeNotice(null);
							leavePage(redirectPath);
						}}
					>
						{t("auth.bindPhone.mergeContinue")}
					</Button>
				</HhNotice>
			)}

			<Form {...form}>
				<form
					className="space-y-[18px]"
					onSubmit={form.handleSubmit(onSubmit)}
				>
					{form.formState.isSubmitted &&
						form.formState.errors.root?.message && (
							<HhNotice
								icon={<AlertTriangleIcon className="size-4" />}
							>
								<div className="space-y-3">
									{typeof form.formState.errors.root
										.message === "string" ? (
										<span className="font-medium">
											{form.formState.errors.root.message}
										</span>
									) : (
										form.formState.errors.root.message
									)}
									{showPhoneConflictActions && (
										<>
											<p className="text-[13px] text-hh-orange-d/80">
												{t(
													"auth.bindPhone.phoneNumberAlreadyInUseHelp",
												)}
											</p>
											<PhoneNumberConflictActions
												phoneNumber={form.watch(
													"phoneNumber",
												)}
												redirectTo={redirectPath}
												onUseAnotherPhone={
													resetToPhoneEntry
												}
											/>
										</>
									)}
								</div>
							</HhNotice>
						)}

					{!isOtpSent && (
						<FormField
							control={form.control}
							name="phoneNumber"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_FIELD_LABEL}>
										{t("auth.bindPhone.phoneNumber")}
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
													"auth.bindPhone.phoneInputPlaceholder",
												)}
											/>
										</div>
									</FormControl>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>
					)}

					{isOtpSent && (
						<>
							{/* Back button */}
							<div className="mb-2 flex items-center justify-start">
								<Button
									variant="ghost"
									size="sm"
									type="button"
									onClick={resetToPhoneEntry}
									className="h-auto p-0 text-[13px] font-semibold text-hh-muted hover:text-hh-ink"
								>
									{t("auth.bindPhone.backToModifyPhone")}
								</Button>
							</div>

							{/* Verification code prompt */}
							<div className="mb-6 text-center">
								<div className="mb-2 text-base font-bold text-hh-ink">
									{t("auth.bindPhone.enterVerificationCode")}
								</div>
								<div className="text-[13px] text-hh-muted">
									{t("auth.bindPhone.verificationCodeSentTo")}{" "}
									<span className="font-semibold text-hh-ink">
										{form.watch("phoneNumber")}
									</span>
								</div>
							</div>

							{/* Verification code input */}
							<FormField
								control={form.control}
								name="otp"
								render={({ field }) => (
									<FormItem>
										<FormControl>
											<div className="flex justify-center">
												<InputOTP
													value={field.value || ""}
													onChange={field.onChange}
													maxLength={6}
												>
													<InputOTPGroup className="gap-1.5 sm:gap-2">
														{[0, 1, 2, 3, 4, 5].map(
															(index) => (
																<InputOTPSlot
																	key={index}
																	index={
																		index
																	}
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
										<FormMessage
											className={HH_FIELD_ERROR}
										/>
									</FormItem>
								)}
							/>

							{/* Resend verification code */}
							<div className="mt-4 text-center">
								{otpCountdown > 0 ? (
									<div className="text-[13px] text-hh-muted">
										{otpCountdown}
										{t("auth.bindPhone.resendCodeIn")}
									</div>
								) : (
									<Button
										variant="link"
										size="sm"
										type="button"
										onClick={() =>
											sendPhoneOtp(
												form.watch("phoneNumber"),
											)
										}
										disabled={form.formState.isSubmitting}
										className="text-[13px] font-semibold text-hh-orange-d hover:no-underline"
									>
										{t(
											"auth.bindPhone.resendVerificationCode",
										)}
									</Button>
								)}
							</div>
						</>
					)}

					<Button
						className={cn(HH_BTN_PRIMARY, HH_BTN_LG)}
						type="submit"
						disabled={form.formState.isSubmitting || bindingSuccess}
					>
						{form.formState.isSubmitting && (
							<Loader2Icon className="mr-1 size-4 animate-spin" />
						)}
						{!isOtpSent
							? t("auth.bindPhone.sendVerificationCode")
							: t("auth.bindPhone.verifyAndBind")}
					</Button>

					{/* 跳过按钮 - 可选（次操作：btn-ghost）。
					    WX-LAUNCH-01：微信首次登录必须绑定——允许跳过就等于留下一个只有微信
					    的账号，之后再用手机号登录又会建一个，正是要避免的重复账号 */}
					{!isWeChatFirstLoginFlow && (
						<Button
							variant="ghost"
							type="button"
							className={HH_BTN_GHOST}
							onClick={() => router.replace(redirectPath)}
							disabled={
								form.formState.isSubmitting || bindingSuccess
							}
						>
							{t("auth.bindPhone.skipForNow")}
						</Button>
					)}
				</form>
			</Form>

			{/* WX-LAUNCH-01：放在手机号 <form> 外，避免邮箱/密码框回车触发父表单提交。
			    只用邮箱注册的老用户没有手机号可验证，给他绑定原账号的入口；同时提供退出
			    当前微信临时会话的退路（如扫错微信号或原账号开启了两步验证） */}
			{isWeChatFirstLogin &&
				!isOtpSent &&
				!mergeNotice &&
				!bindingSuccess && (
					<div className="mt-[18px] border-t border-hh-line pt-[18px]">
						<WeChatEmailBindSection
							onSuccess={(result) =>
								void finishWeChatBind(result)
							}
							onUnauthenticated={() =>
								router.replace("/auth/login")
							}
						/>
					</div>
				)}

			{isWeChatFirstLoginFlow && !bindingSuccess && !mergeNotice && (
				<div className="mt-4 text-center">
					<button
						type="button"
						onClick={handleSignOutWeChatPlaceholder}
						disabled={isSigningOut}
						className="text-[13px] font-medium text-hh-muted underline-offset-4 hover:text-hh-ink hover:underline disabled:opacity-50"
					>
						{t("auth.bindPhone.signOutAndUseOtherLogin")}
					</button>
				</div>
			)}
		</div>
	);
}
