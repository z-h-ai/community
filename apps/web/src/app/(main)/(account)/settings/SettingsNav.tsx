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
		// 值表 §10.4 `.pills` 容器语言：fill 底、圆角、gap 6px；flex-wrap 兜底
		// （AC-D3：390 视口 5 项全量可见、零横向滚动，原 overflow-x-auto 会把
		// 「通知设置/危险区域」藏出视口且 no-scrollbar 无可达线索）
		<div className="mb-4 flex w-full flex-wrap touch-manipulation gap-1.5 rounded-[16px] bg-hh-fill p-1 text-sm">
			{navItems.map((item) => (
				<NextLink
					key={item.href}
					href={item.href}
					className={cn(
						// 值表 §10.4 `.pill`：32px、横 10px、13px/600、圆角 999
						//（<sm 隐图标 + 收窄横距，5 项 390 单行放得下；sm–lg 空间富余照常出图标）
						"flex h-8 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-[13px] font-semibold whitespace-nowrap transition-[background,color] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]",
						isActive(item.href)
							? "bg-hh-selected text-hh-white hover:bg-hh-ink-2"
							: cn(
									"text-hh-muted hover:bg-hh-surface hover:text-hh-ink",
									item.danger && HH_BTN_DANGER_TEXT,
								),
					)}
				>
					<item.icon className="hidden h-4 w-4 shrink-0 sm:block" />
					<span>{item.label}</span>
				</NextLink>
			))}
		</div>
	);
}
