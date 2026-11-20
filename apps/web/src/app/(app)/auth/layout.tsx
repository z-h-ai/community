import { TabBar } from "@/modules/public/shared/components/TabBar";
import { SessionProvider } from "@shared/auth/components/SessionProvider";
import { AuthWrapper } from "@shared/components/AuthWrapper";
import type { PropsWithChildren } from "react";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export default function AuthLayout({ children }: PropsWithChildren) {
	return (
		<SessionProvider>
			<AuthWrapper>{children}</AuthWrapper>
			{/* T-SHELL-V31-04 SH-M1：TabBar 全页常驻——auth 段（(app) 无壳组）
			    此前无挂载点，登录页移动端补挂；providers（Providers/NextIntl/
			    SessionProvider）均已就位，固定悬浮不影响 AuthWrapper 卡壳布局。 */}
			<TabBar />
		</SessionProvider>
	);
}
