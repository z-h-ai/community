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
	// DEF-SHELL-001: previously orphaned authenticated paths.
	/^\/tasks\/create(\/|$)/,
	/^\/tasks\/mine(\/|$)/,
	/^\/orgs\/[^/]+\/apply(\/|$)/,
	/^\/orgs\/[^/]+\/invite-member(\/|$)/,
	/^\/templates\/[^/]+\/edit(\/|$)/,
	// Covers /events/series/manage, /events/series/manage/create and
	// /events/series/manage/[seriesId]/edit.
	/^\/events\/series\/manage(\/|$)/,
] as const;

export function isProtectedRoute(pathname: string): boolean {
	return protectedRouteMatchers.some((matcher) => matcher.test(pathname));
}
