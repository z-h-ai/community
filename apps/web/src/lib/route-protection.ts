/**
 * Route protection table for the Next.js middleware (apps/web/middleware.ts).
 *
 * Every entry is matched against the pathname with locale prefixes stripped
 * (the middleware strips them before evaluating auth requirements). A match
 * means the route requires an authenticated session; the middleware then
 * redirects unauthenticated visitors to /auth/login with a redirectTo.
 *
 * DEF-SHELL-001 (B3): /tasks/create, /tasks/mine, /orgs/[slug]/apply,
 * /orgs/[slug]/invite-member, /templates/[templateId]/edit and
 * /events/series/manage/** were previously unprotected and only relied on
 * in-page client-side redirects. They are now covered so protection is
 * symmetric. Existing entries must never be removed or narrowed.
 *
 * DEF-ACCOUNT-005 (B4): /chatbot is an authenticated-only page (AI chats
 * API is behind authMiddleware) but was the last (account) group route with
 * neither middleware coverage nor an in-page session gate — anonymous visits
 * hit an opaque "Failed to fetch chats" error instead of the login redirect.
 * Covered here so the account-side protection is symmetric with the rest of
 * the group; the page itself adds a server-side gate in the same ticket.
 */
export const protectedRouteMatchers = [
	/^\/me(\/|$)/,
	/^\/settings(\/|$)/,
	/^\/admin(\/|$)/,
	/^\/notifications(\/|$)/,
	/^\/events\/create(\/|$)/,
	/^\/events\/[^/]+\/(edit|manage|communications)(\/|$)/,
	/^\/projects\/create(\/|$)/,
	/^\/projects\/[^/]+\/edit(\/|$)/,
	/^\/orgs\/[^/]+\/manage(\/|$)/,
	// DEF-ORG-005 (B3): the org settings console relied solely on its
	// layout-level guard (session + org admin). Covering it here matches
	// the top-level /settings entry: login first (with redirectTo), the
	// layout keeps the org-admin gating. Admin-only tightening.
	/^\/orgs\/[^/]+\/settings(\/|$)/,
	// DEF-SHELL-001: previously orphaned authenticated paths.
	/^\/tasks\/create(\/|$)/,
	/^\/tasks\/mine(\/|$)/,
	/^\/orgs\/[^/]+\/apply(\/|$)/,
	/^\/orgs\/[^/]+\/invite-member(\/|$)/,
	/^\/templates\/[^/]+\/edit(\/|$)/,
	// Covers /events/series/manage, /events/series/manage/create and
	// /events/series/manage/[seriesId]/edit.
	/^\/events\/series\/manage(\/|$)/,
	// DEF-ACCOUNT-005: AI 聊天页此前是 (account) 组内唯一既无 middleware
	// 覆盖也无页内会话门的登录态页（匿名直访落「获取会话失败」错误页）。
	/^\/chatbot(\/|$)/,
] as const;

export function isProtectedRoute(pathname: string): boolean {
	return protectedRouteMatchers.some((matcher) => matcher.test(pathname));
}

/**
 * DEF-ORG-002 (B3): /orgs/[slug]/manage is a ghost route — the management
 * pages moved to /orgs/[slug]/settings/** and the public org page now lives
 * at /orgs/[slug], but the middleware still references /manage as the 307
 * target for the requireOrganization root redirect and the legacy /app
 * migration chain. The protection entry above stays (never remove/narrow),
 * and the middleware resolves surviving /manage deep links to the real
 * organization page with this alias.
 *
 * Returns the alias target ("/orgs/[slug]") or null when the pathname is
 * not a /manage deep link. The trailing "/manage" segment is dropped;
 * deeper legacy segments have no real route either side of the migration.
 */
export function resolveOrgManageAlias(pathname: string): string | null {
	const match = /^\/orgs\/([^/]+)\/manage(?:\/|$)/.exec(pathname);
	return match ? `/orgs/${match[1]}` : null;
}
