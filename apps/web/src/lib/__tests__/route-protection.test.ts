import { describe, expect, it } from "vitest";

import { isProtectedRoute, resolveOrgManageAlias } from "../route-protection";

describe("route-protection (middleware 保护表)", () => {
	describe("DEF-SHELL-001 新增 6 条保护路径", () => {
		const orphanPaths = [
			"/tasks/create",
			"/tasks/mine",
			"/orgs/my-org/apply",
			"/orgs/my-org/invite-member",
			"/templates/tpl-123/edit",
			"/events/series/manage",
			"/events/series/manage/create",
			"/events/series/manage/series-1/edit",
		];

		it.each(orphanPaths)(
			"未登录直访 %s 必须命中保护表（redirect 登录）",
			(pathname) => {
				expect(isProtectedRoute(pathname)).toBe(true);
			},
		);
	});

	describe("既有保护不得放宽（红线回归）", () => {
		const legacyProtectedPaths = [
			"/me",
			"/me/settings",
			"/settings",
			"/admin",
			"/admin/users",
			"/notifications",
			"/events/create",
			"/events/event-1/edit",
			"/events/event-1/manage",
			"/events/event-1/communications",
			"/projects/create",
			"/projects/project-1/edit",
			"/orgs/my-org/manage",
			"/orgs/my-org/manage/members",
		];

		it.each(legacyProtectedPaths)("%s 仍受保护（不得放宽）", (pathname) => {
			expect(isProtectedRoute(pathname)).toBe(true);
		});
	});

	describe("公开路径不得误伤", () => {
		const publicPaths = [
			"/",
			"/auth/login",
			"/events",
			"/events/event-1",
			"/projects",
			"/projects/project-1",
			"/orgs",
			"/orgs/my-org",
			"/orgs/new-organization",
			"/tasks",
			"/tasks/task-1",
			"/templates",
			"/templates/tpl-123",
			"/posts",
			"/events/series",
			"/events/series/series-1",
			"/onboarding",
		];

		it.each(publicPaths)("%s 保持公开（不新增拦截）", (pathname) => {
			expect(isProtectedRoute(pathname)).toBe(false);
		});
	});

	describe("DEF-ORG-005 org 设置台补 middleware 保护（不对称收敛）", () => {
		const orgSettingsPaths = [
			"/orgs/my-org/settings",
			"/orgs/my-org/settings/",
			"/orgs/my-org/settings/general",
			"/orgs/my-org/settings/members",
			"/orgs/my-org/settings/emails/dashboard",
			"/orgs/my-org/settings/emails/analytics",
			"/orgs/my-org/settings/emails/campaigns",
			"/orgs/my-org/settings/danger-zone",
		];

		it.each(orgSettingsPaths)(
			"未登录直访 %s 必须命中保护表（redirect 登录，layout 续管 org-admin）",
			(pathname) => {
				expect(isProtectedRoute(pathname)).toBe(true);
			},
		);

		it.each(["/orgs/my-org", "/orgs/new-organization"])(
			"%s 仍保持公开（收紧不误伤）",
			(pathname) => {
				expect(isProtectedRoute(pathname)).toBe(false);
			},
		);
	});

	describe("DEF-ACCOUNT-005 account 侧 middleware 不对称收敛（/chatbot）", () => {
		it("未登录直访 /chatbot 必须命中保护表（redirect 登录）", () => {
			expect(isProtectedRoute("/chatbot")).toBe(true);
		});

		it.each(["/chatbot/", "/chatbot/sub"])(
			"%s 深链同样命中保护表",
			(pathname) => {
				expect(isProtectedRoute(pathname)).toBe(true);
			},
		);

		it.each(["/me/followers", "/me/interactive-users"])(
			"%s 仍受 /me 规则保护（不得放宽）",
			(pathname) => {
				expect(isProtectedRoute(pathname)).toBe(true);
			},
		);
	});

	describe("DEF-ORG-002 幽灵路由 /orgs/[slug]/manage 别名收敛", () => {
		it.each([
			["/orgs/my-org/manage", "/orgs/my-org"],
			["/orgs/my-org/manage/", "/orgs/my-org"],
			["/orgs/my-org/manage/members", "/orgs/my-org"],
		])("存量深链 %s 307 别名到 %s", (pathname, expected) => {
			expect(resolveOrgManageAlias(pathname)).toBe(expected);
		});

		it.each([
			"/orgs/my-org",
			"/orgs/my-org/settings/members",
			"/orgs/manage",
			"/orgs",
			"/events/event-1/manage",
			"/events/series/manage",
			"/",
		])("非 manage 深链 %s 不触发别名（行为零变化）", (pathname) => {
			expect(resolveOrgManageAlias(pathname)).toBeNull();
		});

		it("/orgs/[slug]/manage 保护条目保留（登录门槛不放宽）", () => {
			expect(isProtectedRoute("/orgs/my-org/manage")).toBe(true);
		});
	});
});
