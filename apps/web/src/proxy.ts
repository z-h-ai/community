import { config as appConfig } from "@community/config";
import { shouldRegisterWeChatOAuth } from "@community/lib-server/auth/lib/wechat-login-flag";
import { isWeChatPlaceholderEmail } from "@community/lib-shared/auth/wechat-placeholder";
import {
	getOrganizationsForSession,
	getSession,
} from "@community/lib-shared/middleware-helpers";
import { type NextRequest, NextResponse } from "next/server";
import { withQuery } from "ufo";

import {
	isProtectedRoute,
	resolveOrgManageAlias,
} from "@/lib/route-protection";
import { pickSafeRedirectPath } from "@/lib/safe-redirect-path";

/** 匿名访客公开页不查会话；仅当请求带 better-auth 会话 cookie 时才在公开页补查 */
function hasSessionCookie(req: NextRequest): boolean {
	return req.cookies
		.getAll()
		.some((cookie) => cookie.name.endsWith(".session_token"));
}

/**
 * 静态资源与元数据图标的路径（如 /icon.png、/og-image.png）。临时账号闸门只管页面：
 * 这类请求不是「在用站」，拦它只会让浏览器反复重试图标，每次都多查一遍会话。
 */
const staticLikePathPattern =
	/\.(?:png|jpe?g|gif|svg|webp|avif|ico|bmp|css|js|mjs|map|txt|xml|json|woff2?|ttf|otf|eot|mp4|webm|mp3|pdf|zip)$/i;

const localePrefixPattern = new RegExp(
	`^/(${Object.keys(appConfig.i18n.locales).join("|")})(?=/|$)`,
);

function stripLocalePrefix(pathname: string) {
	const stripped = pathname.replace(localePrefixPattern, "");
	return stripped === "" ? "/" : stripped;
}

function mapLegacyAppPath(pathname: string) {
	if (!pathname.startsWith("/app")) {
		return null;
	}

	if (pathname === "/app" || pathname === "/app/") {
		return { pathname: "/" };
	}

	if (pathname === "/app/events") {
		return { pathname: "/events", query: { tab: "my" } };
	}

	if (pathname === "/app/projects") {
		return { pathname: "/projects", query: { tab: "my" } };
	}

	if (pathname === "/app/tasks") {
		return { pathname: "/tasks", query: { tab: "my" } };
	}

	if (pathname.startsWith("/app/profile")) {
		return { pathname: pathname.replace("/app/profile", "/me") };
	}

	if (pathname.startsWith("/app/settings")) {
		return { pathname: pathname.replace("/app", "") };
	}

	if (pathname.startsWith("/app/admin")) {
		return { pathname: pathname.replace("/app", "") };
	}

	if (pathname.startsWith("/app/notifications")) {
		return { pathname: pathname.replace("/app", "") };
	}

	if (pathname.startsWith("/app/events/")) {
		return { pathname: pathname.replace("/app", "") };
	}

	if (pathname.startsWith("/app/projects/")) {
		return { pathname: pathname.replace("/app", "") };
	}

	if (pathname.startsWith("/app/tasks/")) {
		return { pathname: pathname.replace("/app", "") };
	}

	const orgMatch = pathname.match(/^\/app\/([^/]+)(\/.*)?$/);
	if (orgMatch) {
		const slug = orgMatch[1];
		const rest = orgMatch[2] ?? "";
		// DEF-ORG-002（B3）：/orgs/:slug/manage 是幽灵路由（页面已迁走），
		// legacy /app 迁移链改指真实组织页 /orgs/:slug。
		return { pathname: `/orgs/${slug}${rest}` };
	}

	return { pathname: pathname.replace("/app", "") };
}

export async function proxy(req: NextRequest) {
	const { pathname, origin } = req.nextUrl;

	const response = NextResponse.next();

	if (localePrefixPattern.test(pathname)) {
		const redirectUrl = req.nextUrl.clone();
		redirectUrl.pathname = stripLocalePrefix(pathname);
		return NextResponse.redirect(redirectUrl, 301);
	}

	const legacyAppRedirect = mapLegacyAppPath(pathname);
	if (legacyAppRedirect) {
		const redirectUrl = req.nextUrl.clone();
		redirectUrl.pathname = legacyAppRedirect.pathname;
		if (legacyAppRedirect.query) {
			for (const [key, value] of Object.entries(
				legacyAppRedirect.query,
			)) {
				redirectUrl.searchParams.set(key, value);
			}
		}
		return NextResponse.redirect(redirectUrl, 301);
	}

	const requiresAuth = isProtectedRoute(pathname);
	const isStaticLike = staticLikePathPattern.test(pathname);

	const shouldFetchSession =
		pathname.startsWith("/auth") ||
		requiresAuth ||
		(hasSessionCookie(req) && !isStaticLike) ||
		(appConfig.organizations.requireOrganization && pathname === "/");
	const session = shouldFetchSession ? await getSession(req) : null;

	// WX-LAUNCH-01：微信首次登录拿到的「临时账号」（占位邮箱、无手机号）必须先完成
	// 绑定才能使用站点：无论是按返回/点 logo 离开绑定页，还是放弃后再次点击「微信
	// 登录」（better-auth 仅首次注册用 newUserCallbackURL，二次登录回 callbackURL），
	// 一律在此收口送回 /auth/bind-phone 并保留原去向。开关关闭（含紧急停机）时放行，
	// 避免把历史临时会话卡在 404 的绑定接口上。
	const isWeChatPlaceholderSession = Boolean(
		shouldRegisterWeChatOAuth() &&
			session?.user?.id &&
			!session.user.phoneNumber &&
			isWeChatPlaceholderEmail(session.user.email),
	);

	if (isWeChatPlaceholderSession) {
		if (
			pathname === "/auth/bind-phone" ||
			// 隐私政策 / 用户协议对还没完成绑定的用户同样可读（绑定页页脚有入口）
			pathname.startsWith("/legal/") ||
			staticLikePathPattern.test(pathname)
		) {
			return response;
		}
		const legacyPrefixFree = (value: string | null) =>
			value === "/app" ? null : value;
		const redirectTarget = pathname.startsWith("/auth")
			? pickSafeRedirectPath(
					[
						legacyPrefixFree(
							req.nextUrl.searchParams.get("redirectTo"),
						),
						legacyPrefixFree(
							req.nextUrl.searchParams.get("callbackUrl"),
						),
					],
					"/",
				)
			: `${pathname}${req.nextUrl.search}`;
		const bindPath =
			redirectTarget &&
			redirectTarget !== "/" &&
			!redirectTarget.startsWith("/auth/")
				? withQuery("/auth/bind-phone", { redirectTo: redirectTarget })
				: "/auth/bind-phone";
		return NextResponse.redirect(new URL(bindPath, origin));
	}

	if (pathname.startsWith("/auth")) {
		if (
			session &&
			pathname !== "/auth/reset-password" &&
			pathname !== "/auth/bind-phone"
		) {
			// TEAM-QR-01：redirectTo / callbackUrl 来自 URL，只接受站内相对路径
			// （原样交给 new URL(x, origin) 是开放重定向：https://evil.com、
			// //evil.com、/\evil.com 都会被带离本站）。非法值视同未传，回落默认落点。
			// "/app" 是 legacy 前缀（上方 mapLegacyAppPath 负责改写），不作回跳目标。
			const legacyPrefixFree = (value: string | null) =>
				value === "/app" ? null : value;
			const redirectUrl = pickSafeRedirectPath(
				[
					legacyPrefixFree(
						req.nextUrl.searchParams.get("redirectTo"),
					),
					legacyPrefixFree(
						req.nextUrl.searchParams.get("callbackUrl"),
					),
				],
				appConfig.auth.redirectAfterSignIn,
			);
			return NextResponse.redirect(new URL(redirectUrl, origin));
		}

		return response;
	}

	if (requiresAuth) {
		if (!session) {
			return NextResponse.redirect(
				new URL(
					withQuery("/auth/login", {
						redirectTo: `${pathname}${req.nextUrl.search}`,
					}),
					origin,
				),
			);
		}

		if (
			appConfig.users.enableOnboarding &&
			!session.user?.onboardingComplete &&
			pathname !== "/onboarding"
		) {
			return NextResponse.redirect(
				new URL(
					withQuery("/onboarding", {
						redirectTo: `${pathname}${req.nextUrl.search}`,
					}),
					origin,
				),
			);
		}
	}

	if (session) {
		const userLocale = session.user?.locale;
		let locale = req.cookies.get(appConfig.i18n.localeCookieName)?.value;
		if (!locale || (userLocale && locale !== userLocale)) {
			locale = userLocale ?? appConfig.i18n.defaultLocale;
			response.cookies.set(appConfig.i18n.localeCookieName, locale);
		}
	}

	if (!appConfig.ui.public.enabled) {
		return NextResponse.redirect(new URL("/", origin));
	}

	// DEF-ORG-002（B3）：/orgs/:slug/manage 是幽灵路由（管理面已迁
	// /orgs/:slug/settings/**，组织主页迁 /orgs/:slug）。保护表条目保留
	//（未登录仍先登录，只收紧不放宽），已登录的存量 /manage 深链在此
	// 307 到真实组织页，避免 requireOrganization 主入口与书签链落 404。
	const orgManageAlias = resolveOrgManageAlias(pathname);
	if (orgManageAlias) {
		const redirectUrl = req.nextUrl.clone();
		redirectUrl.pathname = orgManageAlias;
		return NextResponse.redirect(redirectUrl, 307);
	}

	if (
		appConfig.organizations.enable &&
		appConfig.organizations.requireOrganization &&
		session &&
		pathname === "/"
	) {
		const organizations = await getOrganizationsForSession(req);
		const organization =
			organizations.find(
				(org) => org.id === session.session?.activeOrganizationId,
			) || organizations[0];

		return NextResponse.redirect(
			new URL(
				// DEF-ORG-002（B3）：落点从幽灵路由 /orgs/:slug/manage 改为
				// 真实组织页 /orgs/:slug（原 307 目标已 404）。
				organization
					? `/orgs/${organization.slug}`
					: "/orgs/new-organization",
				origin,
			),
		);
	}

	return response;
}

export const config = {
	matcher: [
		"/((?!api|image-proxy|images|fonts|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt).*)",
	],
};
