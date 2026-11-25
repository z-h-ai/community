import { describe, expect, test, vi } from "vitest";

// DEF-ACCOUNT-005（B4）：TC-ACCOUNT-009 —— /chatbot 服务端会话门。
// 该页是 (account) 组内唯一既无 middleware 覆盖也无页内会话门的登录态页：
// AI chats API 挂 authMiddleware，匿名直访此前直接抛「Failed to fetch
// chats」错误页而非导流登录。本票补页内门（middleware 保护表同票补
// /chatbot 条目）——匿名 redirect 登录、登录用户流程不变。
vi.mock("@shared/auth/lib/server", () => ({
	getSession: vi.fn(async () => null),
}));

vi.mock("next/navigation", () => ({
	redirect: (url: string) => {
		throw new Error(`NEXT_REDIRECT:${url}`);
	},
}));

vi.mock("@community/lib-server/server", () => ({
	getServerApiClient: vi.fn(async () => ({
		ai: {
			chats: {
				$get: vi.fn(async () => ({
					ok: true,
					json: async () => ({ chats: [] }),
				})),
			},
		},
	})),
	getServerQueryClient: vi.fn(() => ({
		prefetchQuery: vi.fn(async () => {}),
	})),
}));

vi.mock("@account/ai/components/AiChat", () => ({
	AiChat: () => null,
}));

// @account/* 别名不在 vitest alias 表内，页内样式/查询键 import 一并 mock
//（仅断言会话门行为，不涉及这些模块的真实实现）。
vi.mock("@account/events/components/huahuo-events", () => ({
	HH_CANVAS: "",
	HH_PAGE_SHELL: "",
	HH_PAGE_SUB: "",
	HH_PAGE_TITLE: "",
}));

vi.mock("@account/ai/lib/api", () => ({
	aiChatListQueryKey: () => ["ai", "chats"],
	aiChatQueryKey: (id: string) => ["ai", "chats", id],
}));

import { getSession } from "@shared/auth/lib/server";

import AiDemoPage from "../page";

const getSessionMock = vi.mocked(getSession);

describe("/chatbot 服务端会话门（DEF-ACCOUNT-005）", () => {
	test("未登录直访 → redirect /auth/login?redirectTo=/chatbot", async () => {
		getSessionMock.mockResolvedValueOnce(null);

		let redirectUrl = "";
		try {
			await AiDemoPage();
		} catch (e) {
			redirectUrl = e instanceof Error ? e.message : "";
		}

		expect(redirectUrl).toBe(
			"NEXT_REDIRECT:/auth/login?redirectTo=%2Fchatbot",
		);
	});

	test("登录用户 → 走既有取数/prefetch 流程并渲染 AiChat（不 redirect）", async () => {
		getSessionMock.mockResolvedValueOnce({
			user: { id: "user-1", email: "a@b.c" },
			session: { id: "session-1" },
		} as any);

		const tree = await AiDemoPage();

		expect(tree).not.toBeNull();
		expect(getSessionMock).toHaveBeenCalled();
	});
});
