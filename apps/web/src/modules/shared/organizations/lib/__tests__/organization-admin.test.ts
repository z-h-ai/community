import { describe, expect, it } from "vitest";

import { isOrganizationAdmin } from "@community/lib-shared/auth/lib/helper";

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

/**
 * CROSS-07（B3）helper 本体：lib-shared `isOrganizationAdmin` 平台角色
 * 旁路移除后的口径——平台 admin/super_admin 非成员不再判管理员，
 * 组织成员 owner/admin 判定不回归。
 */
describe("isOrganizationAdmin（lib-shared helper，CROSS-07 收紧后）", () => {
	const org = (members: Array<{ userId?: string; role?: string }>) => ({
		members,
	});

	it("平台 admin/super_admin 非组织成员 → false（旁路移除）", () => {
		expect(
			isOrganizationAdmin(org([{ userId: "u-2", role: "member" }]), {
				id: "u-1",
				role: "admin",
			}),
		).toBe(false);
		expect(
			isOrganizationAdmin(org([]), { id: "u-1", role: "super_admin" }),
		).toBe(false);
		expect(isOrganizationAdmin(null, { id: "u-1", role: "admin" })).toBe(
			false,
		);
	});

	it("组织成员 owner/admin → true（不回归）", () => {
		expect(
			isOrganizationAdmin(
				org([
					{ userId: "u-1", role: "owner" },
					{ userId: "u-2", role: "member" },
				]),
				{ id: "u-1", role: undefined },
			),
		).toBe(true);
		expect(
			isOrganizationAdmin(org([{ userId: "u-2", role: "admin" }]), {
				id: "u-2",
			}),
		).toBe(true);
	});

	it("组织普通成员/非成员 → false", () => {
		expect(
			isOrganizationAdmin(org([{ userId: "u-1", role: "member" }]), {
				id: "u-1",
				role: "admin",
			}),
		).toBe(false);
		expect(
			isOrganizationAdmin(org([{ userId: "u-2", role: "owner" }]), {
				id: "u-9",
			}),
		).toBe(false);
	});

	it("平台 admin 兼具组织 owner 成员身份 → true（成员身份优先口径）", () => {
		expect(
			isOrganizationAdmin(org([{ userId: "u-1", role: "owner" }]), {
				id: "u-1",
				role: "super_admin",
			}),
		).toBe(true);
	});
});
