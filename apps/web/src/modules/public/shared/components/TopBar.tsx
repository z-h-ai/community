"use client";

import { isNavItemActive } from "@/modules/public/shared/lib/nav-active";
import { getResourceNavItemKeys } from "@/modules/public/shared/lib/sidebar-nav-policy";
import { UserAvatar } from "@/modules/shared/components/UserAvatar";
import { config } from "@community/config";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { cn } from "@community/lib-shared/utils";
import { ColorModeToggle } from "@community/ui/shared/ColorModeToggle";
import { Logo } from "@community/ui/shared/Logo";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "@community/ui/ui/dropdown-menu";
import { ChevronDownIcon, UserCircleIcon } from "@heroicons/react/24/solid";
import { useSession } from "@shared/auth/hooks/use-session";
import { useTranslations } from "next-intl";
import NextLink from "next/link";
import { usePathname } from "next/navigation";
import { useMemo } from "react";

/**
 * 全站顶栏（花火形态）· 工单 IMPL-S-01 任务 4
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（下称「值表」）
 * - §9.2 桌面（>900px）：sticky 毛玻璃 rgba(250,250,248,.88)+blur14（§6 遮罩）、
 *   下边 1px line；内条 max-width 1120px、高 68px、左右 32px；logo 左置（图高
 *   22px）；右侧 nav（项高 36px / padding 0 14px / 圆角 10px / 14px/600 /
 *   muted，hover/当前 fill+ink，过渡 .18s）+ 1×22px 分隔线（左右 10px）+
 *   账号胶囊（36px、圆角 999px、26px 头像、名字 max 120px 省略）。
 * - §9.3 移动（≤900px）：收敛 56px、左右 16px、logo 20px；nav/分隔线隐藏；
 *   登录态 34×34 圆头像（内层 30px），未登录「登录」胶囊（32px/13px/shadow）。
 * - §9.1 DOM：header.in > brand + nav + sep + me；无汉堡、无抽屉。
 * - C-01（已批准）：全站栏目超出花火实测 2 项时收纳「更多」下拉，点击展开
 *   （Radix DropdownMenu：键盘可达 / Escape 关闭 / 点击外部关闭 / 焦点回落）。
 *   下拉容器无花火源参考，按值表 §11.1 推导：.card 语言（圆角 24px、surface 底、
 *   1px line、--shadow-lg）+ 行项（圆角 10px、hover fill）。
 * - 品牌/文本：brand 名与 logo 用 community 现有资源（@community/ui/shared/Logo）。
 *
 * 接线说明：由 layout 侧（S-02）挂载；组件自身不含路由级显隐逻辑。
 */

interface TopNavItem {
	key: string;
	/** i18n key（tab_nav.*）或已翻译文本 */
	label: string;
	href: string;
	/** 精确匹配（用于指向首页的「关于」） */
	exact?: boolean;
	isI18nKey?: boolean;
}

/** 壳层唯一断点：lg = 901px（C-03，globals.css @theme --breakpoint-lg: 901px） */

/** 桌面主项（full-style.md「顶栏容量」：活动/作品/动态/任务/排行榜为主项）
 * 2026-11-26 用户裁决：导航栏暂时只保留「活动」——其余主项与「更多」收纳
 * 一并隐藏（通知/设置仍可经账号胶囊→/me 与移动端 TabBar 达成）。恢复置 true。
 * HH-ITER-R2 B3（2026-12-07 用户裁决）：放行口径更新为「活动+作品广场」
 * （works 指向 /works 作品广场；projects 作品集仍隐藏）。 */
const SHOW_FULL_NAV = false;
const PRIMARY_NAV: TopNavItem[] = [
	{
		key: "events",
		label: "tab_nav.events",
		href: "/events",
		isI18nKey: true,
	},
	{
		key: "works",
		label: "tab_nav.works",
		href: "/works",
		isI18nKey: true,
	},
	{
		key: "projects",
		label: "tab_nav.projects",
		href: "/projects",
		isI18nKey: true,
	},
	{ key: "posts", label: "tab_nav.posts", href: "/posts", isI18nKey: true },
	{ key: "tasks", label: "tab_nav.tasks", href: "/tasks", isI18nKey: true },
	{
		key: "leaderboard",
		label: "tab_nav.leaderboard",
		href: "/leaderboard",
		isI18nKey: true,
	},
];

const NAV_ITEM_CLASS = cn(
	"flex h-9 items-center rounded-[10px] px-3.5 text-sm font-semibold text-hh-muted",
	"transition-colors duration-[180ms] ease-hh hover:bg-hh-fill hover:text-hh-ink",
	"aria-[current=page]:bg-hh-fill aria-[current=page]:text-hh-ink",
);

const ACCOUNT_CAPSULE_CLASS = cn(
	"flex h-8 shrink-0 items-center justify-center gap-2 rounded-full text-[13px] font-semibold text-hh-ink",
	"transition-colors duration-200 ease-hh hover:bg-hh-fill hover:text-hh-ink",
	"lg:h-9 lg:px-3 lg:pl-1.5 lg:text-sm lg:text-hh-muted",
	"aria-[current=page]:bg-hh-fill aria-[current=page]:text-hh-ink",
);

export function TopBar({ className }: { className?: string }) {
	const t = useTranslations();
	const { user } = useSession();
	const pathname = usePathname();

	// 站点未启用 locale 前缀路由（/zh/me 实测 404）；原两位字母前缀正则会把
	// /me 误剥成首页、/me/bookmarks 误剥成 /bookmarks，故直接透传 pathname。
	const normalizedPathname = useMemo(() => pathname || "/", [pathname]);

	// SHELL-S1（DEF-SHELL-NAV-02）：段边界统一口径（nav-active），裸 startsWith
	// 会让 /members 误亮账号胶囊（isActive("/me") 前缀误命中）。
	const isActive = (href: string, exact?: boolean) =>
		isNavItemActive(normalizedPathname, href, exact);

	/* 「更多」收纳（C-01）：组织/文档/关于 + 登录态通知/设置/管理中心。
	 * 栏目集合与 sidebar-nav-policy / AppSidebar 同源，不新增去向。 */
	const moreItems = useMemo<TopNavItem[]>(() => {
		const orgsItem: TopNavItem = {
			key: "orgs",
			label: "tab_nav.organizations",
			href: "/orgs",
			isI18nKey: true,
		};
		const items: TopNavItem[] = [];
		for (const itemKey of getResourceNavItemKeys(Boolean(user))) {
			switch (itemKey) {
				case "organizations":
					items.push(orgsItem);
					break;
				case "docs":
					items.push({
						key: "docs",
						label: "tab_nav.docs",
						href: "/docs",
						isI18nKey: true,
					});
					break;
				case "about":
					items.push({
						key: "about",
						label: "tab_nav.about",
						href: "/",
						exact: true,
						isI18nKey: true,
					});
					break;
			}
		}
		if (!items.some((item) => item.key === "orgs")) {
			// 登录态下组织入口在侧栏属 community 组，顶栏仍不可丢失该栏目
			items.unshift(orgsItem);
		}
		if (user) {
			items.push({
				key: "notifications",
				label: "tab_nav.notifications",
				href: "/notifications",
				isI18nKey: true,
			});
			items.push({
				key: "settings",
				label: "tab_nav.settings",
				href: "/settings/general",
				isI18nKey: true,
			});
			if (isAdmin(user)) {
				items.push({
					key: "admin",
					label: t("app.menu.superAdminCenter"),
					href: "/admin/dashboard",
				});
			}
		}
		return items;
	}, [t, user]);

	const primaryItems = useMemo(
		() =>
			PRIMARY_NAV.filter(
				(item) =>
					SHOW_FULL_NAV ||
					item.key === "events" ||
					item.key === "works",
			).map((item) => ({
				...item,
				label: t(item.label),
				isI18nKey: false,
			})),
		[t],
	);

	const translatedMoreItems = useMemo(
		() =>
			moreItems.map((item) =>
				item.isI18nKey ? { ...item, label: t(item.label) } : item,
			),
		[moreItems, t],
	);

	const hasActiveMore = translatedMoreItems.some((item) =>
		isActive(item.href, item.exact),
	);

	return (
		<header
			className={cn(
				"sticky top-0 z-40 border-b border-hh-line bg-hh-glass-topbar backdrop-blur-[14px]",
				className,
			)}
		>
			{/* DARK-R1-SHELL（WIDTH-01）：内容区对齐全站骨架容器口径——原
			 * max-w-[1120px]+lg:px-8 与 container（max-w-7xl=1280、padding 24px）
			 * 双轨，顶栏 logo 与页面 container 左缘错位 8px；统一 max-w-7xl+lg:px-6。 */}
			<div className="mx-auto flex h-14 max-w-7xl items-center gap-1 px-4 lg:h-[68px] lg:px-6">
				<NextLink
					href="/"
					aria-label={config.appName}
					className="flex shrink-0 items-center rounded-[10px]"
				>
					{/* 2026-11-25 用户裁决：logo 放大（原值表 §9.2 图高 22px 偏小）——
					 * 移动 20→28px、桌面 22→32px，顶栏 56/68px 内垂直居中不动 */}
					<Logo className="[&_div]:mr-0 [&_img]:h-7 lg:[&_img]:h-8" />
				</NextLink>

				<div className="ml-auto flex items-center">
					{/* 桌面导航（≤900px 隐藏，值表 §9.3 style.css:179） */}
					<nav
						aria-label={t("tab_nav.groupCommunity")}
						className="hidden items-center gap-1 lg:flex"
					>
						{primaryItems.map((item) => (
							<NextLink
								key={item.key}
								href={item.href}
								aria-current={
									isActive(item.href, item.exact)
										? "page"
										: undefined
								}
								className={NAV_ITEM_CLASS}
							>
								{item.label}
							</NextLink>
						))}

						{/* 超容收纳「更多」：点击展开，键盘可达，点击外部/Escape 关闭
						 * 2026-11-26 用户裁决：随 SHOW_FULL_NAV 一并隐藏 */}
						{SHOW_FULL_NAV && (
							<DropdownMenu>
								<DropdownMenuTrigger
									className={cn(
										NAV_ITEM_CLASS,
										"cursor-pointer select-none",
										hasActiveMore &&
											"bg-hh-fill text-hh-ink",
									)}
								>
									{t("tab_nav.more")}
									<ChevronDownIcon className="h-3.5 w-3.5" />
								</DropdownMenuTrigger>
								<DropdownMenuContent
									align="end"
									sideOffset={8}
									className="min-w-[220px] rounded-[24px] border-hh-line bg-hh-surface p-2 shadow-hh-lg"
								>
									{translatedMoreItems.map((item) => (
										<DropdownMenuItem
											key={item.key}
											asChild
											className="rounded-[10px] px-3.5 py-2.5 text-sm font-semibold text-hh-muted outline-none data-[highlighted]:bg-hh-fill data-[highlighted]:text-hh-ink"
										>
											<NextLink
												href={item.href}
												aria-current={
													isActive(
														item.href,
														item.exact,
													)
														? "page"
														: undefined
												}
											>
												{item.label}
											</NextLink>
										</DropdownMenuItem>
									))}
								</DropdownMenuContent>
							</DropdownMenu>
						)}
					</nav>

					{/* 1×22px 分隔线（值表 §9.2，style.css:44） */}
					<span
						aria-hidden="true"
						className="mx-[10px] hidden h-[22px] w-px shrink-0 bg-hh-line lg:block"
					/>

					{/* 暗色切换（2026-11-25 用户裁决激活；参考稿无此控件，按值表
					 * §11.1 控件语言推导：36px 图标钮、fill hover、聚焦橙环） */}
					<div className="mr-1 hidden lg:block">
						<ColorModeToggle />
					</div>

					{/* 账号胶囊（值表 §9.2/.me、§9.3 移动收敛） */}
					{user ? (
						<NextLink
							href="/me"
							aria-current={isActive("/me") ? "page" : undefined}
							className={cn(
								ACCOUNT_CAPSULE_CLASS,
								"w-[34px] p-0 lg:w-auto lg:px-3 lg:pl-1.5",
							)}
						>
							<UserAvatar
								name={user.name ?? ""}
								avatarUrl={user.image}
								userId={user.id}
								className="size-[30px] shrink-0 lg:size-[26px]"
							/>
							<span className="hidden max-w-[120px] truncate lg:inline">
								{user.name}
							</span>
						</NextLink>
					) : (
						<NextLink
							href="/auth/login"
							className={cn(
								ACCOUNT_CAPSULE_CLASS,
								"px-3.5 shadow-hh lg:px-3 lg:pl-1.5 lg:shadow-none",
							)}
						>
							{/* 值表 §9.3（style.css:183-184）：移动登录胶囊只留「登录」文字，
							 * .ic 隐藏；桌面（§9.2）icon+文字 */}
							<UserCircleIcon className="hidden h-[18px] w-[18px] shrink-0 lg:block" />
							<span>{t("common.menu.login")}</span>
						</NextLink>
					)}
				</div>
			</div>
		</header>
	);
}
