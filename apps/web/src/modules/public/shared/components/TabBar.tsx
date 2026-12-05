"use client";

import {
	getGuestTabKeys,
	getMobileHomeHref,
	getUserTabKeys,
} from "@/modules/public/shared/lib/mobile-entry-policy";
import { isNavItemActive } from "@/modules/public/shared/lib/nav-active";
import { useKeyboardDetection } from "@community/lib-client/hooks/use-keyboard-detection";
import { cn } from "@community/lib-shared/utils";
import { isWeChatBrowser } from "@community/lib-shared/utils/browser-detect";
import {
	CalendarDaysIcon,
	HomeIcon,
	UserCircleIcon,
} from "@heroicons/react/24/solid";
import { useSession } from "@shared/auth/hooks/use-session";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";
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
 * - 未登录「登录」入口用真实路由 /auth/login，不用 javascript: 伪链接（C-10）。
 *
 * 页签集合 = mobile-entry-policy（花火原版 3 项：首页/活动/我的，
 * huahuo-site app.js:309-313；登录态 me / 访客 login）。原 5 项形态的
 * docs/create/notifications 三键在 3-Tab 策略集（090ed00 收敛）下永不命中，
 * DEF-SHELL-007（B4，01 图 DC-2）删除死分支：create tabConfig、创建抽屉
 * createActions/Drawer、未读徽章渲染、isAction 渲染支一并移除（移动端创建
 * 入口由 EventsTabs/ProjectsTabs 页头 CTA 承接，CROSS-05）。
 * 三 Tab 互斥（SHELL-NAV-01a）行为零变化。
 *
 * 全页常驻（T-SHELL-V31-04 SH-M1 翻案：移除详情/个人主页/创建页隐藏，对齐
 * 花火原型——原型移动端所有页面 TabBar 常驻，MOBILE-AUDIT 证据）。
 * 唯一例外：投屏模式路由（/events/{id}/submissions/slides）整条不渲染——
 * 投屏页 fixed inset-0 铺满视口，底栏只会盖住它的底部翻页/操作按钮
 * （add-event-submission-showcase，判断见渲染前）。
 * 桌面不渲染（lg:hidden，lg=901px，C-03）。
 */

interface Tab {
	key: string;
	name: string;
	href: string;
	icon: React.ComponentType<{ className?: string }>;
}

type TabKey = "home" | "events" | "me" | "login";

export function TabBar() {
	const pathname = usePathname();
	const t = useTranslations();
	const { user } = useSession();

	const [isWeChat, setIsWeChat] = useState(false);
	const isKeyboardVisible = useKeyboardDetection();
	const [viewportBottomOffset, setViewportBottomOffset] = useState(0);
	// 站点未启用 locale 前缀路由（/zh/me 实测 404）；原两位字母前缀正则会把
	// /me 误剥成首页、/me/bookmarks 误剥成 /bookmarks，故直接透传 pathname。
	const normalizedPathname = useMemo(() => pathname || "/", [pathname]);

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

	/* 页签集合 = mobile-entry-policy（花火原版 3 项：首页/活动/我的，huahuo-site app.js:309-313） */
	const policyTabKeys = user ? getUserTabKeys() : getGuestTabKeys();

	const tabConfig: Record<TabKey, Tab> = {
		home: {
			key: "home",
			name: t("tab_nav.home"),
			href: getMobileHomeHref(Boolean(user)),
			icon: HomeIcon,
		},
		events: {
			key: "events",
			name: t("tab_nav.events"),
			href: "/events",
			icon: CalendarDaysIcon,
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

	// 三 Tab 互斥（SHELL-NAV-01a，红线不回退）：「首页」仅在站首页亮起；
	// 栏目页（/events 等）高亮由顶部 MobileCategoryNav 承接，底部不再承载
	// 栏目高亮（避免双亮）。专属页签按路径段边界命中（SHELL-101）：
	// startsWith 裸前缀会让 /members 误亮「我的」、/events-suffix 误亮
	// 「活动」，故要求整段相等或后跟「/」。
	// SHELL-S1：规则收敛到 nav-active.isNavItemActive 共享口径，
	// 与 TopBar/MobileCategoryNav 同源（防止再次单点漂移）。
	const isTabActive = (tab: Tab) =>
		isNavItemActive(
			normalizedPathname,
			tab.href,
			tab.key === "home" ? true : undefined,
		);

	// 投屏模式（add-event-submission-showcase）：该路由下整条不渲染（见文件头
	// 例外说明）。段边界用正则锚定并允许末尾斜杠，裸 startsWith 会把
	// /submissions/slides-extra 之类前缀撞名路径误隐藏。
	const isSlideShowcaseRoute =
		/^\/events\/[^/]+\/submissions\/slides\/?$/.test(normalizedPathname);
	if (isSlideShowcaseRoute) {
		return null;
	}

	return (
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
							<span className="flex h-6 w-6 items-center justify-center">
								<tab.icon className="h-5 w-5" />
							</span>
							<span className="w-full truncate text-center">
								{tab.name}
							</span>
						</Link>
					);
				})}
			</div>
		</nav>
	);
}
