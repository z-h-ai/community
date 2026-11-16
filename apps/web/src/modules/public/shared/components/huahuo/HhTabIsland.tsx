"use client";

import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@community/lib-shared/utils";

const LOCALE_PREFIX_PATTERN = /^\/[a-z]{2}(?:-[A-Z]{2})?(?=\/|$)/;

/**
 * Huahuo floating tab island (mobile only): white surface, 24px radius, shadow-lg,
 * fixed 12px from the edges with safe-area inset; active tab = orange text on
 * orange-soft (style.css .tabbar). Guest tabs — full TabBar business logic stays
 * on legacy layouts.
 */
export function HhTabIsland() {
	const pathname = usePathname();
	const t = useTranslations("tab_nav");

	const normalizedPathname =
		pathname.replace(LOCALE_PREFIX_PATTERN, "") || "/";
	const tabs = [
		{ key: "discover", href: "/", label: t("discover"), exact: true },
		{ key: "docs", href: "/docs", label: t("docs"), exact: false },
		{ key: "login", href: "/auth/login", label: t("login"), exact: false },
	] as const;

	const isActive = (href: string, exact: boolean) =>
		exact
			? normalizedPathname === href
			: normalizedPathname.startsWith(href);

	return (
		<nav
			aria-label="Mobile"
			className="fixed inset-x-3 bottom-[calc(12px+env(safe-area-inset-bottom))] z-50 grid grid-cols-3 items-end rounded-hh-card bg-hh-surface p-1.5 shadow-hh-lg lg:hidden"
		>
			{tabs.map((tab) => (
				<Link
					key={tab.href}
					href={tab.href}
					className={cn(
						"flex flex-col items-center gap-0.5 rounded-hh-input py-1 text-[11px] font-semibold transition-colors duration-200 ease-hh",
						isActive(tab.href, tab.exact)
							? "bg-hh-orange-soft text-hh-orange"
							: "text-hh-muted",
					)}
				>
					<b className="grid h-6 place-items-center font-normal">
						<span
							aria-hidden
							className={cn(
								"block size-1.5 rounded-full",
								isActive(tab.href, tab.exact)
									? "bg-hh-orange"
									: "bg-hh-line",
							)}
						/>
					</b>
					{tab.label}
				</Link>
			))}
		</nav>
	);
}
