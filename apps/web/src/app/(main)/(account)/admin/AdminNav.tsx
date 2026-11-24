"use client";

import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { cn } from "@community/lib-shared/utils";
import { useOptionalSession } from "@shared/auth/hooks/use-session";
import {
	AwardIcon,
	BadgeCheckIcon,
	BugIcon,
	Building2Icon,
	CalendarDaysIcon,
	ClipboardCheckIcon,
	ClipboardListIcon,
	FileTextIcon,
	FolderOpenIcon,
	LayoutDashboardIcon,
	MailIcon,
	MessageSquareIcon,
	SettingsIcon,
	StarIcon,
	UserCogIcon,
	UsersIcon,
} from "lucide-react";
import NextLink from "next/link";
import { usePathname } from "next/navigation";

/**
 * admin 导航（花火形态）· 工单 IMPL-R2-13 本单唯一所有（B23/B24 只消费）。
 *
 * 导航分组/去向数据零改动（业务行为红线）；仅视觉迁移：
 * - 桌面（值表 §9.2 顶栏项语言 + C-05）：项高 36px、横 14px、圆角 10px、14px/600；
 *   hover = 橙系（orange-soft 底 + orange-d 字）；当前项 = ink 底白字（selected≠primary）。
 * - 分组标题（值表 §2.2 .kicker 卡内降档）：12px/700/.14em/uppercase/muted。
 * - 移动（值表 §1.3/§9.3 .tabbar a.on 语言）：容器 surface + --shadow-lg 圆角 24；
 *   项圆角 16px；选中 = 字/图标 var(--orange) + 底 var(--orange-soft)（与桌面 ink 语言不同）。
 * 花火浅色单主题（FND-05）：dark: 变体退出。
 *
 * FE-2（工单 T-ADMIN-V31-01 HD-6b）：移除「等级申请」(/admin/level-applications)
 * 与「客服」(/admin/customer-service) 两死链项（路由无 page.tsx）；据此清理
 * 仅被客服项引用的 HeadphonesIcon import（FileTextIcon 仍被「模板」项使用）。
 * 「邮件」项指向 /admin/emails，FE-1 入口页落地后可用。
 *
 * AD-03（工单 T-ADMIN-RUNTIME-01 票C）：新增「组织申请」/admin/applications 项
 * （桌面内容管理组紧邻「组织」；移动横滑紧邻「组织」——AdminMobileNav 与 AdminNav
 * 同在本文件定义，仓库无独立 AdminMobileNav.tsx），带 permission 字段按
 * hasPermission(user, MANAGE_ORGANIZATIONS) 过滤（仅 super_admin 可见，
 * hasPermission 对匿名/无 role 返回 false）；其余项不带 permission，行为零变化。
 */

interface AdminNavItem {
	label: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	/** 可见权限；缺省 = 所有 admin 可见（既有项零改动） */
	permission?: AdminPermission;
}

interface AdminNavGroup {
	label: string;
	items: AdminNavItem[];
}

export function AdminNav() {
	const pathname = usePathname();
	const { user } = useOptionalSession();

	const groups: AdminNavGroup[] = [
		{
			label: "概览",
			items: [
				{
					label: "仪表盘",
					href: "/admin/dashboard",
					icon: LayoutDashboardIcon,
				},
			],
		},
		{
			label: "内容管理",
			items: [
				{
					label: "活动",
					href: "/admin/events",
					icon: CalendarDaysIcon,
				},
				{
					label: "作品",
					href: "/admin/projects",
					icon: FolderOpenIcon,
				},
				{
					label: "组织",
					href: "/admin/organizations",
					icon: Building2Icon,
				},
				{
					// AD-03（工单 T-ADMIN-RUNTIME-01 票C）：平台级组织申请审批入口。
					// MANAGE_ORGANIZATIONS 仅 super_admin 持有（operation_admin 只有
					// VIEW_ORGANIZATIONS），与 /admin/applications 页面权限门同口径。
					label: "组织申请",
					href: "/admin/applications",
					icon: ClipboardCheckIcon,
					permission: AdminPermission.MANAGE_ORGANIZATIONS,
				},
				{
					// AD-07（工单 T-ADMIN-IMPL-03，断点 D-2/D-9）：任务管理读/写端点
					//（/api/tasks/admin 等）要求 MANAGE_SYSTEM，仅 super_admin 持有
					//（operation_admin 无）。页面已加同权限门，nav 项同步过滤，
					// operation_admin 不再点进死页；super_admin（含 legacy 'admin'
					// 全集映射）视图零变化。
					label: "任务",
					href: "/admin/tasks",
					icon: ClipboardListIcon,
					permission: AdminPermission.MANAGE_SYSTEM,
				},
				{
					label: "评论",
					href: "/admin/comments",
					icon: MessageSquareIcon,
				},
			],
		},
		{
			label: "用户管理",
			items: [
				{ label: "用户", href: "/admin/users", icon: UsersIcon },
				{ label: "徽章", href: "/admin/badges", icon: BadgeCheckIcon },
				{ label: "证书", href: "/admin/certificates", icon: AwardIcon },
				{ label: "贡献", href: "/admin/contributions", icon: StarIcon },
				{
					label: "职能角色",
					href: "/admin/functional-roles",
					icon: UserCogIcon,
				},
				{
					label: "志愿者角色",
					href: "/admin/volunteer-roles",
					icon: UsersIcon,
				},
			],
		},
		{
			label: "系统",
			items: [
				{ label: "邮件", href: "/admin/emails", icon: MailIcon },
				{ label: "模板", href: "/admin/templates", icon: FileTextIcon },
				{ label: "配置", href: "/admin/config", icon: SettingsIcon },
				{ label: "调试", href: "/admin/debug", icon: BugIcon },
			],
		},
	];

	const isActive = (href: string) =>
		pathname === href || pathname.startsWith(`${href}/`);

	return (
		<nav className="space-y-5">
			{groups.map((group) => {
				const visibleItems = group.items.filter(
					(item) =>
						!item.permission ||
						hasPermission(user, item.permission),
				);

				if (visibleItems.length === 0) {
					return null;
				}

				return (
					<div key={group.label}>
						<div className="mb-2 flex items-center gap-3 px-2">
							<h3 className="font-brand text-xs font-bold tracking-[0.14em] uppercase text-hh-muted">
								{group.label}
							</h3>
						</div>
						<div className="space-y-1">
							{visibleItems.map((item) => (
								<NextLink
									key={item.href}
									href={item.href}
									className={cn(
										"flex h-9 items-center gap-3 rounded-[10px] px-3.5 text-sm font-semibold transition-[background,color] duration-150 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]",
										isActive(item.href)
											? "bg-hh-selected text-hh-white"
											: "text-hh-muted hover:bg-hh-orange-soft hover:text-hh-orange-d",
									)}
								>
									<item.icon className="h-4 w-4 shrink-0" />
									{item.label}
								</NextLink>
							))}
						</div>
					</div>
				);
			})}
		</nav>
	);
}

export function AdminMobileNav() {
	const pathname = usePathname();
	const { user } = useOptionalSession();

	const navItems: AdminNavItem[] = [
		{
			href: "/admin/dashboard",
			label: "仪表盘",
			icon: LayoutDashboardIcon,
		},
		{
			href: "/admin/users",
			label: "用户",
			icon: UsersIcon,
		},
		{
			href: "/admin/contributions",
			label: "审核",
			icon: StarIcon,
		},
		{
			href: "/admin/events",
			label: "活动",
			icon: CalendarDaysIcon,
		},
		{
			href: "/admin/organizations",
			label: "组织",
			icon: Building2Icon,
		},
		{
			// AD-03：与桌面 AdminNav 同口径，仅 MANAGE_ORGANIZATIONS（super_admin）可见
			href: "/admin/applications",
			label: "组织申请",
			icon: ClipboardCheckIcon,
			permission: AdminPermission.MANAGE_ORGANIZATIONS,
		},
	];

	const visibleNavItems = navItems.filter(
		(item) => !item.permission || hasPermission(user, item.permission),
	);

	const isActive = (href: string) =>
		pathname === href || pathname.startsWith(`${href}/`);

	return (
		<div className="no-scrollbar mb-4 flex gap-1 overflow-x-auto rounded-[24px] border border-hh-line bg-hh-surface p-1.5 text-sm shadow-hh-lg">
			{visibleNavItems.map((item) => (
				<NextLink
					key={item.href}
					href={item.href}
					className={cn(
						"flex items-center gap-1.5 rounded-[16px] px-3 py-2 text-xs font-semibold whitespace-nowrap transition-[background,color] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]",
						isActive(item.href)
							? "bg-hh-orange-soft text-hh-orange"
							: "text-hh-muted hover:bg-hh-fill hover:text-hh-ink",
					)}
				>
					<item.icon className="h-4 w-4" />
					<span>{item.label}</span>
				</NextLink>
			))}
		</div>
	);
}
