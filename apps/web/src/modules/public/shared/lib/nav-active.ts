/**
 * SHELL-S1（DEF-SHELL-NAV-02）：全站导航选中判定统一口径。
 *
 * SHELL-101 只修了 TabBar（isTabActive 段边界），TopBar isActive 与
 * MobileCategoryNav currentIndex/isActive 仍是裸 startsWith——访问
 * /members 时账号胶囊 isActive("/me") 误亮（aria-current + aria-[current=page]
 * 样式双误标，1440×900 /members 实测）。裸前缀还让未来任何互为前缀的
 * href 对（如 /settings 与 /settings-general）出现双亮。
 *
 * 统一规则（与 TabBar SHELL-101 同口径）：
 * - exact：仅整段相等（首页「/」、关于「/」等无子页入口）
 * - 其余：整段相等或后跟「/」（/events 命中 /events、/events/123，
 *   不命中 /events-extra）
 */
export function isNavItemActive(
	pathname: string,
	href: string,
	exact?: boolean,
): boolean {
	if (exact) return pathname === href;
	return pathname === href || pathname.startsWith(`${href}/`);
}
