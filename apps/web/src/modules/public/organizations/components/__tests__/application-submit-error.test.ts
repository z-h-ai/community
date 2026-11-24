import { describe, expect, it } from "vitest";

import { resolveApplicationSubmitError } from "../application-submit-shared";

// DEF-ORG-001（B2）：POST /api/organizations/applications 400 错误文案
// 归一成提交反馈（纯函数口径，真实请求行为由 Playwright E2E 采证）。
describe("resolveApplicationSubmitError", () => {
	it("已成员文案映射为 member", () => {
		expect(
			resolveApplicationSubmitError(
				400,
				"Already a member of this organization",
			),
		).toBe("member");
	});

	it("重复申请文案映射为 duplicate", () => {
		expect(
			resolveApplicationSubmitError(400, "Application already submitted"),
		).toBe("duplicate");
	});

	it("其余 400 与空文案映射为 generic", () => {
		expect(resolveApplicationSubmitError(400, "请填写邀请人")).toBe(
			"generic",
		);
		expect(resolveApplicationSubmitError(400, undefined)).toBe("generic");
	});

	it("非 400 状态即使含已成员文案也映射为 generic", () => {
		expect(
			resolveApplicationSubmitError(
				500,
				"Already a member of this organization",
			),
		).toBe("generic");
	});
});
