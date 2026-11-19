"use client";

import {
	CATEGORY_PREFIXES,
	getGuestTabKeys,
	getMobileHomeHref,
	getUserTabKeys,
} from "@/modules/public/shared/lib/mobile-entry-policy";
import { useUnreadNotificationsCountQuery } from "@community/lib-client/api/api-hooks";
import { useKeyboardDetection } from "@community/lib-client/hooks/use-keyboard-detection";
import { cn } from "@community/lib-shared/utils";
import { isWeChatBrowser } from "@community/lib-shared/utils/browser-detect";
import { Drawer, DrawerContent } from "@community/ui/ui/drawer";
import {
	BellIcon,
	CalendarDaysIcon,
	ChatBubbleLeftRightIcon,
	ClipboardDocumentListIcon,
	DocumentTextIcon,
	HomeIcon,
	PlusIcon,
	UserCircleIcon,
} from "@heroicons/react/24/solid";
import { useSession } from "@shared/auth/hooks/use-session";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

/**
 * 移动端底部悬浮导航（花火形态）· 工单 IMPL-S-01 任务 5
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md
 * - §9.3/.tabbar（style.css:190）：fixed 左右 12px、下 calc(12px + safe-area)、
 *   z-50、surface 底、圆角 24px、--shadow-lg、内距 8px 6px、栅格等分、items:end。
 * - 单项（style.css:191-193）：纵向 flex、gap 2px、11px/600、muted、padding
 *   4px 0、圆角 16px；图标位高 24px 居中（图标本体 20px，style.css:21）；
 *   选中 = 字/图标 orange + 底 orange-soft（§1.3/C-04，工单明确「选中橙/橙浅底」）。
 * - 主行动「创建」：花火无底栏 CTA 参考，按值表 §1.3 主按钮语言推导
 *   （orange 底白字 + --shadow-primary，36px 圆），无源参考·推导值。
 * - 未读提醒点：花火无红色系，按 orange 提醒语言推导，无源参考·推导值。
 * - C-10：未登录「登录」入口用真实路由 /auth/login，不用 javascript: 伪链接。
 *
 * 页签集合对齐原版 community TabBar（5 项，mobile-entry-policy 驱动）：
 * 发现/文档/创建/消息 + 我的（登录态）或 登录（访客）。原 TabBar 内并入的
 * 栏目入口（events/projects/orgs/tasks/posts）移回 MobileCategoryNav 承接
 * （顶部栏目导航，CLAUDE.md 移动导航规则），底部不再重复。
 *
 * 行为保留（不误删）：键盘弹出隐藏、WeChat 兜底、visualViewport 底部偏移、
 * 创建抽屉、未读数、详情/个人主页/创建页隐藏。
 * 桌面不渲染（lg:hidden，lg=901px，C-03）。
 */

interface Tab {
	key: string;
	name: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
	isAction?: boolean;
}

type TabKey = "home" | "docs" | "create" | "notifications" | "me" | "login";

const LOCALE_PREFIX_PATTERN = /^\/[a-z]{2}(?:-[A-Z]{2})?(?=\/|$)/;

export function TabBar() {
	const pathname = usePathname();
	const router = useRouter();
	const t = useTranslations();
	const { user } = useSession();
	const { data: unreadNotificationsCount = 0 } =
		useUnreadNotificationsCountQuery({
			enabled: Boolean(user),
		});

	const [isWeChat, setIsWeChat] = useState(false);
	const isKeyboardVisible = useKeyboardDetection();
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [viewportBottomOffset, setViewportBottomOffset] = useState(0);
	const normalizedPathname = useMemo(() => {
		const withoutLocalePrefix = pathname.replace(LOCALE_PREFIX_PATTERN, "");
		return withoutLocalePrefix || "/";
	}, [pathname]);

	useEffect(() => {
		setIsWeChat(isWeChatBrowser());
	}, []);

	useEffect(() => {
		if (typeof window === "undefined" || !window.visualViewport) {
			return;
		}

		const viewport = window.visualViewport;
		let frameId: number | null = null;

		const updateBottomOffset = () => {
			const offset = Math.max(
				0,
				window.innerHeight - viewport.height - viewport.offsetTop,
			);
			const roundedOffset = Math.round(offset);
			// Chrome reports a small visualViewport offset when browser chrome
			// animates. Ignore small values so the tab bar does not float up.
			const minKeyboardOffset = Math.max(80, viewport.height * 0.18);
			const nextOffset =
				roundedOffset >= minKeyboardOffset ? roundedOffset : 0;

			setViewportBottomOffset((prev) =>
				prev === nextOffset ? prev : nextOffset,
			);
		};

		const queueUpdate = () => {
			if (frameId !== null) {
				cancelAnimationFrame(frameId);
			}

			frameId = requestAnimationFrame(updateBottomOffset);
		};

		queueUpdate();
		viewport.addEventListener("resize", queueUpdate);
		viewport.addEventListener("scroll", queueUpdate);
		window.addEventListener("resize", queueUpdate);

		return () => {
			if (frameId !== null) {
				cancelAnimationFrame(frameId);
			}
			viewport.removeEventListener("resize", queueUpdate);
			viewport.removeEventListener("scroll", queueUpdate);
			window.removeEventListener("resize", queueUpdate);
		};
	}, []);

	const isUserProfilePage = normalizedPathname.startsWith("/u/");
	const isEventDetailPage = /^\/events\/[^/]+(?:\/|$)/.test(
		normalizedPathname,
	);
	const isProjectDetailPage = /^\/projects\/[^/]+\/?$/.test(
		normalizedPathname,
	);
	const isOrganizationDetailPage = /^\/orgs\/[^/]+\/?$/.test(
		normalizedPathname,
	);
	const isCreatePage =
		normalizedPathname === "/projects/create" ||
		normalizedPathname === "/tasks/create" ||
		normalizedPathname === "/events/create";

	const createActions = useMemo(
		() => [
			{
				href: "/events/create",
				icon: CalendarDaysIcon,
				title: t("eventManagement.createEvent"),
				description: t("events.pageDescription"),
			},
			{
				href: "/projects/create",
				icon: DocumentTextIcon,
				title: t("projects.addProject"),
				description: t("projects.description"),
			},
			{
				href: "/tasks/create",
				icon: ClipboardDocumentListIcon,
				title: t("tasks.createTask"),
				description: t("tasks.description"),
			},
			{
				href: "/posts?create=true",
				icon: ChatBubbleLeftRightIcon,
				title: t("posts.createPost"),
				description: t("posts.description"),
			},
		],
		[t],
	);

	if (
		isUserProfilePage ||
		isEventDetailPage ||
		isProjectDetailPage ||
		isOrganizationDetailPage ||
		isCreatePage
	) {
		return null;
	}

	/* 页签集合 = mobile-entry-policy（登录态 5 项 / 访客 5 项），与原版一致 */
	const policyTabKeys = user ? getUserTabKeys() : getGuestTabKeys();

	const tabConfig: Record<TabKey, Tab> = {
		home: {
			key: "home",
			name: t("tab_nav.discover"),
			href: getMobileHomeHref(Boolean(user)),
			icon: HomeIcon,
		},
		docs: {
			key: "docs",
			name: t("tab_nav.docs"),
			href: "/docs",
			icon: DocumentTextIcon,
		},
		create: {
			key: "create",
			name: t("tab_nav.create"),
			href: "#create",
			icon: PlusIcon,
			isAction: true,
		},
		notifications: {
			key: "notifications",
			name: t("tab_nav.notifications"),
			href: "/notifications",
			icon: BellIcon,
		},
		me: {
			key: "me",
			name: t("tab_nav.me"),
			href: "/me",
			icon: UserCircleIcon,
		},
		login: {
			key: "login",
			name: t("tab_nav.login"),
			href: "/auth/login",
			icon: UserCircleIcon,
		},
	};

	const tabs: Tab[] = policyTabKeys.map((tabKey) => tabConfig[tabKey]);

	const isTabActive = (tab: Tab) => {
		if (tab.isAction) {
			return isCreateOpen;
		}
		// 「发现」页签在任一栏目列表页（含偏好组织直达）都保持当前态（原版口径）
		if (tab.key === "home") {
			return (
				normalizedPathname === "/" ||
				CATEGORY_PREFIXES.some((prefix) =>
					normalizedPathname.startsWith(prefix),
				)
			);
		}
		return (
			tab.href !== "#create" && normalizedPathname.startsWith(tab.href)
		);
	};

	return (
		<>
			<nav
				aria-label={t("tab_nav.groupCommunity")}
				className={cn(
					"fixed inset-x-3 bottom-0 z-50 transition-transform duration-300 ease-hh lg:hidden",
					isKeyboardVisible ? "translate-y-full" : "translate-y-0",
				)}
				style={{
					bottom: isKeyboardVisible
						? `${viewportBottomOffset}px`
						: isWeChat
							? "1rem"
							: "calc(12px + env(safe-area-inset-bottom, 0px))",
				}}
			>
				<div
					className="grid items-end rounded-[24px] bg-hh-surface px-[6px] py-2 shadow-hh-lg"
					style={{
						/* 值表 §9.3 栅格等分；列数随策略（登录态/访客）实际页签数变化 */
						gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))`,
					}}
				>
					{tabs.map((tab) => {
						const isActive = isTabActive(tab);

						if (tab.isAction) {
							return (
								<button
									key={tab.key}
									type="button"
									aria-expanded={isCreateOpen}
									onClick={() => {
										if (!user) {
											router.push("/auth/login");
											return;
										}
										setIsCreateOpen(true);
									}}
									className="spring-press flex min-w-0 flex-col items-center justify-end gap-[2px] rounded-[16px] py-1"
								>
									<span
										className={cn(
											"flex h-9 w-9 items-center justify-center rounded-full text-hh-white transition-colors duration-200 ease-hh",
											isActive
												? "bg-hh-orange-d"
												: "bg-hh-primary shadow-hh-primary",
										)}
									>
										<tab.icon className="h-5 w-5" />
									</span>
									<span className="text-[11px] leading-none font-semibold text-hh-muted">
										{tab.name}
									</span>
								</button>
							);
						}

						return (
							<Link
								key={tab.key}
								href={tab.href}
								aria-current={isActive ? "page" : undefined}
								className={cn(
									"spring-press flex min-w-0 flex-col items-center justify-end gap-[2px] rounded-[16px] py-1 text-[11px] leading-none font-semibold transition-colors duration-200 ease-hh",
									isActive
										? "bg-hh-orange-soft text-hh-orange"
										: "text-hh-muted",
								)}
							>
								<span className="relative flex h-6 w-6 items-center justify-center">
									<tab.icon className="h-5 w-5" />
									{tab.href === "/notifications" &&
									user &&
									unreadNotificationsCount > 0 ? (
										<span className="absolute -top-1 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-hh-primary px-1 text-[10px] leading-none font-semibold text-hh-white">
											{unreadNotificationsCount > 99
												? "99+"
												: unreadNotificationsCount}
										</span>
									) : null}
								</span>
								<span className="w-full truncate text-center">
									{tab.name}
								</span>
							</Link>
						);
					})}
				</div>
			</nav>

			<Drawer open={isCreateOpen} onOpenChange={setIsCreateOpen}>
				<DrawerContent className="max-h-[92vh] rounded-t-[24px] border-hh-line bg-hh-surface px-5 pt-3 pb-[calc(2rem_+_env(safe-area-inset-bottom,0px))]">
					<div className="mb-4">
						<p className="text-xs leading-none font-bold tracking-[0.14em] text-hh-orange uppercase">
							Quick Create
						</p>
						<h3 className="mt-2 text-base font-bold text-hh-ink">
							发布新的社区动作
						</h3>
					</div>
					<div className="space-y-2">
						{createActions.map((action) => (
							<Link
								key={action.href}
								href={action.href}
								onClick={() => setIsCreateOpen(false)}
								className="flex items-center gap-3 rounded-[14px] px-3 py-3 transition-colors duration-200 ease-hh hover:bg-hh-fill"
							>
								<span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-hh-orange-soft text-hh-orange-d">
									<action.icon className="h-4 w-4" />
								</span>
								<span className="min-w-0 flex-1">
									<span className="block text-sm font-semibold text-hh-ink">
										{action.title}
									</span>
									<span className="line-clamp-2 block text-xs text-hh-muted">
										{action.description}
									</span>
								</span>
							</Link>
						))}
					</div>
				</DrawerContent>
			</Drawer>
		</>
	);
}
