"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { Logo } from "@community/ui/shared/Logo";

import { cn } from "@community/lib-shared/utils";

const NAV_ITEMS = [
	{ key: "events", href: "/events" },
	{ key: "projects", href: "/projects" },
	{ key: "orgs", href: "/orgs" },
	{ key: "tasks", href: "/tasks" },
	{ key: "docs", href: "/docs" },
] as const;

const LOCALE_PREFIX_PATTERN = /^\/[a-z]{2}(?:-[A-Z]{2})?(?=\/|$)/;

/**
 * Huahuo topbar: sticky 68px blurred bar with hairline bottom, nav on the right
 * (style.css .topbar; mobile 56px). Desktop-only nav — mobile uses the tab island.
 */
export function HhTopbar() {
	const pathname = usePathname();
	const t = useTranslations("tab_nav");

	const normalizedPathname =
		pathname.replace(LOCALE_PREFIX_PATTERN, "") || "/";
	const labelMap: Record<string, string> = {
		events: t("events"),
		projects: t("projects"),
		orgs: t("organizations"),
		tasks: t("tasks"),
		docs: t("docs"),
	};

	const isActive = (href: string) =>
		normalizedPathname === href ||
		normalizedPathname.startsWith(`${href}/`);

	return (
		<header className="sticky top-0 z-40 border-b border-hh-line bg-[rgba(250,250,248,.88)] backdrop-blur-[14px]">
			<div className="mx-auto flex h-14 max-w-[1120px] items-center gap-1 px-4 lg:h-[68px] lg:px-8">
				<Link
					href="/"
					className="inline-flex items-center rounded-hh-icon outline-none focus-visible:shadow-[0_0_0_3px_rgba(217,119,87,.15)]"
				>
					<Logo className="[&_img]:h-[22px]" />
				</Link>
				<nav
					aria-label="Main"
					className="ml-auto hidden items-center gap-1 lg:flex"
				>
					{NAV_ITEMS.map((item) => (
						<Link
							key={item.href}
							href={item.href}
							className={cn(
								"inline-flex h-9 items-center rounded-[10px] px-[14px] text-sm font-semibold transition-colors duration-150 ease-hh",
								isActive(item.href)
									? "bg-hh-fill text-hh-ink"
									: "text-hh-muted hover:bg-hh-fill hover:text-hh-ink",
							)}
						>
							{labelMap[item.key]}
						</Link>
					))}
					<span
						aria-hidden
						className="mx-2.5 h-[22px] w-px bg-hh-line"
					/>
					<Link
						href="/auth/login"
						className={cn(
							"inline-flex h-9 items-center gap-2 rounded-hh-pill py-0 pr-3 pl-1.5 text-sm font-semibold transition-colors duration-150 ease-hh",
							isActive("/auth")
								? "bg-hh-fill text-hh-ink"
								: "text-hh-muted hover:bg-hh-fill hover:text-hh-ink",
						)}
					>
						{t("login")}
					</Link>
				</nav>
				<Link
					href="/auth/login"
					className="ml-auto inline-flex h-9 items-center rounded-hh-pill bg-hh-ink px-4 text-sm font-semibold text-white transition-colors ease-hh hover:bg-hh-ink-2 lg:hidden"
				>
					{t("login")}
				</Link>
			</div>
		</header>
	);
}
