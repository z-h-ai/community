import type { Metadata, Viewport } from "next";
import type { PropsWithChildren } from "react";
import localFont from "next/font/local";
import "./globals.css";
import "cropperjs/dist/cropper.css";
import { config } from "@community/config";
import { cn } from "@community/lib-shared/utils";
import { VersionLogger } from "@community/ui/version-logger";

// 花火设计语言：自托管 Manrope 可变字体（200–800，同 huahuo-site/assets/Manrope.ttf），
// 中文走 PingFang/Noto 系统栈；避免构建期依赖 Google Fonts
const manrope = localFont({
	src: "../fonts/Manrope.ttf",
	display: "swap",
	variable: "--font-manrope",
});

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
			className={cn(manrope.variable, "antialiased font-sans")}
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
