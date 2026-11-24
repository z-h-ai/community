import { describe, expect, test, vi } from "vitest";

// DEF-ACCOUNT-001（B3）：TC-ACCOUNT-005 —— /projects/[projectId]/edit
// 服务端会话门槛。匿名直访必须 redirect 登录页（此前该页纯客户端渲染，
// 页壳/表单结构在客户端 fetch 401 兜底前已暴露）；登录用户流程不变，
// 仍渲染 ProjectEditClient。写法对齐 events 编辑页门既有断言习惯。
vi.mock("@shared/auth/lib/server", () => ({
	getSession: vi.fn(async () => null),
}));

vi.mock("next/navigation", () => ({
	redirect: (url: string) => {
		throw new Error(`NEXT_REDIRECT:${url}`);
	},
}));

vi.mock("../edit-client", () => ({
	default: () => null,
}));

import { getSession } from "@shared/auth/lib/server";

import ProjectEditGatePage from "../page";

const getSessionMock = vi.mocked(getSession);

describe("/projects/[projectId]/edit 服务端会话门（DEF-ACCOUNT-001）", () => {
	test("未登录直访 → redirect /auth/login", async () => {
		getSessionMock.mockResolvedValueOnce(null);

		let redirectUrl = "";
		try {
			await ProjectEditGatePage();
		} catch (e) {
			redirectUrl = e instanceof Error ? e.message : "";
		}

		expect(redirectUrl).toBe("NEXT_REDIRECT:/auth/login");
	});

	test("登录用户 → 渲染 ProjectEditClient（既有流程不变）", async () => {
		getSessionMock.mockResolvedValueOnce({
			user: { id: "user-1", email: "a@b.c" },
			session: { id: "session-1" },
		} as any);

		const tree = await ProjectEditGatePage();

		expect(tree).not.toBeNull();
		expect(getSessionMock).toHaveBeenCalled();
	});
});
