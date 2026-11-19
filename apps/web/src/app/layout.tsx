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
import { config } from "@community/config";
import { cn } from "@community/lib-shared/utils";
import { VersionLogger } from "@community/ui/version-logger";

export const metadata: Metadata = {
	title: {
		absolute: config.appName,
		default: config.appName,
		template: `%s | ${config.appName}`,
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
