"use client";

import { useRouter } from "@/hooks/router";
import { useSession } from "@account/auth/hooks/use-session";
import { sessionQueryKey } from "@account/auth/lib/api";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import {
	sendPhoneOTP,
	verifyPhoneOTP,
} from "@community/lib-client/auth/phone-api";
import {
	AppErrorHandler,
	ErrorType,
} from "@community/lib-client/error/handler";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormMessage,
} from "@community/ui/ui/form";
import {
	InputOTP,
	InputOTPGroup,
	InputOTPSlot,
} from "@community/ui/ui/input-otp";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangleIcon, ArrowLeftIcon, Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import type { SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";
import {
	HH_BTN_LG,
	HH_BTN_PRIMARY,
	HH_FIELD_ERROR,
	HhNotice,
	HhStagebar,
	hhOtpSlotClass,
} from "./huahuo-form";

type FormValues = {
	otp: string;
};

/**
 * P007 手机验证码 · 工单 IMPL-R1-02 任务 3/5
 *
 * 视觉迁移：OTP 槽位走花火输入语言（44px/圆角 14/1px line/active 橙边橙环，
 * 错误态橙边 + orange-soft 底，见值表 §10.3 `.input`/`.input.err` 派生），
 * 倒计时 13px muted、重发为橙深文字按钮、主按钮 46px orange（§11.3 推导）、
 * 整页错误 `.notice`。
 *
 * 认证边界（ISOLATE）：`verifyPhoneOTP`/`sendPhoneOTP`、session 失效、
 * sendCardBack/profile 完整性回跳、redirectPath 组装零改动；错误呈现仅
 * 换视觉容器。真实短信不可用，验证码错误/过期路径以 UI 层自查为准。
 *
 * dev 验证码提示条：dev 无真实短信，验证码只写入服务端内存（dev-otp-store），
 * 真人操作者在页面上无码可填、登录走不通。故 NODE_ENV !== "production" 且
 * /api/dev-auth/otp 可达时，展示当前号码的验证码并支持一键填入；生产构建
 * 常量折叠整段剔除，且该路由在 production 降级 404，双保险不泄漏。
 */
const IS_DEV = process.env.NODE_ENV !== "production";

interface DevOtpResponse {
	otps?: Array<{ phoneNumber: string; code: string }>;
}

export function PhoneVerifyForm() {
	const t = useTranslations();
	const router = useRouter();
	const queryClient = useQueryClient();
	const searchParams = useSearchParams();
	const { user, loaded: sessionLoaded } = useSession();

	const [otpCountdown, setOtpCountdown] = useState(60);
	const [devOtp, setDevOtp] = useState<string | null>(null);
	const phoneNumber = searchParams.get("phoneNumber");
	const invitationId = searchParams.get("invitationId");
	const redirectTo = searchParams.get("redirectTo");
	const sendCardBack = searchParams.get("sendCardBack");
	const targetUser = searchParams.get("targetUser");

	const redirectPath = invitationId
		? `/orgs/organization-invitation/${invitationId}`
		: (redirectTo ?? config.auth.redirectAfterSignIn);

	const form = useForm<FormValues>({
		resolver: zodResolver(
			z.object({
				otp: z
					.string()
					.length(6, t("auth.login.errors.enterSixDigitCode")),
			}),
		),
		defaultValues: {
			otp: "",
		},
	});

	const otpError = form.formState.errors.otp?.message;

	// 如果没有手机号，返回上一页
	useEffect(() => {
		if (!phoneNumber) {
			const queryString = searchParams.toString();
			router.replace(
				`/auth/login/phone${queryString ? `?${queryString}` : ""}`,
			);
		}
	}, [phoneNumber, router, searchParams]);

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

	// dev：从 /api/dev-auth/otp 取当前号码最新验证码（最新在前，精确匹配号码）
	const fetchDevOtp = useCallback(async () => {
		if (!IS_DEV || !phoneNumber) {
			return;
		}
		try {
			const res = await fetch("/api/dev-auth/otp", {
				cache: "no-store",
			});
			if (!res.ok) {
				return;
			}
			const data = (await res.json()) as DevOtpResponse;
			const hit = data.otps?.find((o) => o.phoneNumber === phoneNumber);
			setDevOtp(hit?.code ?? null);
		} catch {
			// dev-only 辅助，失败静默不影响登录主流程
		}
	}, [phoneNumber]);

	// 进入页面即查询一次（send-otp 成功后才跳转本页，此时服务端已写入验证码）
	useEffect(() => {
		void fetchDevOtp();
	}, [fetchDevOtp]);

	// 登录成功后的重定向逻辑
	useEffect(() => {
		if (sessionLoaded && user) {
			if (sendCardBack === "true" && targetUser) {
				const isProfileComplete =
					user.name && user.bio && user.userRoleString;

				if (!isProfileComplete) {
					router.replace(
						`/me/edit?redirectAfterProfile=${targetUser}`,
					);
					return;
				}

				if (user.username) {
					router.replace(`/u/${user.username}`);
					return;
				}
			}

			router.replace(redirectPath);
		}
	}, [user, sessionLoaded, sendCardBack, targetUser, redirectPath, router]);

	const handleResendCode = async () => {
		if (!phoneNumber) return;

		form.clearErrors("root");

		const result = await sendPhoneOTP(phoneNumber, "LOGIN");

		if (result.error) {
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

			form.setError("root", {
				message: friendlyMessage,
			});
			return;
		}

		setOtpCountdown(60);
		// 重发后服务端生成新验证码，同步刷新提示条
		void fetchDevOtp();
	};

	const onSubmit: SubmitHandler<FormValues> = async (values) => {
		if (!phoneNumber) return;

		form.clearErrors("root");

		const { data, error } = await verifyPhoneOTP(
			phoneNumber,
			values.otp,
			"LOGIN",
		);

		if (error) {
			// better-auth 1.4.x 返回英文空格形式 message（"Invalid OTP"/"OTP expired"），
			// 旧判断只匹配下划线形式（INVALID_OTP）导致永远走 else 透传英文原文（DEF-PHONE-MSG）。
			// 分级映射：过期/不存在 → 重新获取；错码 → 检查重试；超次 → 重新发送；其余透传原文。
			const rawMessage = error.message || "";

			if (
				rawMessage.includes("Too many attempts") ||
				rawMessage.includes("TOO_MANY_ATTEMPTS")
			) {
				form.setError("root", {
					message: t("auth.login.errors.tooManyAttempts"),
				});
				return;
			}

			if (
				rawMessage.includes("Invalid OTP") ||
				rawMessage.includes("INVALID_OTP") ||
				rawMessage.includes("OTP expired") ||
				rawMessage.includes("OTP_EXPIRED") ||
				rawMessage.includes("OTP not found") ||
				rawMessage.includes("OTP_NOT_FOUND") ||
				rawMessage.includes("验证码错误或已过期")
			) {
				form.setError("root", {
					message: t("auth.login.errors.codeExpiredOrIncorrect"),
				});
				return;
			}

			form.setError("root", {
				message:
					rawMessage || t("auth.login.errors.codeExpiredOrIncorrect"),
			});
			return;
		}

		queryClient.invalidateQueries({
			queryKey: sessionQueryKey,
		});

		// 处理回发名片的特殊逻辑
		if (sendCardBack === "true" && targetUser) {
			const checkProfileAndRedirect = async () => {
				// T-ACCT-V5-01 缺口 C：写后回读判定，普通 getSession 命中
				// 300s cookie cache 会把刚 /api/profile/update 补完的资料
				// 判成不完整；disableCookieCache 强制服务端回读（同
				// SessionProvider reloadSession 用法）。
				const updatedSession = await authClient.getSession({
					query: { disableCookieCache: true },
				});
				const sessionUser = updatedSession.data?.user;

				if (sessionUser) {
					const isProfileComplete =
						sessionUser.name &&
						sessionUser.bio &&
						sessionUser.userRoleString;

					if (!isProfileComplete) {
						router.replace(
							`/me/edit?redirectAfterProfile=${targetUser}`,
						);
					} else {
						if (sessionUser.username) {
							router.replace(`/u/${sessionUser.username}`);
						} else {
							router.replace(redirectPath);
						}
					}
				} else {
					router.replace(redirectPath);
				}
			};

			checkProfileAndRedirect();
		} else {
			router.replace(redirectPath);
		}
	};

	if (!phoneNumber) {
		return null;
	}

	return (
		<div>
			<div className="mb-5">
				<Link
					href={`/auth/login/phone${searchParams.toString() ? `?${searchParams.toString()}` : ""}`}
					className="inline-flex items-center gap-1 text-[13px] font-semibold text-hh-muted transition-colors duration-150 hover:text-hh-ink"
				>
					<ArrowLeftIcon className="size-4" />
					{t("auth.login.backToModifyPhone")}
				</Link>
			</div>

			<div className="mb-7 text-center">
				{/* 值表 §2.2 .h1：30px/800/1.2/-.01em（AC-03） */}
				<h1 className="mb-2 font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
					{t("auth.login.enterVerificationCode")}
				</h1>
				<p className="text-[13px] text-hh-muted">
					{t("auth.login.verificationCodeSentTo")}{" "}
					<span className="font-semibold text-hh-ink">
						{phoneNumber}
					</span>
				</p>
			</div>

			{/* AC-24 stagebar（值表 §11.3）：手机号（已完成）→ 验证码（当前） */}
			<HhStagebar
				className="mb-7"
				steps={[t("auth.login.phoneNumber"), t("auth.verify.code")]}
				current={2}
			/>

			{/* dev 验证码提示条（ISOLATE：纯展示+本地表单赋值，不触碰认证接口语义） */}
			{IS_DEV && devOtp ? (
				<div
					data-testid="dev-otp-hint"
					className="flex items-center justify-between gap-3 rounded-[14px] bg-hh-orange-soft px-4 py-3 text-[13px] text-hh-orange-d"
				>
					<span className="min-w-0">
						开发模式 · 未接真实短信，验证码
						<code className="mx-1.5 font-brand text-base font-bold tracking-[0.2em]">
							{devOtp}
						</code>
					</span>
					<button
						type="button"
						onClick={() =>
							form.setValue("otp", devOtp, {
								shouldValidate: true,
							})
						}
						className="shrink-0 rounded-full border border-hh-orange/40 px-3 py-1 text-xs font-semibold text-hh-orange-d transition-colors hover:bg-hh-orange/10"
					>
						一键填入
					</button>
				</div>
			) : null}

			<Form {...form}>
				<form
					className="space-y-5"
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

					<div className="text-center">
						{otpCountdown > 0 ? (
							<div className="text-[13px] text-hh-muted">
								{otpCountdown}
								{t("auth.login.resendCodeIn")}
							</div>
						) : (
							<Button
								variant="link"
								size="sm"
								type="button"
								onClick={handleResendCode}
								disabled={form.formState.isSubmitting}
								className="text-[13px] font-semibold text-hh-orange-d hover:no-underline"
							>
								{t("auth.login.resendVerificationCode")}
							</Button>
						)}
						{/* DEF-PHONE-MSG：有效期与旧码失效提示，降低过期/旧码误输率 */}
						<p className="mt-1 text-[12px] text-hh-muted">
							{t("auth.login.codeValidityTips")}
						</p>
					</div>

					<Button
						className={cn(HH_BTN_PRIMARY, HH_BTN_LG)}
						type="submit"
						disabled={form.formState.isSubmitting}
					>
						{form.formState.isSubmitting && (
							<Loader2Icon className="mr-1 size-4 animate-spin" />
						)}
						{t("auth.login.verifyAndLogin")}
					</Button>
				</form>
			</Form>
		</div>
	);
}
