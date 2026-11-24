import { describe, expect, it } from "vitest";

import {
	resolveApplicationSubmitError,
	resolveOrganizationFetchOutcome,
} from "../application-submit-shared";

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

// DEF-ORG-003（B3）：apply 页 by-slug 拉取结果归一——私有组织受邀人
// （apply 页已授权）在 GAP-06 口径下 404 不再死路，用页面服务端下发的
// 组织身份兜底（纯函数口径，真实请求行为由 Playwright E2E 采证）。
describe("resolveOrganizationFetchOutcome", () => {
	const fallback = { id: "org-1", name: "组织", slug: "org" };

	it("200 → ok（既有路径零变化）", () => {
		const data = { id: "org-1", name: "组织", slug: "org", members: [] };
		expect(resolveOrganizationFetchOutcome(200, data, fallback)).toEqual({
			kind: "ok",
			organization: data,
		});
	});

	it("404 + 页面兜底身份 → fallback（私有组织受邀人不再死路）", () => {
		const outcome = resolveOrganizationFetchOutcome(404, null, fallback);
		expect(outcome).toEqual({ kind: "fallback", organization: fallback });
	});

	it("404 无兜底 → notFound（真不存在维持原死路语义）", () => {
		expect(resolveOrganizationFetchOutcome(404, null, null)).toEqual({
			kind: "notFound",
		});
		expect(resolveOrganizationFetchOutcome(404, null, undefined)).toEqual({
			kind: "notFound",
		});
	});

	it("其他状态码 → keep（5xx/网络异常维持现状等待重试语义）", () => {
		expect(resolveOrganizationFetchOutcome(500, null, fallback)).toEqual({
			kind: "keep",
		});
		expect(resolveOrganizationFetchOutcome(403, null, fallback)).toEqual({
			kind: "keep",
		});
	});
});
