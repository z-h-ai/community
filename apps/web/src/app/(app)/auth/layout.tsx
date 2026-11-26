import { TabBar } from "@/modules/public/shared/components/TabBar";
import { AuthSplitShell } from "@account/auth/components/auth-split-shell";
import { SessionProvider } from "@shared/auth/components/SessionProvider";
import { AuthWrapper } from "@shared/components/AuthWrapper";
import type { PropsWithChildren } from "react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

/**
 * DARK-R1-ACCOUNT · T1：auth 段桌面「品牌区 + 表单区」分栏。
 * contentClass 仅桌面生效（twMerge 后置合并压掉壳的 lg:p-8）：
 * - lg:max-w-5xl：卡片 382–430px 窄条 → 1024px 双栏（<lg 仍 max-w-md）
 * - lg:p-0：卡片内距移交分栏壳两栏自管（<lg 仍 p-6）
 * - lg:overflow-hidden：品牌区底色裁进 24px 圆角
 * <lg 视觉零变化；共享 AuthWrapper 本体零改动。
 */
export default function AuthLayout({ children }: PropsWithChildren) {
	return (
		<SessionProvider>
			<AuthWrapper contentClass="lg:max-w-5xl lg:p-0 lg:overflow-hidden">
				<AuthSplitShell>{children}</AuthSplitShell>
			</AuthWrapper>
			{/* T-SHELL-V31-04 SH-M1：TabBar 全页常驻——auth 段（(app) 无壳组）
			    此前无挂载点，登录页移动端补挂；providers（Providers/NextIntl/
			    SessionProvider）均已就位，固定悬浮不影响 AuthWrapper 卡壳布局。 */}
			<TabBar />
		</SessionProvider>
	);
}
