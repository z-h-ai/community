"use client";

import { useFormErrors } from "@/hooks/form-errors";
import { useSafeRedirectTarget } from "@/hooks/use-safe-redirect-target";
import { useAuthErrorMessages } from "@account/auth/hooks/errors-messages";
import { OrganizationInvitationAlert } from "@account/organizations/components/OrganizationInvitationAlert";
import { config } from "@community/config";
import { authClient } from "@community/lib-client/auth/client";
import { AppErrorHandler } from "@community/lib-client/error/handler";
import { isPlaceholderInvitationEmail } from "@community/lib-shared/auth/invitations";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Checkbox } from "@community/ui/ui/checkbox";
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
import {
	AlertTriangleIcon,
	ArrowRightIcon,
	EyeIcon,
	EyeOffIcon,
	Loader2Icon,
	MailboxIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import type { ControllerRenderProps, SubmitHandler } from "react-hook-form";
import { useForm } from "react-hook-form";
import { withQuery } from "ufo";
import { z } from "zod/v4";
import {
	type OAuthProvider,
	WECHAT_LOGIN_ENABLED,
	oAuthProviders,
} from "../constants/oauth-providers";
import { SocialSigninButton } from "./SocialSigninButton";
import { HH_BTN_GHOST, HH_BTN_LG } from "./huahuo-form";

const formSchema = z.object({
	email: z.string().email(),
	password: z.string().min(1),
	name: z.string().min(1),
	acceptAgreements: z.boolean().refine((val) => val === true, {
		message:
			"You must accept the privacy policy and terms of service to continue",
	}),
});

type FormValues = z.infer<typeof formSchema>;

/**
 * 花火表单语言（工单 IMPL-R2-04 · P009）· 视觉真值同 P004/P008：
 * docs/design-system/rules/huahuo-derived-v1.md（下称「值表」）。
 * - 输入（§10.3 .input）：高 44px、圆角 14px、1px --line、底 --bg；
 *   focus 边 --orange + 环 rgba(217,119,87,.15)；错误态经 aria-invalid
 *   直写 Input 本体（FIX-R2-03 D1 接线模式）：边 --orange #D97757 +
 *   底 --orange-soft #FBEFE9，文案 --orange-d，零红色。
 * - 只读输入（§10.3 event.js:169）：底 --fill。
 * - 字段 label 13px/700；说明/消息 12–13px --muted/--orange-d。
 * - 提示条（§10.3 .notice）：圆角 14px；页级错误用值表 §1.2 唯一警示对
 *   --warn-bg/--warn-text，成功/信息用 --orange-soft/--orange-d。
 * - 主按钮（§10.1 .btn + §11.3 46px 宽 100% 推导值）：orange 胶囊白字、
 *   投影 --shadow-primary（hover .38）、disabled opacity .4、:active .97。
 * - 社交登录次操作（§10.1 .btn-ghost）复用已签收 HH_BTN_GHOST/HH_BTN_LG。
 * 认证边界（ISOLATE）：signUp.email、邀请 accept fetch、重定向与协议
 * 拦截逻辑零改动；本文件只动视觉类名与展示容器。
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
	"h-[46px] w-full rounded-full bg-none bg-hh-orange text-sm font-semibold text-hh-white shadow-hh-primary transition-[box-shadow,transform,opacity] duration-200 ease-hh hover:bg-hh-orange hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:shadow-[var(--hh-focus-ring)]";
const HH_GHOST_SM =
	"inline-flex h-8 items-center justify-center gap-1 rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh transition-[box-shadow,transform] duration-200 ease-hh outline-none hover:shadow-hh-lg active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40 disabled:shadow-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40";
const HH_CHECKBOX =
	"mt-0.5 size-4 rounded-[4px] border-hh-line aria-invalid:border-hh-orange data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";

export function SignupForm({ prefillEmail }: { prefillEmail?: string }) {
	const t = useTranslations();
	const router = useRouter();
	const { zodErrorMap } = useFormErrors();
	const { getAuthErrorMessage } = useAuthErrorMessages();
	const searchParams = useSearchParams();
	const normalizedPrefillEmail = prefillEmail?.trim() || undefined;
	const effectivePrefillEmail =
		normalizedPrefillEmail &&
		!isPlaceholderInvitationEmail(normalizedPrefillEmail)
			? normalizedPrefillEmail
			: undefined;

	const [showPassword, setShowPassword] = useState(false);
	const [emailAlreadyExistsError, setEmailAlreadyExistsError] =
		useState(false);
	const invitationId = searchParams.get("invitationId");
	const rawEmailParam = searchParams.get("email");
	const normalizedEmailParam = rawEmailParam?.trim() ?? undefined;
	const emailFromQuery =
		normalizedEmailParam &&
		!isPlaceholderInvitationEmail(normalizedEmailParam)
			? normalizedEmailParam
			: undefined;

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		values: {
			name: "",
			email: effectivePrefillEmail ?? emailFromQuery ?? "",
			password: "",
			acceptAgreements: false,
		},
	});

	const invitationOnlyMode = !config.auth.enableSignup && invitationId;

	// TEAM-QR-01 安全跟进：callbackURL 走统一读取口（站内白名单），URL 上的
	// redirectTo 不再原样交给 better-auth 做验证后回跳。invitationId 仍优先。
	const safeRedirectTarget = useSafeRedirectTarget({
		fallback: config.auth.redirectAfterSignIn,
	});
	const redirectPath = invitationId
		? `/orgs/organization-invitation/${invitationId}`
		: safeRedirectTarget;

	const onSubmit: SubmitHandler<FormValues> = async ({
		email,
		password,
		name,
		acceptAgreements,
	}) => {
		// 重置邮箱重复错误状态
		setEmailAlreadyExistsError(false);

		try {
			const { error, data } = await authClient.signUp.email({
				email,
				password,
				name,
				callbackURL: redirectPath,
			});

			if (error) {
				// Check if it's a rate limit error first
				const rateLimitError =
					AppErrorHandler.handleRateLimitError(error);
				if (rateLimitError) {
					AppErrorHandler.showErrorToast(rateLimitError);
					return;
				}

				throw error;
			}

			// 严格只在邀请模式中重定向，普通注册模式显示验证提示后不再重定向
			if (invitationOnlyMode && invitationId) {
				const response = await fetch(
					`/api/organizations/invitations/${invitationId}/accept`,
					{
						method: "POST",
						headers: {
							"Content-Type": "application/json",
						},
						credentials: "include",
					},
				);

				const acceptResult = await response.json().catch(() => ({}));

				if (!response.ok) {
					throw new Error(
						acceptResult.error || "接受组织邀请时出现问题",
					);
				}

				if (acceptResult.status === "needs_profile") {
					router.push(
						`/orgs/organization-invitation/${invitationId}/complete-profile`,
					);
					return;
				}

				if (acceptResult.organizationSlug) {
					router.push(`/orgs/${acceptResult.organizationSlug}`);
				} else {
					router.push(config.auth.redirectAfterSignIn);
				}
				return;
			}

			// 正常注册模式下，不执行重定向，让用户看到验证邮件已发送的提示
			// router.push(config.auth.redirectAfterSignIn);
		} catch (e) {
			if (e instanceof Error && e.message) {
				form.setError("root", { message: e.message });
				return;
			}

			const errorCode =
				e && typeof e === "object" && "code" in e
					? (e.code as string)
					: undefined;
			const errorMessage = getAuthErrorMessage(errorCode);

			form.setError("root", { message: errorMessage });

			// 如果是邮箱已存在的错误，显示额外的帮助信息
			if (
				errorCode === "USER_ALREADY_EXISTS" ||
				errorCode === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL"
			) {
				setEmailAlreadyExistsError(true);
			} else {
				setEmailAlreadyExistsError(false);
			}
		}
	};

	return (
		<div>
			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.signup.title")}
			</h1>
			<p className="mt-1.5 mb-6 text-sm text-hh-muted">
				{t("auth.signup.message")}
			</p>

			{form.formState.isSubmitSuccessful && !invitationOnlyMode ? (
				<div className={HH_NOTICE_OK} role="status">
					<MailboxIcon className="mt-0.5 size-4 shrink-0" />
					<div className="min-w-0 flex-1">
						<div className="font-semibold">
							{t("auth.signup.hints.verifyEmail")}
						</div>
						<p className="mt-1 opacity-80">
							{t("auth.signup.hints.checkEmailAndSignIn")}
						</p>
						<div className="mt-3">
							<Link
								href={withQuery(
									"/auth/login",
									Object.fromEntries(searchParams.entries()),
								)}
							>
								<Button type="button" className={HH_GHOST_SM}>
									{t("auth.signup.goToSignIn")}
									<ArrowRightIcon className="size-3.5" />
								</Button>
							</Link>
						</div>
					</div>
				</div>
			) : (
				<>
					{invitationId && (
						<OrganizationInvitationAlert className="mb-6" />
					)}

					<Form {...form}>
						<form
							/* DARK-R1-ACCOUNT T1：桌面（≥lg）字段两列平铺，短字段并排、
							    长字段/整行件 col-span-full；<lg 仍 flex 单列，零变化 */
							className="flex flex-col items-stretch gap-[18px] lg:grid lg:grid-cols-2 lg:gap-x-6"
							onSubmit={form.handleSubmit(onSubmit)}
						>
							{form.formState.isSubmitted &&
								form.formState.errors.root && (
									<div
										className={cn(
											HH_NOTICE_ERROR,
											"lg:col-span-full",
										)}
										role="alert"
									>
										<AlertTriangleIcon className="mt-0.5 size-4 shrink-0" />
										<div className="min-w-0 flex-1 font-medium">
											{form.formState.errors.root.message}
											{emailAlreadyExistsError && (
												<div className="mt-2 font-normal">
													<Link
														href={withQuery(
															"/auth/login",
															Object.fromEntries(
																searchParams.entries(),
															),
														)}
														className="font-semibold underline underline-offset-2 hover:no-underline"
													>
														{t(
															"auth.signup.goToSignIn",
														)}
													</Link>
												</div>
											)}
										</div>
									</div>
								)}

							<FormField
								control={form.control}
								name="name"
								render={({ field }) => (
									<FormItem className="gap-2">
										<FormLabel className={HH_LABEL}>
											{t("auth.signup.name")}
										</FormLabel>
										<FormControl>
											<Input
												{...field}
												className={HH_INPUT}
												autoComplete="name"
											/>
										</FormControl>
										<FormMessage className={HH_MESSAGE} />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="email"
								render={({ field }) => (
									<FormItem className="gap-2">
										<FormLabel className={HH_LABEL}>
											{t("auth.signup.email")}
										</FormLabel>
										<FormControl>
											<Input
												{...field}
												className={cn(
													HH_INPUT,
													// 值表 §10.3 只读输入：底 --fill
													effectivePrefillEmail &&
														"bg-hh-fill text-hh-muted",
												)}
												autoComplete="email"
												readOnly={
													!!effectivePrefillEmail
												}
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
									<FormItem className="gap-2 lg:col-span-full">
										<FormLabel className={HH_LABEL}>
											{t("auth.signup.password")}
										</FormLabel>
										<FormControl>
											<PasswordFieldControl
												field={field}
											/>
										</FormControl>
										<FormMessage className={HH_MESSAGE} />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="acceptAgreements"
								render={({ field }) => (
									<FormItem className="flex flex-row items-start gap-2.5 space-x-0 space-y-0 lg:col-span-full">
										<FormControl>
											<Checkbox
												checked={field.value}
												onCheckedChange={field.onChange}
												className={HH_CHECKBOX}
											/>
										</FormControl>
										<div className="space-y-1 leading-none">
											<FormLabel className="text-[13px] leading-[1.6] font-normal text-hh-ink">
												{t(
													"auth.signup.acceptAgreements.label",
												)}{" "}
												<Link
													href="/legal/privacy-policy"
													target="_blank"
													rel="noopener noreferrer"
													className="text-hh-orange-d underline underline-offset-2 hover:no-underline"
												>
													{t(
														"auth.signup.acceptAgreements.privacyPolicy",
													)}
												</Link>
												{t(
													"auth.signup.acceptAgreements.and",
												)}{" "}
												<Link
													href="/legal/terms"
													target="_blank"
													rel="noopener noreferrer"
													className="text-hh-orange-d underline underline-offset-2 hover:no-underline"
												>
													{t(
														"auth.signup.acceptAgreements.terms",
													)}
												</Link>
											</FormLabel>
											<FormMessage
												className={HH_MESSAGE}
											/>
										</div>
									</FormItem>
								)}
							/>

							<Button
								className={cn(HH_SUBMIT, "lg:col-span-full")}
								type="submit"
								disabled={form.formState.isSubmitting}
							>
								{form.formState.isSubmitting && (
									<Loader2Icon className="size-4 animate-spin" />
								)}
								{t("auth.signup.submit")}
							</Button>
						</form>
					</Form>

					{/* 2026-11-26：仅在有「启用中」的社交登录时渲染分隔线与社交区，
					    避免微信随 WECHAT_LOGIN_ENABLED 隐藏后残留空分隔线 */}
					{config.auth.enableSignup &&
						config.auth.enableSocialLogin &&
						Object.keys(oAuthProviders).some(
							(p) => p !== "wechat" || WECHAT_LOGIN_ENABLED,
						) && (
							<>
								<div className="relative my-6">
									<div className="h-px bg-hh-line" />
									<p className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-hh-surface px-3 text-[13px] whitespace-nowrap text-hh-muted">
										{t("auth.login.continueWith")}
									</p>
								</div>

								{(() => {
									const socialProviders =
										Object.keys(oAuthProviders);
									const agreementsAccepted =
										form.watch("acceptAgreements");

									// Separate WeChat and other social login providers
									// 微信随 WECHAT_LOGIN_ENABLED 隐藏（2026-11-26 暂不支持）
									const wechatProvider = WECHAT_LOGIN_ENABLED
										? socialProviders.find(
												(p) => p === "wechat",
											)
										: undefined;
									const otherProviders =
										socialProviders.filter(
											(p) => p !== "wechat",
										);

									// Other providers layout: single column for one item, two columns for multiple
									const gridCols =
										otherProviders.length <= 1
											? "grid-cols-1"
											: "grid-cols-1 sm:grid-cols-2";

									return (
										<div className="space-y-2">
											{/* Prompt user to agree to terms first */}
											{!agreementsAccepted && (
												<p className="text-center text-[13px] text-hh-muted">
													{t(
														"auth.signup.hints.acceptAgreements",
													)}
												</p>
											)}

											{/* WeChat login takes a separate row */}
											{wechatProvider && (
												<SocialSigninButton
													provider="wechat"
													className={cn(
														HH_BTN_GHOST,
														HH_BTN_LG,
														"justify-start gap-2 px-4",
													)}
													acceptedAgreements={
														agreementsAccepted
													}
												/>
											)}

											{/* Other social login providers */}
											{otherProviders.length > 0 && (
												<div
													className={`grid items-stretch gap-2 ${gridCols}`}
												>
													{otherProviders.map(
														(providerId) => (
															<SocialSigninButton
																key={providerId}
																provider={
																	providerId as OAuthProvider
																}
																className={cn(
																	HH_BTN_GHOST,
																	HH_BTN_LG,
																	"justify-start gap-2 px-4",
																)}
																acceptedAgreements={
																	agreementsAccepted
																}
															/>
														),
													)}
												</div>
											)}
										</div>
									);
								})()}
							</>
						)}
				</>
			)}

			<div className="mt-6 text-center text-sm">
				<span className="text-hh-muted">
					{t("auth.signup.alreadyHaveAccount")}{" "}
				</span>
				<Link
					href={withQuery(
						"/auth/login",
						Object.fromEntries(searchParams.entries()),
					)}
					className="font-bold text-hh-ink underline-offset-2 transition-colors duration-200 ease-hh hover:text-hh-orange-d hover:underline"
				>
					{t("auth.signup.signIn")}
					<ArrowRightIcon className="ml-1 inline size-4 align-middle" />
				</Link>
			</div>
		</div>
	);
}

/**
 * FIX-R2-03（QA-04 缺陷 D1）· aria-invalid 直落 <input> 本体。
 * 密码显隐按钮定位包了 div.relative，Radix Slot 的 aria-invalid 只落在
 * 包装层、共享 Input 的 aria-invalid:* 变体永不激活。与 P004
 * PasswordFieldControl 同构：用共享 form.tsx 导出的 useFormField 重建
 * id / aria-describedby / aria-invalid 接线；错误态取 HH_INPUT 的
 * 橙系（边 --orange #D97757、底 --orange-soft #FBEFE9），不引入红色。
 */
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
				autoComplete="new-password"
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
