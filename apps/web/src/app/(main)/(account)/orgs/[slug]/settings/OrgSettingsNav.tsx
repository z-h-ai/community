"use client";

import { HH_BTN_DANGER_TEXT } from "@account/organizations/components/huahuo-org-settings";
import { cn } from "@community/lib-shared/utils";
import {
	AlertTriangleIcon,
	BarChart3Icon,
	CalendarDaysIcon,
	FolderOpenIcon,
	MailIcon,
	SettingsIcon,
	UsersIcon,
} from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

interface OrgSettingsNavItem {
	label: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	danger?: boolean;
}

function getNavItems(slug: string): OrgSettingsNavItem[] {
	return [
		{
			label: "常规",
			href: `/orgs/${slug}/settings/general`,
			icon: SettingsIcon,
		},
		{
			label: "成员管理",
			href: `/orgs/${slug}/settings/members`,
			icon: UsersIcon,
		},
		{
			label: "活动管理",
			href: `/orgs/${slug}/settings/events`,
			icon: CalendarDaysIcon,
		},
		{
			label: "贡献管理",
			href: `/orgs/${slug}/settings/contributions`,
			icon: FolderOpenIcon,
		},
		{
			label: "数据分析",
			href: `/orgs/${slug}/settings/analytics`,
			icon: BarChart3Icon,
		},
		{
			// DEF-ORG-005（B3）：emails 三子页入口补全，孤儿页 campaigns/analytics 可达
			label: "邮件",
			href: `/orgs/${slug}/settings/emails/dashboard`,
			icon: MailIcon,
		},
		{
			label: "邮件活动",
			href: `/orgs/${slug}/settings/emails/campaigns`,
			icon: MailIcon,
		},
		{
			label: "邮件分析",
			href: `/orgs/${slug}/settings/emails/analytics`,
			icon: BarChart3Icon,
		},
		{
			// DEF-ORG-007（B4）：组织周报入口——weekly-report data/send
			// 两端点此前全站零调用方，本页为唯一消费面
			label: "组织周报",
			href: `/orgs/${slug}/settings/emails/weekly-report`,
			icon: MailIcon,
		},
		{
			label: "危险操作",
			href: `/orgs/${slug}/settings/danger-zone`,
			icon: AlertTriangleIcon,
			danger: true,
		},
	];
}

export function OrgSettingsNav({ slug }: { slug: string }) {
	const pathname = usePathname();
	const navItems = getNavItems(slug);

	const isActive = (href: string) =>
		pathname === href || pathname.startsWith(`${href}/`);

	return (
		// 值表 §9.2 顶栏菜单项语言：36px 高、横 14px、圆角 10px、14px/600
		<nav className="flex flex-col gap-1">
			{navItems.map((item) => (
				<NextLink
					key={item.href}
					href={item.href}
					className={cn(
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

export function OrgSettingsMobileNav({ slug }: { slug: string }) {
	const pathname = usePathname();
	const navItems = getNavItems(slug);

	const isActive = (href: string) =>
		pathname === href || pathname.startsWith(`${href}/`);

	return (
		// 值表 §10.4 `.pills` 容器语言：fill 底、圆角 16px、gap 6px；flex-wrap 兜底
		// （D-ORG-05：本导航 10 项，overflow-x-auto 单行滚动会把尾部 pill 截断出视口
		// 且 no-scrollbar 无可达线索；换行平铺后任何视口全量可见、零横向滚动。
		// 手法同 ACCOUNT 域 0adab63 先例）
		<div className="mb-4 flex w-full flex-wrap touch-manipulation gap-1.5 rounded-[16px] bg-hh-fill p-1 text-sm">
			{navItems.map((item) => (
				<NextLink
					key={item.href}
					href={item.href}
					className={cn(
						// 值表 §10.4 `.pill`：32px、横 10px、13px/600、圆角 999
						//（<sm 隐图标 + 收窄横距换空间；sm–lg 空间富余照常出图标）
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
