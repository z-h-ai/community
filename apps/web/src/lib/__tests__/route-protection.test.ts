import { describe, expect, it } from "vitest";

import { isProtectedRoute } from "../route-protection";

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
});
