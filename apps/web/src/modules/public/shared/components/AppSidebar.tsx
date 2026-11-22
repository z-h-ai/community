"use client";

import { clearCache } from "@/actions/clear-cache";
import { getResourceNavItemKeys } from "@/modules/public/shared/lib/sidebar-nav-policy";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { config } from "@community/config";
import { useUnreadNotificationsCountQuery } from "@community/lib-client/api/api-hooks";
import { authClient } from "@community/lib-client/auth/client";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { ColorModeToggle } from "@community/ui/shared/ColorModeToggle";
import { LocaleSwitch } from "@community/ui/shared/LocaleSwitch";
import { Logo } from "@community/ui/shared/Logo";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarGroup,
	SidebarGroupContent,
	SidebarGroupLabel,
	SidebarHeader,
	SidebarMenu,
	SidebarMenuBadge,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarRail,
} from "@community/ui/ui/sidebar";
import { updateLocale } from "@i18n/lib/update-locale";
import { useSession } from "@shared/auth/hooks/use-session";
import { useQuery } from "@tanstack/react-query";
import {
	BellIcon,
	BookOpenIcon,
	Building2Icon,
	CalendarDaysIcon,
	ClipboardListIcon,
	FolderOpenIcon,
	InfoIcon,
	LogOutIcon,
	MessageSquareIcon,
	MoreHorizontalIcon,
	SettingsIcon,
	ShieldCheckIcon,
	TrophyIcon,
	UserCircle2Icon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";

interface NavItem {
	label: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	showBadge?: boolean;
}

interface NavGroupConfig {
	label: string;
	items: NavItem[];
}

export function AppSidebar() {
	const t = useTranslations();
	const { user } = useSession();
	const pathname = usePathname();

	const { data: userOrgsData } = useQuery({
		queryKey: ["user-organizations-sidebar"],
		queryFn: async () => {
			const response = await fetch("/api/user/organizations");
			if (!response.ok) throw new Error("Failed to fetch");
			return response.json();
		},
		enabled: !!user,
		staleTime: 1000 * 60 * 10,
	});

	const userOrgs = userOrgsData?.data?.organizations ?? [];

	const hasOrgs = userOrgs.length > 0;

	// Extract current org slug from URL if on an org page
	const orgSlugFromUrl = pathname.match(/^\/orgs\/([^/]+)/)?.[1] ?? null;

	// Determine preferred org: URL > localStorage > first org
	const [preferredOrgSlug, setPreferredOrgSlug] = useState<string | null>(
		() => {
			if (typeof window === "undefined") return null;
			return localStorage.getItem("preferred-org-slug");
		},
	);

	useEffect(() => {
		if (
			orgSlugFromUrl &&
			hasOrgs &&
			userOrgs.some((o: { slug: string }) => o.slug === orgSlugFromUrl)
		) {
			localStorage.setItem("preferred-org-slug", orgSlugFromUrl);
			setPreferredOrgSlug(orgSlugFromUrl);
		}
	}, [orgSlugFromUrl, hasOrgs, userOrgs]);

	const isEventPageWithoutSidebar =
		pathname.startsWith("/events/") &&
		!pathname.startsWith("/events/series");
	const shouldHide =
		isEventPageWithoutSidebar ||
		pathname.startsWith("/projects/") ||
		pathname.startsWith("/docs");

	if (shouldHide) {
		return null;
	}

	const resolvedOrgSlug = hasOrgs
		? preferredOrgSlug &&
			userOrgs.some((o: { slug: string }) => o.slug === preferredOrgSlug)
			? preferredOrgSlug
			: userOrgs[0].slug
		: null;

	const communityGroup: NavGroupConfig = {
		label: t("tab_nav.groupCommunity"),
		items: [
			{
				label: t("tab_nav.events"),
				href: "/events",
				icon: CalendarDaysIcon,
			},
			{
				label: t("tab_nav.projects"),
				href: "/projects",
				icon: FolderOpenIcon,
			},
			{
				label: t("tab_nav.posts"),
				href: "/posts",
				icon: MessageSquareIcon,
			},
			...(user
				? [
						{
							label: t("tab_nav.organizations"),
							href: resolvedOrgSlug
								? `/orgs/${resolvedOrgSlug}`
								: "/orgs",
							icon: Building2Icon,
						},
					]
				: []),
			{
				label: t("tab_nav.tasks"),
				href: "/tasks",
				icon: ClipboardListIcon,
			},
			{
				label: t("tab_nav.leaderboard"),
				href: "/leaderboard",
				icon: TrophyIcon,
			},
		],
	};

	const resourcesItems: NavItem[] = [];
	for (const itemKey of getResourceNavItemKeys(Boolean(user))) {
		switch (itemKey) {
			case "docs":
				resourcesItems.push({
					label: t("tab_nav.docs"),
					href: "/docs",
					icon: BookOpenIcon,
				});
				break;
			case "organizations":
				resourcesItems.push({
					label: t("tab_nav.organizations"),
					href: "/orgs",
					icon: Building2Icon,
				});
				break;
			case "about":
				resourcesItems.push({
					label: t("tab_nav.about"),
					href: "/",
					icon: InfoIcon,
				});
				break;
		}
	}
	const resourcesGroup: NavGroupConfig = {
		label: t("tab_nav.groupResources"),
		items: resourcesItems,
	};

	const adminGroup: NavGroupConfig | null =
		user && isAdmin(user)
			? {
					label: t("tab_nav.groupAdmin"),
					items: [
						{
							label: t("app.menu.superAdminCenter"),
							href: "/admin/dashboard",
							icon: ShieldCheckIcon,
						},
					],
				}
			: null;

	const personalGroup: NavGroupConfig | null = user
		? {
				label: t("tab_nav.groupPersonal"),
				items: [
					{
						label: t("tab_nav.notifications"),
						href: "/notifications",
						icon: BellIcon,
						showBadge: true,
					},
					{
						label: t("tab_nav.me"),
						href: "/me",
						icon: UserCircle2Icon,
					},
					{
						label: t("tab_nav.settings"),
						href: "/settings/general",
						icon: SettingsIcon,
					},
				],
			}
		: null;

	const navGroups = [communityGroup, resourcesGroup];
	if (personalGroup) {
		navGroups.push(personalGroup);
	}
	if (adminGroup) {
		navGroups.push(adminGroup);
	}

	const isActive = (href: string) => {
		if (href === "/") return pathname === "/";
		if (href.startsWith("/?tag=")) return false;
		// "组织" link: match /orgs/{slug} detail pages, but not /orgs list
		if (/^\/orgs\/[^/]+$/.test(href)) {
			return /^\/orgs\/[^/]+/.test(pathname) && pathname !== "/orgs";
		}
		// "组织列表" link: exact match /orgs
		if (href === "/orgs") return pathname === "/orgs";
		return pathname.startsWith(href);
	};

	return (
		<Sidebar
			variant="floating"
			collapsible="icon"
			className="hidden lg:flex"
		>
			<SidebarHeader>
				<SidebarMenu>
					<SidebarMenuItem>
						<SidebarMenuButton
							size="lg"
							asChild
							tooltip="Home"
							className="h-auto items-start rounded-[1.5rem] border border-transparent px-3 py-3"
						>
							<NextLink href="/">
								<div className="flex min-w-0 flex-1 flex-col gap-2">
									<Logo className="[&_img]:h-8" />
									<div className="group-data-[collapsible=icon]:hidden">
										<p className="section-kicker text-sidebar-foreground/55">
											AI 创作者网络
										</p>
										<p className="mt-1 text-xs text-sidebar-foreground/72">
											展示作品、组织活动、连接共创伙伴。
										</p>
									</div>
								</div>
							</NextLink>
						</SidebarMenuButton>
					</SidebarMenuItem>
				</SidebarMenu>
			</SidebarHeader>

			<SidebarContent>
				{navGroups.map((group, index) => (
					<NavGroup
						key={group.label}
						label={group.label}
						items={group.items}
						isActive={isActive}
						user={user}
					/>
				))}
			</SidebarContent>

			<SidebarFooter>
				<SidebarMenu>
					<SidebarMenuItem>
						{/* Logo/控件 chip（工单 IMPL-S-06 S-05 移交项①，S-05 登记
										「Logo 白底 chip 实际载体」）：旧 glass-panel 语言（--bg-card
										rgba(255,255,255,.78) 玻璃 + 旧蓝灰 rgba(15,23,42,.08) 边 +
										glass-blur/shadow 旧主题变量）→ 花火 .card.soft 语言（§10.2
										style.css:83 底 --fill、1px --line 边）。几何（rounded 20px/
										px-2 py-2/gap-1）零变化；内层 ColorModeToggle/LocaleSwitch
										chip 已由 S-05 换 surface+line，此处只换承载面。 */}
						<div className="flex items-center gap-1 rounded-[1.25rem] border border-hh-line bg-hh-fill px-2 py-2 group-data-[collapsible=icon]:hidden">
							<ColorModeToggle />
							{config.i18n.enabled ? (
								<Suspense>
									<LocaleSwitch
										onLocaleChange={updateLocale}
									/>
								</Suspense>
							) : null}
						</div>
					</SidebarMenuItem>
				</SidebarMenu>
				{user ? (
					<UserMenu user={user} />
				) : (
					<SidebarMenu>
						<SidebarMenuItem>
							<SidebarMenuButton
								asChild
								tooltip={t("common.menu.login")}
							>
								<NextLink href="/auth/login">
									<UserCircle2Icon />
									<span>{t("common.menu.login")}</span>
								</NextLink>
							</SidebarMenuButton>
						</SidebarMenuItem>
					</SidebarMenu>
				)}
			</SidebarFooter>

			<SidebarRail />
		</Sidebar>
	);
}

function NavGroup({
	label,
	items,
	isActive,
	user,
}: {
	label: string;
	items: NavItem[];
	isActive: (href: string) => boolean;
	user: ReturnType<typeof useSession>["user"];
}) {
	return (
		<SidebarGroup>
			<SidebarGroupLabel>{label}</SidebarGroupLabel>
			<SidebarGroupContent>
				<SidebarMenu>
					{items.map((item) => (
						<SidebarMenuItem key={item.href}>
							<SidebarMenuButton
								asChild
								isActive={isActive(item.href)}
								tooltip={item.label}
							>
								<NextLink href={item.href}>
									<item.icon />
									<span>{item.label}</span>
								</NextLink>
							</SidebarMenuButton>
							{item.showBadge && user && <UnreadBadge />}
						</SidebarMenuItem>
					))}
				</SidebarMenu>
			</SidebarGroupContent>
		</SidebarGroup>
	);
}

function UnreadBadge() {
	const { data } = useUnreadNotificationsCountQuery({ enabled: true });
	const count = data ?? 0;
	if (count === 0) return null;
	// 未读提醒点：花火无红色系（工单 IMPL-S-06「改动文件 0 红」自验项），
	// 与已签收 TabBar 未读点同口径：orange 底 + 白字（§1.1 --orange）。
	return (
		<SidebarMenuBadge className="bg-hh-primary text-hh-white rounded-full text-[10px] min-w-4 h-4 px-1">
			{count > 99 ? "99+" : count}
		</SidebarMenuBadge>
	);
}

function UserMenu({
	user,
}: { user: NonNullable<ReturnType<typeof useSession>["user"]> }) {
	const t = useTranslations();

	const onLogout = () => {
		authClient.signOut({
			fetchOptions: {
				onSuccess: async () => {
					try {
						await clearCache();
					} catch (error) {
						console.error(
							"Failed to clear cache after logout",
							error,
						);
					}
					window.location.href = new URL(
						config.auth.redirectAfterLogout,
						window.location.origin,
					).toString();
				},
			},
		});
	};

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<SidebarMenuButton
							size="lg"
							tooltip={user.name ?? ""}
							className="cursor-pointer"
						>
							<UserAvatar
								name={user.name ?? ""}
								avatarUrl={user.image}
								userId={user.id}
								className="size-7"
							/>
							<div className="grid flex-1 text-left text-sm leading-tight">
								<span className="truncate font-semibold text-xs">
									{user.name}
								</span>
							</div>
							<MoreHorizontalIcon className="ml-auto size-4" />
						</SidebarMenuButton>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						side="top"
						align="start"
						className="w-56"
					>
						<DropdownMenuItem
							onClick={onLogout}
							// 危险动作文字：花火橙深（值表 §11.4 危险区行内动作文字
							// var(--orange-d)），不引入红系（工单 IMPL-S-06「改动文件 0 红」）。
							className="cursor-pointer text-hh-orange-d focus:text-hh-orange-d"
						>
							<LogOutIcon className="mr-2 size-4" />
							{t("app.userMenu.logout")}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
