"use client";

import { useTheme } from "next-themes";
import { Toaster as Sonner } from "sonner";

type ToasterProps = React.ComponentProps<typeof Sonner>;

const Toaster = ({ ...props }: ToasterProps) => {
	const { theme = "system" } = useTheme();

	return (
		<Sonner
			theme={theme as ToasterProps["theme"]}
			className="toaster group"
			toastOptions={{
				classNames: {
					toast: "group toast !rounded-lg !font-sans group-[.toaster]:bg-card group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-md",
					description: "group-[.toast]:text-muted-foreground",
					actionButton:
						"group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
					cancelButton:
						"group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
					success: "!text-success",
					/*
					 * T-SHELL-V31-01 SH-1：destructive 橙化（值表 §11.4 危险语言）——
					 * toast error 文字 red 系（--destructive #dc2626）→ orange-d #B95E40，
					 * surface 底不变；不改组件 API 签名。
					 */
					error: "!text-hh-orange-d",
				},
				duration: 5000,
				closeButton: true,
			}}
			{...props}
		/>
	);
};

export { Toaster };
