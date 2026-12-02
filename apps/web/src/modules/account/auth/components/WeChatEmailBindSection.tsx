"use client";

import {
	type WeChatBindSuccess,
	bindWeChatPlaceholderByEmail,
} from "@community/lib-client/auth/wechat-bind-api";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Input } from "@community/ui/ui/input";
import { Loader2Icon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import {
	HH_BTN_GHOST,
	HH_FIELD_ERROR,
	HH_FIELD_LABEL,
	HH_INPUT,
} from "./huahuo-form";
import { weChatBindErrorText } from "./wechat-bind-errors";

/**
 * 微信首次登录 · 「用邮箱账号绑定」折叠表单（WX-LAUNCH-01）。
 *
 * 只用邮箱注册、没绑手机号的老用户，第一次扫码后没有可以验证的手机号。
 * 这里让他在当前（临时账号的）登录态下输入原账号的邮箱密码：服务端用原生
 * 邮箱登录校验后，把临时账号并入该邮箱账号。邮箱或密码留空时不发请求。
 */
export function WeChatEmailBindSection({
	onSuccess,
	onUnauthenticated,
}: {
	/** 服务端已完成绑定或合并（是否合并/是否有 mergeError 交给父组件统一处理） */
	onSuccess: (result?: WeChatBindSuccess) => void;
	/** 当前已不是微信临时账号的登录态（会话过期或在别处已完成绑定） */
	onUnauthenticated: () => void;
}) {
	const t = useTranslations();
	const [open, setOpen] = useState(false);
	const [email, setEmail] = useState("");
	const [password, setPassword] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [errorText, setErrorText] = useState<string | null>(null);

	if (!open) {
		return (
			<button
				type="button"
				onClick={() => setOpen(true)}
				className="text-[13px] font-semibold text-hh-muted underline-offset-4 hover:text-hh-ink hover:underline"
			>
				{t("auth.bindPhone.bindWithEmailToggle")}
			</button>
		);
	}

	const submit = async () => {
		if (submitting) {
			return;
		}
		const trimmedEmail = email.trim();
		if (!trimmedEmail || !password) {
			setErrorText(t("auth.bindPhone.errors.bindingFailed"));
			return;
		}
		setSubmitting(true);
		setErrorText(null);
		try {
			const result = await bindWeChatPlaceholderByEmail({
				email: trimmedEmail,
				password,
			});
			if ("error" in result) {
				if (result.error.code === "UNAUTHENTICATED") {
					onUnauthenticated();
					return;
				}
				if (result.error.code === "NOT_WECHAT_PLACEHOLDER") {
					// 登录态已经不是临时账号：对用户来说绑定已完成
					onSuccess();
					return;
				}
				const spec = weChatBindErrorText(result.error);
				setErrorText(
					spec.seconds !== undefined
						? t(spec.key, { seconds: spec.seconds })
						: t(spec.key),
				);
				return;
			}
			onSuccess(result.data);
		} finally {
			setSubmitting(false);
		}
	};

	return (
		<form
			noValidate
			onSubmit={(event) => {
				event.preventDefault();
				void submit();
			}}
			className="rounded-[14px] border border-hh-line bg-hh-bg p-4"
		>
			<div className="text-sm font-semibold text-hh-ink">
				{t("auth.bindPhone.bindWithEmailTitle")}
			</div>
			<div className="mt-3 space-y-3">
				<label className="block">
					<span className={HH_FIELD_LABEL}>
						{t("auth.login.email")}
					</span>
					<Input
						type="email"
						autoComplete="email"
						value={email}
						onChange={(event) => setEmail(event.target.value)}
						placeholder="name@example.com"
						className={cn(HH_INPUT, "mt-1.5")}
						aria-label={t("auth.login.email")}
					/>
				</label>
				<label className="block">
					<span className={HH_FIELD_LABEL}>
						{t("auth.signup.password")}
					</span>
					<Input
						type="password"
						autoComplete="current-password"
						value={password}
						onChange={(event) => setPassword(event.target.value)}
						className={cn(HH_INPUT, "mt-1.5")}
						aria-label={t("auth.signup.password")}
					/>
				</label>
			</div>
			{errorText && (
				<p className={cn(HH_FIELD_ERROR, "mt-3")} role="alert">
					{errorText}
				</p>
			)}
			<div className="mt-4 flex items-center gap-3">
				<Button
					type="button"
					className={cn(HH_BTN_GHOST, "h-10 px-4")}
					onClick={() => {
						setOpen(false);
						setErrorText(null);
					}}
					disabled={submitting}
				>
					{t("auth.bindPhone.backToModifyPhone")}
				</Button>
				<Button
					type="submit"
					className="h-10 flex-1 bg-hh-primary text-hh-white hover:bg-hh-primary/90"
					disabled={submitting}
				>
					{submitting && (
						<Loader2Icon className="mr-1 size-4 animate-spin" />
					)}
					{t("auth.bindPhone.bindWithEmailSubmit")}
				</Button>
			</div>
		</form>
	);
}
