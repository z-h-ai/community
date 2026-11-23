"use client";

import { HH_BTN_DANGER_TEXT } from "@account/settings/components/huahuo-settings";
import { cn } from "@community/lib-shared/utils";
import {
	AlertTriangleIcon,
	BellIcon,
	LockIcon,
	SettingsIcon,
	ShieldIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

interface SettingsNavItem {
	label: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	danger?: boolean;
}

export function SettingsNav() {
	const t = useTranslations();
	const pathname = usePathname();

	const navItems: SettingsNavItem[] = [
		{
			label: t("settings.menu.account.general"),
			href: "/settings/general",
			icon: SettingsIcon,
		},
		{
			label: t("settings.menu.account.security"),
			href: "/settings/security",
			icon: LockIcon,
		},
		{
			label: t("settings.menu.account.privacy"),
			href: "/settings/privacy",
			icon: ShieldIcon,
		},
		{
			label: t("settings.menu.account.notifications"),
			href: "/settings/notifications",
			icon: BellIcon,
		},
		{
			label: t("settings.menu.account.dangerZone"),
			href: "/settings/danger-zone",
			icon: AlertTriangleIcon,
			danger: true,
		},
	];

	const isActive = (href: string) => pathname === href;

	return (
		<nav className="flex flex-col gap-1">
			{navItems.map((item) => (
				<NextLink
					key={item.href}
					href={item.href}
					className={cn(
						// 值表 §9.2 顶栏菜单项语言：36px 高、横 14px、圆角 10px、14px/600
						"flex h-9 items-center gap-3 rounded-[10px] px-3.5 text-sm font-semibold transition-[background,color] duration-150 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]",
						isActive(item.href)
							? // C-05：选中态 = ink 底白字（不是橙）
								"bg-hh-selected text-hh-white hover:bg-hh-ink-2"
							: cn(
									"text-hh-muted hover:bg-hh-fill hover:text-hh-ink",
									// §11.4 危险区：动作文字 orange-d，不引入红色
									item.danger && HH_BTN_DANGER_TEXT,
								),
					)}
				>
					<item.icon className="h-5 w-5 shrink-0" />
					{item.label}
				</NextLink>
			))}
		</nav>
	);
}

export function SettingsMobileNav() {
	const t = useTranslations();
	const pathname = usePathname();

	const navItems: SettingsNavItem[] = [
		{
			label: t("settings.menu.account.general", { default: "常规" }),
			href: "/settings/general",
			icon: SettingsIcon,
		},
		{
			label: t("settings.menu.account.security", { default: "安全" }),
			href: "/settings/security",
			icon: LockIcon,
		},
		{
			label: t("settings.menu.account.privacy", { default: "隐私" }),
			href: "/settings/privacy",
			icon: ShieldIcon,
		},
		{
			label: t("settings.menu.account.notifications", {
				default: "通知",
			}),
			href: "/settings/notifications",
			icon: BellIcon,
		},
		{
			label: t("settings.menu.account.dangerZone", {
				default: "危险",
			}),
			href: "/settings/danger-zone",
			icon: AlertTriangleIcon,
			danger: true,
		},
	];

	const isActive = (href: string) => pathname === href;

	return (
		// 值表 §10.4 `.pills` 容器语言：fill 底、圆角、gap 8px、横向滚动
		<div className="mb-4 flex w-full touch-manipulation gap-2 overflow-x-auto rounded-[16px] bg-hh-fill p-1 text-sm no-scrollbar">
			{navItems.map((item) => (
				<NextLink
					key={item.href}
					href={item.href}
					className={cn(
						// 值表 §10.4 `.pill`：32px、横 14px、13px/600、圆角 999
						"flex h-8 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-[background,color] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]",
						isActive(item.href)
							? "bg-hh-selected text-hh-white hover:bg-hh-ink-2"
							: cn(
									"text-hh-muted hover:bg-hh-surface hover:text-hh-ink",
									item.danger && HH_BTN_DANGER_TEXT,
								),
					)}
				>
					<item.icon className="h-4 w-4" />
					<span>{item.label}</span>
				</NextLink>
			))}
		</div>
	);
}
