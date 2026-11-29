import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：扫码入队页（/events/:eventId/submissions/:submissionId/join/:token）
// 服务端守卫。写法对齐 chatbot-gate.test.tsx / edit-gate.test.tsx 的页内会话门断言：
// - 匿名 → redirect /auth/login?redirectTo=<本页>（回跳链保留令牌路径）；
// - 登录 → 以请求头直连预览接口（no-store），按状态渲染卡片 / 邀请失效 / 读取故障；
// - 令牌页不进索引、不发 Referer（令牌在路径里）。

const { getSession, fetchMock, headerValues, demo } = vi.hoisted(() => ({
	getSession: vi.fn(),
	fetchMock: vi.fn(),
	headerValues: {} as Record<string, string>,
	demo: { enabled: false },
}));

vi.mock("next/headers", () => ({
	headers: async () => ({
		get: (name: string) => headerValues[name] ?? null,
	}),
}));

vi.mock("next/navigation", () => ({
	redirect: (url: string) => {
		throw new Error(`NEXT_REDIRECT:${url}`);
	},
	notFound: () => {
		throw new Error("NEXT_NOT_FOUND");
	},
}));

vi.mock("@community/lib-server/auth/auth", () => ({
	auth: { api: { getSession } },
}));

vi.mock("@/server/demo", () => ({
	isDemoModeEnabled: () => demo.enabled,
}));

vi.mock("@/modules/public/events/submissions/TeamJoinCard", () => ({
	TeamJoinCard: (props: { token: string; preview: { teamName: string } }) =>
		React.createElement(
			"div",
			{ "data-testid": "team-join-card" },
			`${props.preview.teamName}|${props.token}`,
		),
}));

vi.mock("@/modules/public/events/submissions/SubmissionReadFail", () => ({
	SubmissionReadFail: () =>
		React.createElement("div", { "data-testid": "read-fail" }, "read-fail"),
}));

vi.mock("next/link", () => ({
	default: ({
		href,
		children,
	}: { href: string; children: React.ReactNode }) =>
		React.createElement("a", { href }, children),
}));

import { default as TeamJoinPage, metadata } from "../page";

const PARAMS = {
	eventId: "HgJ4A7Vw",
	submissionId: "sub-1",
	token: "tok-1",
};
const PAGE_PATH = "/events/HgJ4A7Vw/submissions/sub-1/join/tok-1";
const PREVIEW_API =
	"https://community.example/api/events/HgJ4A7Vw/submissions/sub-1/join?token=tok-1";
const PREVIEW = {
	teamName: "火花队",
	leaderName: "林一",
	memberCount: 1,
	maxTeamSize: 5,
	eventTitle: "花火黑客松",
	eventEnded: false,
	joined: false,
	canJoin: true,
	reason: null,
};

function renderPage() {
	return TeamJoinPage({ params: Promise.resolve(PARAMS) });
}

function jsonResponse(status: number, body: unknown) {
	return {
		ok: status >= 200 && status < 300,
		status,
		json: async () => body,
	} as Response;
}

beforeEach(() => {
	vi.clearAllMocks();
	demo.enabled = false;
	headerValues["x-forwarded-proto"] = "https";
	headerValues.host = "community.example";
	headerValues.cookie = "sid=abc";
	fetchMock.mockReset();
	vi.stubGlobal("fetch", fetchMock);
	getSession.mockResolvedValue({ user: { id: "user-1" } });
	fetchMock.mockResolvedValue(
		jsonResponse(200, { success: true, data: PREVIEW }),
	);
});

afterEach(() => {
	vi.unstubAllGlobals();
});

describe("入队页服务端守卫", () => {
	it("匿名 → redirect /auth/login 并带回跳本页（令牌路径保留）", async () => {
		getSession.mockResolvedValue(null);

		let redirectUrl = "";
		try {
			await renderPage();
		} catch (error) {
			redirectUrl = error instanceof Error ? error.message : "";
		}

		expect(redirectUrl).toBe(
			`NEXT_REDIRECT:/auth/login?redirectTo=${encodeURIComponent(PAGE_PATH)}`,
		);
		expect(fetchMock).not.toHaveBeenCalled();
	});

	it("登录 → 以请求头直连预览接口（no-store + 转发 cookie），渲染入队卡片", async () => {
		const html = renderToStaticMarkup(await renderPage());

		expect(fetchMock).toHaveBeenCalledTimes(1);
		expect(fetchMock).toHaveBeenCalledWith(PREVIEW_API, {
			cache: "no-store",
			headers: { cookie: "sid=abc" },
		});
		expect(html).toContain('data-testid="team-join-card"');
		expect(html).toContain("火花队|tok-1");
	});

	it("预览 404（令牌失效/已关闭）→ 邀请失效终态（不走全局 notFound）", async () => {
		fetchMock.mockResolvedValue(jsonResponse(404, {}));

		const html = renderToStaticMarkup(await renderPage());

		expect(html).toContain("邀请链接无效或已关闭");
		expect(html).not.toContain('data-testid="team-join-card"');
	});

	it("预览 5xx → 读取故障终态（可重试）", async () => {
		fetchMock.mockResolvedValue(jsonResponse(500, {}));

		const html = renderToStaticMarkup(await renderPage());

		expect(html).toContain('data-testid="read-fail"');
	});

	it("预览请求网络异常 → 读取故障终态（不抛到 error boundary）", async () => {
		fetchMock.mockRejectedValue(new TypeError("fetch failed"));

		const html = renderToStaticMarkup(await renderPage());

		expect(html).toContain('data-testid="read-fail"');
	});

	it("演示模式（DEMO_JSON）无邀请数据 → notFound", async () => {
		demo.enabled = true;

		await expect(renderPage()).rejects.toThrow("NEXT_NOT_FOUND");
		expect(fetchMock).not.toHaveBeenCalled();
	});
});

describe("入队页 metadata", () => {
	it("令牌在路径里：不进索引、不发 Referer", () => {
		expect(metadata.referrer).toBe("no-referrer");
		expect(metadata.robots).toEqual({ index: false, follow: false });
	});
});
