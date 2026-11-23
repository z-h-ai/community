import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { EmailVerifiedClient } from "./email-verified-client";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function generateMetadata() {
	const t = await getTranslations();

	return {
		title: t("auth.emailVerified.title"),
	};
}

/**
 * P002 · 邮箱验证结果 · 工单 IMPL-R2-02
 *
 * 结果呈现（图标/眉题/标题/说明/动作）整体移交 EmailVerifiedClient，
 * 以便在 StatusState 同语言下统一渲染「失效回执 / 成功·已登录 / 成功·未登录」
 * 三分支；服务端只保留 metadata 与 Suspense 边界。原页内自带的
 * min-h-screen 居中容器移除——本页位于 auth 卡壳（AuthWrapper max-w-md
 * 卡片）内，双容器曾造成卡中卡；语义与数据流零改动。
 */
export default async function EmailVerifiedPage() {
	return (
		<Suspense
			fallback={
				<div className="flex min-h-[240px] items-center justify-center">
					<LoaderFallback />
				</div>
			}
		>
			<EmailVerifiedClient />
		</Suspense>
	);
}

function LoaderFallback() {
	return (
		<div className="flex items-center gap-2 text-sm text-hh-muted">
			<span className="size-4 animate-spin rounded-full border-2 border-hh-line border-t-hh-orange" />
			加载中…
		</div>
	);
}
