import { isNavItemActive } from "../nav-active";

/**
 * SHELL-S1（DEF-SHELL-NAV-02）：全站导航选中统一口径单测。
 * 缺陷背景：TopBar/MobileCategoryNav 裸 startsWith 让 /members 误亮
 * 账号胶囊（isActive("/me")），1440×900 真实浏览器复现（aria-current
 * 误标 + bg-hh-fill 视觉误亮）。
 */
describe("isNavItemActive（SHELL-S1 段边界统一口径）", () => {
	it("D-01 回归：/members 不命中 /me（裸 startsWith 会误亮账号胶囊）", () => {
		expect(isNavItemActive("/members", "/me")).toBe(false);
		expect(isNavItemActive("/members/x", "/me")).toBe(false);
	});

	it("/me 与子页命中 /me（账号胶囊正常亮）", () => {
		expect(isNavItemActive("/me", "/me")).toBe(true);
		expect(isNavItemActive("/me/settings", "/me")).toBe(true);
		expect(isNavItemActive("/me/bookmarks", "/me")).toBe(true);
	});

	it("栏目页与详情页命中、撞名前缀不命中", () => {
		expect(isNavItemActive("/events", "/events")).toBe(true);
		expect(isNavItemActive("/events/123", "/events")).toBe(true);
		expect(isNavItemActive("/eventsx", "/events")).toBe(false);
		expect(isNavItemActive("/events-extra/sub", "/events")).toBe(false);
	});

	it("exact：仅整段相等（首页/关于等无子页入口）", () => {
		expect(isNavItemActive("/", "/", true)).toBe(true);
		expect(isNavItemActive("/events", "/", true)).toBe(false);
		expect(isNavItemActive("/", "/orgs", true)).toBe(false);
	});

	it("根路径 / 不作为非 exact 前缀扩散", () => {
		// "/" 是任何路径的前缀——非 exact 时必须整段相等，不得全亮
		expect(isNavItemActive("/events", "/")).toBe(false);
		expect(isNavItemActive("/me", "/")).toBe(false);
	});

	it("TabBar 三页签互斥组合（登录态 home/events/me）", () => {
		const cases: Array<[string, string, boolean]> = [
			["/", "/", true],
			["/events", "/", false],
			["/events", "/events", true],
			["/events/abc", "/events", true],
			["/me", "/me", true],
			["/members", "/me", false],
			["/members", "/events", false],
		];
		for (const [pathname, href, expected] of cases) {
			const exact = href === "/";
			expect(isNavItemActive(pathname, href, exact)).toBe(expected);
		}
	});
});
