"use client";

import { useKeyboardDetection } from "@community/lib-client/hooks/use-keyboard-detection";
import { useUnreadNotificationsCountQuery } from "@community/lib-client/api/api-hooks";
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
import {
	CATEGORY_PREFIXES,
	getGuestTabKeys,
	getMobileHomeHref,
	getUserTabKeys,
} from "@/modules/public/shared/lib/mobile-entry-policy";

interface Tab {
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

	const tabKeys = user ? getUserTabKeys() : getGuestTabKeys();

	const tabConfig: Record<TabKey, Tab> = {
		home: {
			name: t("tab_nav.discover"),
			href: getMobileHomeHref(Boolean(user)),
			icon: HomeIcon,
		},
		docs: {
			name: t("tab_nav.docs"),
			href: "/docs",
			icon: DocumentTextIcon,
		},
		create: {
			name: t("tab_nav.create"),
			href: "#create",
			icon: PlusIcon,
			isAction: true,
		},
		notifications: {
			name: t("tab_nav.notifications"),
			href: "/notifications",
			icon: BellIcon,
		},
		me: {
			name: t("tab_nav.me"),
			href: "/me",
			icon: UserCircleIcon,
		},
		login: {
			name: t("tab_nav.login"),
			href: "/auth/login",
			icon: UserCircleIcon,
		},
	};

	const tabItems = tabKeys.map((tabKey) => tabConfig[tabKey]);

	const isTabActive = (href: string) => {
		if (href === "/events") {
			return CATEGORY_PREFIXES.some((p) =>
				normalizedPathname.startsWith(p),
			);
		}
		if (href === "/") {
			return normalizedPathname === "/";
		}
		return normalizedPathname.startsWith(href);
	};

	return (
		<>
			<nav
				className={cn(
					"fixed inset-x-0 bottom-0 z-50 px-3 lg:hidden transition-transform duration-300",
					isKeyboardVisible ? "translate-y-full" : "translate-y-0",
				)}
				style={{
					bottom: isKeyboardVisible
						? `${viewportBottomOffset}px`
						: "0px",
					paddingBottom: isWeChat
						? "1rem"
						: "max(0.75rem, env(safe-area-inset-bottom, 0px))",
				}}
			>
				<div className="glass-panel mx-auto flex h-[4.75rem] max-w-md items-center justify-around rounded-[1.75rem] px-2 py-2 shadow-lift">
					{tabItems.map((tab) => {
						const isActive = tab.isAction
							? isCreateOpen
							: isTabActive(tab.href);

						if (tab.isAction) {
							return (
								<button
									key={tab.name}
									type="button"
									onClick={() => {
										if (!user) {
											router.push("/auth/login");
											return;
										}
										setIsCreateOpen(true);
									}}
									className="spring-press flex min-h-[56px] min-w-[60px] flex-col items-center justify-center gap-1.5"
								>
									<div className="flex h-11 w-11 items-center justify-center rounded-full bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] text-white shadow-subtle">
										<tab.icon className="h-5 w-5" />
									</div>
									<span className="text-[10px] font-semibold text-foreground">
										{tab.name}
									</span>
								</button>
							);
						}

						return (
							<Link
								key={tab.name}
								href={tab.href}
								className={cn(
									"spring-press relative flex min-h-[56px] min-w-[60px] flex-col items-center justify-center gap-1.5 rounded-2xl px-2 py-1.5 transition-all",
									isActive
										? "bg-accent/85"
										: "bg-transparent",
								)}
							>
								<div
									className={cn(
										"relative flex h-9 w-9 items-center justify-center rounded-full transition-all",
										isActive
											? "bg-linear-to-br from-[var(--brand-gradient-start)] to-[var(--brand-gradient-end)] text-white shadow-subtle"
											: "text-muted-foreground",
									)}
								>
									<tab.icon className="h-5 w-5" />
									{tab.href === "/notifications" &&
									user &&
									unreadNotificationsCount > 0 ? (
										<span className="absolute -top-1.5 -right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-destructive px-1 text-[10px] font-semibold leading-none text-destructive-foreground shadow-subtle">
											{unreadNotificationsCount > 99
												? "99+"
												: unreadNotificationsCount}
										</span>
									) : null}
								</div>
								<span
									className={cn(
										"text-[10px] transition-colors",
										isActive
											? "font-semibold text-foreground"
											: "font-medium text-muted-foreground",
									)}
								>
									{tab.name}
								</span>
							</Link>
						);
					})}
				</div>
			</nav>

			<Drawer open={isCreateOpen} onOpenChange={setIsCreateOpen}>
				<DrawerContent className="glass-panel rounded-t-[2rem] border-0 px-4 pb-5 pt-4">
					<div className="mx-auto mb-3 h-1.5 w-12 rounded-full bg-muted" />
					<div className="mb-4 text-center">
						<p className="section-kicker">Quick Create</p>
						<h3 className="mt-2 font-brand text-lg font-bold text-foreground">
							发布新的社区动作
						</h3>
					</div>
					<div className="space-y-2.5">
						{createActions.map((action) => (
							<Link
								key={action.href}
								href={action.href}
								onClick={() => setIsCreateOpen(false)}
								className="glass-panel glass-panel-hover flex items-start gap-3 rounded-[1.5rem] px-3 py-3"
							>
								<div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-accent/80 text-foreground">
									<action.icon className="h-4 w-4" />
								</div>
								<div className="flex-1">
									<div className="text-sm font-semibold text-foreground">
										{action.title}
									</div>
									<div className="text-xs text-muted-foreground line-clamp-2">
										{action.description}
									</div>
								</div>
							</Link>
						))}
					</div>
				</DrawerContent>
			</Drawer>
		</>
	);
}
