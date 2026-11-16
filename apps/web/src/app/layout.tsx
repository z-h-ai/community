import type { Metadata, Viewport } from "next";
import type { PropsWithChildren } from "react";
import { JetBrains_Mono, Manrope } from "next/font/google";
import "./globals.css";
import "cropperjs/dist/cropper.css";
import { config } from "@community/config";
import { cn } from "@community/lib-shared/utils";
import { VersionLogger } from "@community/ui/version-logger";

// 花火设计语言：Manrope 可变字重（200–800）承担西文/数字/标题，中文走 PingFang/Noto 系统栈
const manrope = Manrope({
	subsets: ["latin"],
	display: "swap",
	variable: "--font-manrope",
});

const jetBrainsMono = JetBrains_Mono({
	subsets: ["latin"],
	display: "swap",
	variable: "--font-jetbrains-mono",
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
			className={cn(
				manrope.variable,
				jetBrainsMono.variable,
				"antialiased font-sans",
			)}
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
