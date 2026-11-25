import type { Metadata, Viewport } from "next";
import type { PropsWithChildren } from "react";
import "./globals.css";
import "cropperjs/dist/cropper.css";
/*
 * 等宽字体本地化（工单 IMPL-S-03）：@fontsource/jetbrains-mono 本地 woff2，
 * 替代 next/font/google（离线环境 fonts.googleapis.com 不可致 build FAIL）。
 * 字重按真实使用处确认：400 默认 / 500 medium（chart.tsx:260）/
 * 600 semibold（sidebar.tsx:431、TaskDetail.tsx:450）/ 700 bold（多处）。
 */
import "@fontsource/jetbrains-mono/400.css";
import "@fontsource/jetbrains-mono/500.css";
import "@fontsource/jetbrains-mono/600.css";
import "@fontsource/jetbrains-mono/700.css";
import { APP_NAME, SITE_URL } from "@/lib/brand";
import { cn } from "@community/lib-shared/utils";
import { VersionLogger } from "@community/ui/version-logger";

export const metadata: Metadata = {
	// SEOS-1（T-SHELL-V32-04）：metadataBase 全局基座——og:image/twitter:image 等相对
	// URL 的解析基准。缺失时 Next 回落 localhost，公网分享卡片图必裂。
	metadataBase: new URL(SITE_URL),
	// SEOS-2：品牌词花火化（原 config.appName="智回"，packages 禁改故 apps/web 侧 env 化）
	title: {
		absolute: APP_NAME,
		default: APP_NAME,
		template: `%s | ${APP_NAME}`,
	},
	// SEOS-3：canonical root 基座——"./" 以 metadataBase 解析为当前路径绝对 URL，
	// 使无显式 canonical 的页面也输出与实际路径一致的 canonical（详情页显式 canonical
	// 由 PUBLIC 域负责）。
	alternates: {
		canonical: "./",
	},
	// SEOS-2：og:url 去 z-h-ai.com 硬编码，env 基座
	openGraph: {
		url: SITE_URL,
		siteName: APP_NAME,
	},
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	maximumScale: 1,
	userScalable: false,
};

export default function RootLayout({ children }: PropsWithChildren) {
	return (
		<html
			lang="zh"
			suppressHydrationWarning
			className={cn("antialiased font-sans")}
		>
			<body
				className={cn("min-h-screen bg-background text-foreground")}
				suppressHydrationWarning
			>
				<VersionLogger />
				{children}
			</body>
		</html>
	);
}
