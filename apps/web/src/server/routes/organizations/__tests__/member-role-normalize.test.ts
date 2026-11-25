/**
 * DEF-ORG-006（B4）乙案收紧 + W4 加严单测
 *
 * 乙案：PATCH /:slug/members/:memberId/role 的角色 schema 不再接受 "core"
 * （该角色全站权限判定均只认 owner/admin，属历史半成品墓碑角色，不再新授；
 * 存量 core 成员展示面保留）。W4：邀请接受回填 normalizeInvitedMemberRole
 * 只放行 owner/admin/member，其余（含历史 "core"、null/undefined）归一 member。
 */
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { normalizeInvitedMemberRole } from "../router";

// 与 router.ts PATCH 角色端点一致（schemas 未导出，本地镜像；
// router-schemas.test.ts 同款先例）——若 router 侧回手写 "core"，
// 本镜像不会同步，且 normalize 测试 + grep 检查共同守口。
const MemberRoleSchema = z.object({
	role: z.enum(["member", "admin"]),
});

describe("DEF-ORG-006 · PATCH 角色 schema 不再接受 core", () => {
	it("member/admin 仍合法（既有行为零变化）", () => {
		expect(MemberRoleSchema.safeParse({ role: "member" }).success).toBe(
			true,
		);
		expect(MemberRoleSchema.safeParse({ role: "admin" }).success).toBe(
			true,
		);
	});

	it("core 被拒绝（不再可新授）", () => {
		expect(MemberRoleSchema.safeParse({ role: "core" }).success).toBe(
			false,
		);
	});
});

describe("DEF-ORG-006 · W4 邀请回填角色归一", () => {
	it("合法三值原样保留", () => {
		expect(normalizeInvitedMemberRole("owner")).toBe("owner");
		expect(normalizeInvitedMemberRole("admin")).toBe("admin");
		expect(normalizeInvitedMemberRole("member")).toBe("member");
	});

	it("历史墓碑角色（core 等）归一 member", () => {
		expect(normalizeInvitedMemberRole("core")).toBe("member");
		expect(normalizeInvitedMemberRole("legacy")).toBe("member");
	});

	it("空值归一 member", () => {
		expect(normalizeInvitedMemberRole(null)).toBe("member");
		expect(normalizeInvitedMemberRole(undefined)).toBe("member");
		expect(normalizeInvitedMemberRole("")).toBe("member");
	});
});
