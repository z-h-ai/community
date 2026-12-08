"use client";

import { isNavItemActive } from "@/modules/public/shared/lib/nav-active";
import { cn } from "@community/lib-shared/utils";
import { useSession } from "@shared/auth/hooks/use-session";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef } from "react";

const CATEGORY_ROUTES = [
	{ key: "events", href: "/events" },
	{ key: "projects", href: "/projects" },
	// HH-ITER-R2 B3：作品广场（/works）新增项；「作品」(projects 作品集) 不动
	{ key: "works", href: "/works" },
	{ key: "orgs", href: "/orgs" },
	{ key: "tasks", href: "/tasks" },
	{ key: "posts", href: "/posts" },
] as const;

/**
 * 移动端栏目滚动条（花火化）· 工单 IMPL-S-01（C-02 裁决建议）
 *
 * 功能与出现位置保持不变（CLAUDE.md 业务规则：列表页与组织详情页出现），
 * 视觉按值表推导：
 * - 栏目项 = .pills 语言（style.css:68-73）：高 32px、padding 0 14px、圆角 999px、
 *   13px/600、surface 底 + --shadow；hover 底 fill；选中 = ink 底白字
 *   （§1.3/C-04：内容区控件选中一律 ink，非 orange）。
 * - 吸顶容器 = .tabs 毛玻璃（style.css:389）：rgba(250,250,248,.94) + blur 10px
 *   + 0 8px 12px -10px rgba(20,20,19,.12)；容器圆角 24px（.card 语言，无源参考·推导）。
 * - 顶栏接入：sticky top 由 layout 侧（S-02）经 className 传入（如 "top-14"），
 *   本组件默认保持 top-0 不变，避免在 TopBar 接线前出现空档。
 */

const LIST_PREFIXES = CATEGORY_ROUTES.map((r) => r.href);

export function MobileCategoryNav({ className }: { className?: string }) {
	const pathname = usePathname();
	const t = useTranslations("tab_nav");
	const { user } = useSession();

	const { data: userOrgsData } = useQuery({
		queryKey: ["user-organizations-mobile-category-nav"],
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

	const preferredOrgSlug =
		typeof window === "undefined"
			? null
			: localStorage.getItem("preferred-org-slug");

	const resolvedOrgSlug = hasOrgs
		? preferredOrgSlug &&
			userOrgs.some((o: { slug: string }) => o.slug === preferredOrgSlug)
			? preferredOrgSlug
			: userOrgs[0].slug
		: null;

	// 站点未启用 locale 前缀路由（/zh/me 实测 404）；原两位字母前缀正则会把
	// /me 误剥成首页、/me/bookmarks 误剥成 /bookmarks，故直接透传 pathname。
	const normalizedPathname = useMemo(() => pathname || "/", [pathname]);

	const isListPage = LIST_PREFIXES.some(
		(prefix) =>
			normalizedPathname === prefix ||
			normalizedPathname === `${prefix}/`,
	);

	const router = useRouter();
	// SHELL-S1（DEF-SHELL-NAV-02）：段边界统一口径（nav-active），
	// 裸 startsWith 会把 /events-extra 之类前缀撞名路径误纳入栏目。
	const currentIndex = CATEGORY_ROUTES.findIndex((r) =>
		isNavItemActive(normalizedPathname, r.href),
	);

	const touchRef = useRef<{
		startX: number;
		startY: number;
		lastX: number;
		locked: boolean | null;
	} | null>(null);
	const swipedRef = useRef(false);

	const handleSwipe = useCallback(
		(direction: "left" | "right") => {
			if (currentIndex === -1) return;
			const nextIndex =
				direction === "left" ? currentIndex + 1 : currentIndex - 1;
			if (nextIndex < 0 || nextIndex >= CATEGORY_ROUTES.length) return;
			const targetRoute = CATEGORY_ROUTES[nextIndex];
			const targetHref =
				targetRoute.key === "orgs" && resolvedOrgSlug
					? `/orgs/${resolvedOrgSlug}`
					: targetRoute.href;
			router.push(targetHref);
		},
		[currentIndex, resolvedOrgSlug, router],
	);

	useEffect(() => {
		if (!isListPage) return;

		const onTouchStart = (e: TouchEvent) => {
			const touch = e.touches[0];
			touchRef.current = {
				startX: touch.clientX,
				startY: touch.clientY,
				lastX: touch.clientX,
				locked: null,
			};
			swipedRef.current = false;
		};

		const onTouchMove = (e: TouchEvent) => {
			if (!touchRef.current || swipedRef.current) return;
			const touch = e.touches[0];
			const dx = touch.clientX - touchRef.current.startX;
			const dy = touch.clientY - touchRef.current.startY;

			// Determine swipe direction lock on first significant movement
			if (
				touchRef.current.locked === null &&
				(Math.abs(dx) > 10 || Math.abs(dy) > 10)
			) {
				touchRef.current.locked = Math.abs(dx) > Math.abs(dy);
			}

			touchRef.current.lastX = touch.clientX;
		};

		const onTouchEnd = () => {
			if (!touchRef.current || swipedRef.current) return;
			const dx = touchRef.current.lastX - touchRef.current.startX;
			const isHorizontalLock = touchRef.current.locked === true;
			touchRef.current = null;

			// Only trigger if we locked to horizontal direction and moved enough
			if (isHorizontalLock && Math.abs(dx) > 50) {
				swipedRef.current = true;
				handleSwipe(dx < 0 ? "left" : "right");
			}
		};

		document.addEventListener("touchstart", onTouchStart, {
			passive: true,
		});
		document.addEventListener("touchmove", onTouchMove, { passive: true });
		document.addEventListener("touchend", onTouchEnd, { passive: true });
		return () => {
			document.removeEventListener("touchstart", onTouchStart);
			document.removeEventListener("touchmove", onTouchMove);
			document.removeEventListener("touchend", onTouchEnd);
		};
	}, [isListPage, handleSwipe]);

	const shouldShowOnOrgDetailPage = /^\/orgs\/[^/]+/.test(normalizedPathname);

	if (!isListPage && !shouldShowOnOrgDetailPage) {
		return null;
	}

	const labelMap: Record<string, string> = {
		events: t("events"),
		projects: t("projects"),
		works: t("works"),
		orgs: t("organizations"),
		tasks: t("tasks"),
		posts: t("posts"),
	};

	return (
		<div className={cn("sticky top-0 z-30 px-3 pt-3 lg:hidden", className)}>
			<div className="scrollbar-hide no-scrollbar flex gap-2 overflow-x-auto rounded-[24px] border border-hh-line bg-hh-glass-tabs px-3 py-2 shadow-hh-tabs backdrop-blur-[10px]">
				{CATEGORY_ROUTES.map(({ key, href }) => {
					const isActive = isNavItemActive(normalizedPathname, href);
					const targetHref =
						key === "orgs" && resolvedOrgSlug
							? `/orgs/${resolvedOrgSlug}`
							: href;
					return (
						<Link
							key={key}
							href={targetHref}
							aria-current={isActive ? "page" : undefined}
							className={cn(
								// DEF-PUB-025：视觉保持 .pills 32px 高度，触控热区经伪元素扩至
								// ≥44px（form-factor-adaptation / WCAG 2.5.5）
								"spring-press relative flex h-8 shrink-0 items-center rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-200 ease-hh before:absolute before:inset-x-0 before:-inset-y-1.5 before:rounded-full before:content-['']",
								isActive
									? "bg-hh-selected text-hh-white"
									: "bg-hh-surface text-hh-muted shadow-hh hover:bg-hh-fill hover:text-hh-ink",
							)}
						>
							{labelMap[key]}
						</Link>
					);
				})}
			</div>
		</div>
	);
}
