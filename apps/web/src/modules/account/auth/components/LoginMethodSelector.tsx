"use client";

import { useRouter } from "@/hooks/router";
import { OrganizationInvitationAlert } from "@account/organizations/components/OrganizationInvitationAlert";
import { config } from "@community/config";
import { hasWeChatOAuthError } from "@community/lib-client/auth/wechat-oauth-requests";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Checkbox } from "@community/ui/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import {
	Form,
	FormControl,
	FormField,
	FormItem,
	FormLabel,
} from "@community/ui/ui/form";
import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangleIcon, MailIcon, PhoneIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { useForm } from "react-hook-form";
import { withQuery } from "ufo";
import { z } from "zod/v4";
import {
	type OAuthProvider,
	WECHAT_LOGIN_ENABLED,
	oAuthProviders,
} from "../constants/oauth-providers";
import { SocialSigninButton } from "./SocialSigninButton";
import {
	HH_BTN_GHOST,
	HH_BTN_LG,
	HH_BTN_PRIMARY,
	HhNotice,
} from "./huahuo-form";
import { MobileLoginHomeButton } from "./mobile-login-home-button";

const formSchema = z.object({
	acceptAgreements: z.boolean().optional(),
});

type FormValues = z.infer<typeof formSchema>;

export function LoginMethodSelector() {
	const t = useTranslations();
	const router = useRouter();
	const searchParams = useSearchParams();

	const [agreementDialogOpen, setAgreementDialogOpen] = useState(false);
	const [agreementDialogMeta, setAgreementDialogMeta] = useState<{
		providerName?: string;
	} | null>(null);

	type AgreementAction = () => Promise<unknown>;
	const pendingAgreementActionRef = useRef<AgreementAction | null>(null);

	const invitationId = searchParams.get("invitationId");

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			acceptAgreements: false,
		},
	});

	const agreementsAccepted = form.watch("acceptAgreements");

	const getAgreementProviderName = (provider: OAuthProvider) => {
		if (provider === "wechat") {
			return t("auth.login.wechatLogin");
		}
		return provider;
	};

	const handleSocialAgreementRequired = ({
		provider,
		trigger,
	}: {
		provider: OAuthProvider;
		trigger: AgreementAction;
	}) => {
		void ensureAgreementsBefore(trigger, {
			providerName: getAgreementProviderName(provider),
		});
	};

	const requestAgreement = (
		action: AgreementAction,
		meta?: { providerName?: string },
	) => {
		pendingAgreementActionRef.current = action;
		setAgreementDialogMeta(meta ?? null);
		setAgreementDialogOpen(true);
	};

	const ensureAgreementsBefore = async (
		action: AgreementAction,
		meta?: { providerName?: string },
	) => {
		if (form.getValues("acceptAgreements")) {
			await action();
			return true;
		}

		requestAgreement(action, meta);
		return false;
	};

	const handleAgreementConfirm = async () => {
		form.setValue("acceptAgreements", true);
		setAgreementDialogOpen(false);
		const action = pendingAgreementActionRef.current;
		pendingAgreementActionRef.current = null;
		setAgreementDialogMeta(null);
		if (action) {
			await action();
		}
	};

	const handleAgreementCancel = () => {
		setAgreementDialogOpen(false);
		pendingAgreementActionRef.current = null;
		setAgreementDialogMeta(null);
	};

	const handlePhoneLogin = async () => {
		const queryString = searchParams.toString();
		router.push(`/auth/login/phone${queryString ? `?${queryString}` : ""}`);
	};

	const handleEmailLogin = async () => {
		const queryString = searchParams.toString();
		router.push(`/auth/login/email${queryString ? `?${queryString}` : ""}`);
	};

	const agreementDialogTitle = t("auth.agreementDialog.defaultTitle");
	const agreementDialogDescription = t("auth.agreementDialog.description");

	// WX-AUTH-01：微信 OAuth 失败回站（errorCallbackURL = /auth/login?error=wechat）。
	// better-auth 回调出错时还会在 URL 上追加一个 &error=<库内错误码>，所以按
	// 「出现过 error=wechat」判定，而不是读单个 error 值。
	const oauthSignInFailed = hasWeChatOAuthError(searchParams);

	return (
		<div>
			<MobileLoginHomeButton />

			{/* 值表 §2.2 .h1：30px/800/1.2/-.01em（AC-01，与已迁移四页同值） */}
			<h1 className="font-brand text-[30px] leading-[1.2] font-extrabold tracking-[-0.01em] text-hh-ink">
				{t("auth.login.title")}
			</h1>
			<p className="mt-1.5 mb-5 text-[13px] text-hh-muted">
				{t("auth.login.subtitle")}
			</p>

			{oauthSignInFailed && (
				<HhNotice
					icon={<AlertTriangleIcon className="size-4" />}
					className="mb-5"
				>
					<span className="font-medium">
						{t("auth.login.wechatLoginFailed")}
					</span>
				</HhNotice>
			)}

			{invitationId && <OrganizationInvitationAlert className="mb-6" />}

			<Form {...form}>
				<div className="space-y-3">
					{/* 微信登录(2026-11-26 起随 WECHAT_LOGIN_ENABLED 隐藏,暂不支持) */}
					{config.auth.enableSocialLogin &&
						oAuthProviders.wechat &&
						WECHAT_LOGIN_ENABLED && (
							<SocialSigninButton
								provider="wechat"
								className={cn(
									HH_BTN_GHOST,
									HH_BTN_LG,
									"justify-center gap-2 px-4",
								)}
								acceptedAgreements={agreementsAccepted}
								onAgreementRequired={
									handleSocialAgreementRequired
								}
							/>
						)}

					{/* 手机号登录 */}
					{config.auth.enablePhoneLogin && (
						<Button
							type="button"
							variant="ghost"
							className={cn(
								HH_BTN_GHOST,
								HH_BTN_LG,
								"justify-center px-4",
							)}
							onClick={() => {
								void ensureAgreementsBefore(handlePhoneLogin);
							}}
						>
							<PhoneIcon className="size-5 text-hh-orange" />
							{t("auth.login.phoneLogin")}
						</Button>
					)}

					{/* 邮箱登录 */}
					{config.auth.enablePasswordLogin && (
						<Button
							type="button"
							variant="ghost"
							className={cn(
								HH_BTN_GHOST,
								HH_BTN_LG,
								"justify-center px-4",
							)}
							onClick={() => {
								void ensureAgreementsBefore(handleEmailLogin);
							}}
						>
							<MailIcon className="size-5 text-hh-orange" />
							{t("auth.login.emailLogin")}
						</Button>
					)}

					{/* 协议勾选 */}
					<FormField
						control={form.control}
						name="acceptAgreements"
						render={({ field }) => (
							<FormItem className="flex flex-row items-start space-x-2.5 space-y-0 pt-2">
								<FormControl>
									<Checkbox
										checked={!!field.value}
										onCheckedChange={(checked) =>
											field.onChange(checked === true)
										}
										className="mt-0.5 size-4 rounded-[4px] border-hh-line data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white"
									/>
								</FormControl>
								<div className="space-y-1 leading-none text-left">
									<FormLabel className="text-[13px] font-normal leading-[1.6] text-hh-ink">
										{t("auth.login.acceptAgreements.label")}{" "}
										<Link
											href="/legal/privacy-policy"
											target="_blank"
											rel="noopener noreferrer"
											className="text-hh-orange-d underline hover:no-underline"
										>
											{t(
												"auth.login.acceptAgreements.privacyPolicy",
											)}
										</Link>
										{t("auth.login.acceptAgreements.and")}{" "}
										<Link
											href="/legal/terms"
											target="_blank"
											rel="noopener noreferrer"
											className="text-hh-orange-d underline hover:no-underline"
										>
											{t(
												"auth.login.acceptAgreements.terms",
											)}
										</Link>
									</FormLabel>
								</div>
							</FormItem>
						)}
					/>
				</div>
			</Form>

			{/* 注册链接 */}
			{config.auth.enableSignup && (
				<div className="mt-6 text-center text-[13px]">
					<span className="text-hh-muted">
						{t("auth.login.dontHaveAnAccount")}{" "}
					</span>
					<Link
						href={withQuery(
							"/auth/signup",
							Object.fromEntries(searchParams.entries()),
						)}
						className="text-sm font-semibold text-hh-ink hover:underline"
					>
						{t("auth.login.createAnAccount")}
					</Link>
				</div>
			)}

			{/* 协议确认对话框 */}
			<Dialog
				open={agreementDialogOpen}
				onOpenChange={(open) => {
					if (!open) {
						handleAgreementCancel();
					} else {
						setAgreementDialogOpen(true);
					}
				}}
			>
				{/* MODAL-FIT-R1 D2：确认/提示档 sm:max-w-md（DialogContent 纯确认框
					也显式声明宽度，不依赖共享默认值） */}
				<DialogContent className="sm:max-w-md">
					<DialogHeader>
						<DialogTitle>{agreementDialogTitle}</DialogTitle>
						<DialogDescription>
							{agreementDialogDescription}{" "}
							<Link
								href="/legal/privacy-policy"
								target="_blank"
								rel="noopener noreferrer"
								className="text-primary underline hover:no-underline"
							>
								{t("auth.login.acceptAgreements.privacyPolicy")}
							</Link>
							{t("auth.login.acceptAgreements.and")}{" "}
							<Link
								href="/legal/terms"
								target="_blank"
								rel="noopener noreferrer"
								className="text-primary underline hover:no-underline"
							>
								{t("auth.login.acceptAgreements.terms")}
							</Link>
						</DialogDescription>
					</DialogHeader>
					<DialogFooter className="gap-2">
						<Button
							variant="ghost"
							onClick={handleAgreementCancel}
							className={HH_BTN_GHOST}
						>
							{t("auth.agreementDialog.cancel")}
						</Button>
						<Button
							onClick={handleAgreementConfirm}
							className={HH_BTN_PRIMARY}
						>
							{t("auth.agreementDialog.confirm")}
						</Button>
					</DialogFooter>
				</DialogContent>
			</Dialog>
		</div>
	);
}
