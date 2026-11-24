import { describe, expect, it } from "vitest";

import { isOrganizationAdminByMembership } from "../organization-admin";

/**
 * DEF-ORG-005（B3）× CROSS-07 调用侧对齐：org 页面级守卫只认组织成员
 * 角色（owner/admin），平台 admin/super_admin 旁路移除（helper 本体修复
 * 归 CROSS-07 票）。
 */
describe("isOrganizationAdminByMembership（CROSS-07 调用侧口径）", () => {
	const org = (members: Array<{ userId?: string; role?: string }>) => ({
		members,
	});

	it("组织 owner/admin 判定与原 helper 成员分支一致", () => {
		expect(
			isOrganizationAdminByMembership(
				org([
					{ userId: "u-1", role: "owner" },
					{ userId: "u-2", role: "member" },
				]),
				"u-1",
			),
		).toBe(true);
		expect(
			isOrganizationAdminByMembership(
				org([{ userId: "u-2", role: "admin" }]),
				"u-2",
			),
		).toBe(true);
	});

	it("普通成员与非成员不判管理员", () => {
		expect(
			isOrganizationAdminByMembership(
				org([{ userId: "u-1", role: "member" }]),
				"u-1",
			),
		).toBe(false);
		expect(
			isOrganizationAdminByMembership(
				org([{ userId: "u-1", role: "owner" }]),
				"u-9",
			),
		).toBe(false);
	});

	it("平台 admin/super_admin 无组织成员身份时不再判管理员（旁路移除）", () => {
		expect(
			isOrganizationAdminByMembership(
				org([{ userId: "u-1", role: "member" }]),
				"u-1",
			),
		).toBe(false);
		expect(isOrganizationAdminByMembership(org([]), "u-1")).toBe(false);
	});

	it("组织 owner/admin 且具平台角色仍判管理员（成员身份优先口径）", () => {
		expect(
			isOrganizationAdminByMembership(
				org([{ userId: "u-1", role: "owner" }]),
				"u-1",
			),
		).toBe(true);
	});

	it("空组织/空会话安全回落 false", () => {
		expect(isOrganizationAdminByMembership(null, "u-1")).toBe(false);
		expect(isOrganizationAdminByMembership(undefined, "u-1")).toBe(false);
		expect(isOrganizationAdminByMembership(org([]), null)).toBe(false);
		expect(isOrganizationAdminByMembership(org([]), undefined)).toBe(false);
		expect(isOrganizationAdminByMembership({ members: null }, "u-1")).toBe(
			false,
		);
	});
});
