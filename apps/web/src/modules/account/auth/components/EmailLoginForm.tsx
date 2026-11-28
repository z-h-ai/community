"use client";

import { useRouter } from "@/hooks/router";
import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";
import { useAuthErrorMessages } from "@account/auth/hooks/errors-messages";
import { useSession } from "@account/auth/hooks/use-session";
import { sessionQueryKey } from "@account/auth/lib/api";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { AppErrorHandler } from "@community/lib-client/error/handler";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
	useFormField,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import {
	AlertTriangleIcon,
	ArrowLeftIcon,
	EyeIcon,
	EyeOffIcon,
	Loader2Icon,
	MailboxIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import type { ControllerRenderProps, SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { withQuery } from "ufo";
import { z } from "zod/v4";

const formSchema = z.object({
	email: z.string().email("请输入有效的邮箱地址"),
	password: z.string().min(1, "请输入密码"),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * 花火表单语言（工单 IMPL-R2-02 · P004）· 视觉真值
 * docs/design-system/rules/huahuo-derived-v1.md（下称「值表」）：
 * - 输入（§10.3 .input）：高 44px、左右 14px、圆角 14px、1px --line、底 --bg；
 *   focus 边 --orange + 环 rgba(217,119,87,.15) + 底 #fff；`.input.err` 边橙 +
 *   底 --orange-soft（经 FormControl aria-invalid 驱动，共享 Input 禁改）。
 * - 字段（§10.3 .field）：label 13px/700、下距 8px；辅助 small 12px --muted。
 * - 提示条（§10.3 .notice）：12px 16px、圆角 14px、13px；花火无红/绿语义 token
 *   （§1.2），错误用唯一警示对 --warn-bg/--warn-text，成功/信息用
 *   --orange-soft/--orange-d，不引入红色。
 * - 主按钮（§10.1 .btn + 46px 宽 100% 推导值）：orange 底白字 14px/600、
 *   胶囊、投影 --shadow-primary（hover .38）、disabled opacity .4、:active .97。
 * - 标题（§2.2 .h1）：30px/800/1.2/-.01em --ink；副文 14px --muted。
 * - 认证边界（ISOLATE）：本文件只动视觉类名与展示结构，useSession 重定向、
 *   authClient 提交、错误码分流、重新发送验证邮件逻辑零改动。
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
	"h-[46px] w-full rounded-full bg-none bg-hh-orange text-sm font-semibold text-hh-white shadow-hh-primary transition-[box-shadow,transform,opacity] duration-200 ease-hh hover:bg-hh-orange hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none outline-none focus-visible:shadow-[var(--hh-focus-ring)]";
const HH_GHOST_SM =
	"inline-flex h-8 items-center justify-center gap-1 rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-[box-shadow,transform] duration-200 ease-hh outline-none hover:shadow-hh-lg active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";

/**
 * FIX-R2-03（QA-04 缺陷 D1）· aria-invalid 直落 <input> 本体。
 * Radix Slot 只把 FormControl 的 id / aria-describedby / aria-invalid
 * 合并到直接 DOM 子元素；本页图标/显隐按钮定位包了 div.relative，
 * aria-invalid 落在包装层上，共享 Input 的 aria-invalid:* 变体永不激活
 * （失焦后边/底色回退 line/hh-bg）。与 P008 ResetPasswordField 同构：
 * 用共享 form.tsx 导出的 useFormField 重建同一套接线，把 id、
 * aria-describedby、aria-invalid 直写进 <Input>；视觉值仍取 HH_INPUT
 * 的橙系错误态（边 --orange #D97757、底 --orange-soft #FBEFE9），
 * 正常态零改动、不引入红色。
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

function PasswordFieldControl({
	field,
}: {
	field: ControllerRenderProps<FormValues, "password">;
}) {
	const [showPassword, setShowPassword] = useState(false);
	const { error, formItemId, formDescriptionId, formMessageId } =
		useFormField();

	return (
		<div className="relative">
			<Input
				id={formItemId}
				type={showPassword ? "text" : "password"}
				className={cn(HH_INPUT, "pr-11")}
				autoComplete="current-password"
				{...field}
				aria-describedby={
					!error
						? formDescriptionId
						: `${formDescriptionId} ${formMessageId}`
				}
				aria-invalid={!!error}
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
		</div>
	);
}

export function EmailLoginForm() {
	const t = useTranslations();
	const { getAuthErrorMessage } = useAuthErrorMessages();
	const router = useRouter();
	const queryClient = useQueryClient();
	const searchParams = useSearchParams();
	const { user, loaded: sessionLoaded } = useSession();

	const [isResendingVerification, setIsResendingVerification] =
		useState(false);
	const [verificationEmailSent, setVerificationEmailSent] = useState(false);
	const [emailNotVerifiedError, setEmailNotVerifiedError] = useState<{
		email: string;
	} | null>(null);

	const invitationId = searchParams.get("invitationId");
	const email = searchParams.get("email");
	const sendCardBack = searchParams.get("sendCardBack");
	const targetUser = searchParams.get("targetUser");

	// TEAM-QR-01 安全跟进：回跳目标走统一读取口（站内白名单），URL 上的 redirectTo
	// 不再直达 router.replace（登录后被带离本站）。invitationId 仍优先。
	const safeRedirectTarget = useSafeRedirectTarget({
		fallback: config.auth.redirectAfterSignIn,
	});
	const redirectPath = invitationId
		? `/orgs/organization-invitation/${invitationId}`
		: safeRedirectTarget;

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			email: email ?? "",
			password: "",
		},
	});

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

	// 当输入内容变化时清除验证邮件发送状态
	useEffect(() => {
		const subscription = form.watch(() => {
			setVerificationEmailSent(false);
		});
		return () => subscription.unsubscribe();
	}, [form]);

	const handleResendVerificationEmail = async (emailAddr: string) => {
		if (!emailAddr || !emailAddr.includes("@")) {
			form.setError("root", {
				message: "请输入有效的邮箱地址",
			});
			return;
		}

		setIsResendingVerification(true);
		setVerificationEmailSent(false);

		try {
			const { error } = await authClient.sendVerificationEmail({
				email: emailAddr,
			});

			if (error) {
				const rateLimitError =
					AppErrorHandler.handleRateLimitError(error);
				if (rateLimitError) {
					AppErrorHandler.showErrorToast(rateLimitError);
					return;
				}

				let friendlyMessage = "发送验证邮件失败";

				if (
					error.message?.toLowerCase().includes("rate limit") ||
					error.message
						?.toLowerCase()
						.includes("too many requests") ||
					error.message?.includes("请求过于频繁")
				) {
					friendlyMessage = "发送验证邮件过于频繁，请稍后再试";
				} else if (
					error.message?.toLowerCase().includes("user not found") ||
					error.message?.toLowerCase().includes("not found")
				) {
					friendlyMessage = "该邮箱地址尚未注册";
				} else if (error.message) {
					friendlyMessage = error.message;
				}

				form.setError("root", {
					message: friendlyMessage,
				});
			} else {
				setVerificationEmailSent(true);
				form.clearErrors("root");
				setEmailNotVerifiedError(null);
			}
		} catch (error: any) {
			form.setError("root", {
				message: error?.message || "发送验证邮件失败，请重试",
			});
		} finally {
			setIsResendingVerification(false);
		}
	};

	const onSubmit: SubmitHandler<FormValues> = async (values) => {
		setEmailNotVerifiedError(null);
		setVerificationEmailSent(false);
		form.clearErrors("root");

		try {
			const { data, error } = await authClient.signIn.email({
				email: values.email,
				password: values.password,
			});

			if (error) {
				const rateLimitError =
					AppErrorHandler.handleRateLimitError(error);
				if (rateLimitError) {
					AppErrorHandler.showErrorToast(rateLimitError);
					return;
				}

				let friendlyMessage: string;

				if (
					error.code === "INVALID_EMAIL_OR_PASSWORD" ||
					error.code === "INVALID_PASSWORD" ||
					error.code === "INVALID_CREDENTIALS" ||
					error.message?.toLowerCase().includes("invalid") ||
					error.message?.toLowerCase().includes("incorrect") ||
					error.message?.toLowerCase().includes("wrong")
				) {
					friendlyMessage = t(
						"auth.login.errors.emailUsernameOrPasswordIncorrect",
					);
				} else if (
					error.code === "USER_NOT_FOUND" ||
					error.code === "CREDENTIAL_ACCOUNT_NOT_FOUND" ||
					error.code === "ACCOUNT_NOT_FOUND" ||
					error.message?.toLowerCase().includes("not found") ||
					error.message?.toLowerCase().includes("does not exist")
				) {
					friendlyMessage = t("auth.login.errors.accountNotExist");
				} else if (
					error.code === "EMAIL_NOT_VERIFIED" ||
					error.message?.toLowerCase().includes("email") ||
					error.message?.toLowerCase().includes("验证") ||
					error.message?.toLowerCase().includes("verify")
				) {
					form.clearErrors("root");
					setEmailNotVerifiedError({ email: values.email });
					return;
				} else if (error.code === "SESSION_EXPIRED") {
					friendlyMessage = t("auth.login.errors.sessionExpired");
				} else if (
					error.message?.toLowerCase().includes("network") ||
					error.message?.toLowerCase().includes("fetch") ||
					error.message?.toLowerCase().includes("connection") ||
					(error as any)?.name === "NetworkError"
				) {
					friendlyMessage = t("auth.login.errors.networkError");
				} else if (
					error.message?.toLowerCase().includes("server") ||
					error.message?.toLowerCase().includes("internal") ||
					error.status >= 500
				) {
					friendlyMessage = t("auth.login.errors.serverError");
				} else {
					friendlyMessage = t("auth.login.errors.loginFailedGeneral");
				}

				form.setError("root", {
					message: friendlyMessage,
				});
				return;
			}

			if ((data as any).twoFactorRedirect) {
				router.replace(
					withQuery(
						"/auth/verify",
						Object.fromEntries(searchParams.entries()),
					),
				);
				return;
			}

			queryClient.invalidateQueries({
				queryKey: sessionQueryKey,
			});

			if (sendCardBack === "true" && targetUser) {
				const checkProfileAndRedirect = async () => {
					// T-ACCT-V5-01 缺口 C：这是「写后回读」判定——刚用
					// /api/profile/update 补完资料，普通 getSession 会命中
					// 300s cookie cache 读到旧值，把已补全的资料判成不完整，
					// 二次弹去 /me/edit。disableCookieCache 强制服务端回读
					// （与 SessionProvider reloadSession 同款用法）。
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
		} catch (e) {
			form.setError("root", {
				message: getAuthErrorMessage(
					e && typeof e === "object" && "code" in e
						? (e.code as string)
						: undefined,
				),
			});
		}
	};

	return (
		<div>
			<div className="mb-6">
				<Link
					href={`/auth/login${searchParams.toString() ? `?${searchParams.toString()}` : ""}`}
					className="inline-flex items-center gap-1.5 text-[13px] text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
				>
					<ArrowLeftIcon className="size-4" />
					{t("auth.login.backToLoginMethods")}
				</Link>
			</div>

			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.login.emailLogin")}
			</h1>
			<p className="mt-1.5 mb-6 text-sm text-hh-muted">
				{t("auth.login.emailLoginSubtitle")}
			</p>

			<Form {...form}>
				<form
					className="flex flex-col gap-[18px]"
					onSubmit={form.handleSubmit(onSubmit)}
				>
					{form.formState.isSubmitted &&
						form.formState.errors.root?.message && (
							<div className={HH_NOTICE_ERROR} role="alert">
								<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
								<div className="font-medium">
									{form.formState.errors.root.message}
								</div>
							</div>
						)}

					{verificationEmailSent && (
						<div className={HH_NOTICE_OK}>
							<MailboxIcon className="mt-0.5 size-4 shrink-0" />
							<div>
								<div className="font-semibold">
									验证邮件已发送！
								</div>
								<p className="mt-1 opacity-80">
									请检查您的邮箱（包括垃圾邮件文件夹），点击验证链接完成验证后即可登录。
								</p>
							</div>
						</div>
					)}

					{emailNotVerifiedError &&
						!form.formState.errors.root?.message && (
							<div className={HH_NOTICE_ERROR} role="alert">
								<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
								<div className="flex-1 space-y-2.5">
									<p>请先验证您的邮箱后再登录</p>
									<button
										type="button"
										onClick={() =>
											handleResendVerificationEmail(
												emailNotVerifiedError.email,
											)
										}
										disabled={isResendingVerification}
										className={cn(
											HH_GHOST_SM,
											"text-hh-warn-text",
										)}
									>
										{isResendingVerification ? (
											<>
												<Loader2Icon className="size-3 animate-spin" />
												发送中...
											</>
										) : (
											<>
												<MailboxIcon className="size-3" />
												重新发送验证邮件
											</>
										)}
									</button>
								</div>
							</div>
						)}

					<FormField
						control={form.control}
						name="email"
						render={({ field }) => (
							<FormItem className="gap-2">
								<FormLabel className={HH_LABEL}>
									{t("auth.login.email")}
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

					<FormField
						control={form.control}
						name="password"
						render={({ field }) => (
							<FormItem className="gap-2">
								<div className="flex items-baseline justify-between gap-4">
									<FormLabel className={HH_LABEL}>
										{t("auth.signup.password")}
									</FormLabel>
									<Link
										href="/auth/forgot-password"
										className="text-xs text-hh-muted underline-offset-2 transition-colors duration-200 ease-hh hover:text-hh-orange-d hover:underline"
									>
										{t("auth.login.forgotPassword")}
									</Link>
								</div>
								<FormControl>
									<PasswordFieldControl field={field} />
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
						{t("auth.login.submit")}
					</Button>
				</form>
			</Form>

			{config.auth.enableSignup && (
				<div className="mt-6 text-center text-sm">
					<span className="text-hh-muted">
						{t("auth.login.dontHaveAnAccount")}{" "}
					</span>
					<Link
						href={withQuery(
							"/auth/signup",
							Object.fromEntries(searchParams.entries()),
						)}
						className="font-bold text-hh-ink underline-offset-2 hover:underline"
					>
						{t("auth.login.createAnAccount")}
					</Link>
				</div>
			)}
		</div>
	);
}
