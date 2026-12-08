export const CATEGORY_PREFIXES = [
	"/events",
	"/projects",
	// HH-ITER-R2 B3：/works 作品广场纳入栏目口径（列表页显示移动栏目条）
	"/works",
	"/orgs",
	"/tasks",
	"/posts",
	"/members",
] as const;

export function getMobileHomeHref(_isAuthenticated: boolean) {
	// 花火原版「首页」指向站首页（huahuo-site app.js:309 index.html）
	return "/" as const;
}

export function getGuestTabKeys() {
	// 花火原版 3 项：首页 / 活动 / 我的（未登录→登录，huahuo-site app.js:309-313）
	return ["home", "events", "login"] as const;
}

export function getUserTabKeys() {
	// 花火原版 3 项：首页 / 活动 / 我的（登录后）
	return ["home", "events", "me"] as const;
}

export function isDiscoveryRoute(pathname: string) {
	return CATEGORY_PREFIXES.some((prefix) => pathname.startsWith(prefix));
}

export function shouldShowVisitorLoginBanner(isAuthenticated: boolean) {
	return !isAuthenticated;
}
