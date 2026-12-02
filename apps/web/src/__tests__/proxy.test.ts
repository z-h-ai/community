import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// TEAM-QR-01：proxy（Next 16 middleware 约定）登录回跳的开放重定向修复。
//
// /auth 分支：已登录用户访问 /auth/login?redirectTo=... 时直接 307 到该地址。
// 修复前 redirectTo / callbackUrl 未做任何校验就交给 `new URL(x, origin)`：
// 绝对 URL、//host、/\host 都会被带到站外。修复后只接受站内相对路径，
// 非法则视同未传（回落 appConfig.auth.redirectAfterSignIn）。

const { getSession, defaultSignInPath } = vi.hoisted(() => ({
	getSession: vi.fn(),
	defaultSignInPath: "/default-after-sign-in",
}));

vi.mock("@community/lib-shared/middleware-helpers", () => ({
	getSession,
	getOrganizationsForSession: vi.fn(async () => []),
}));

// 只替换登录后默认落点，便于断言「非法 redirectTo → 回落默认值」；其余配置保持原样
vi.mock("@community/config", async (importOriginal) => {
	const actual = await importOriginal<typeof import("@community/config")>();
	return {
		config: {
			...actual.config,
			auth: {
				...actual.config.auth,
				redirectAfterSignIn: defaultSignInPath,
			},
		},
	};
});

import { proxy } from "../proxy";

const ORIGIN = "https://community.example";
const SESSION = {
	user: { id: "user-1", onboardingComplete: true, locale: "zh" },
	session: { id: "session-1" },
};

async function run(pathWithQuery: string) {
	return proxy(new NextRequest(`${ORIGIN}${pathWithQuery}`));
}

function location(response: Response) {
	return response.headers.get("location");
}

function loginUrl(params: Record<string, string>) {
	const search = new URLSearchParams(params).toString();
	return `/auth/login${search ? `?${search}` : ""}`;
}

beforeEach(() => {
	vi.clearAllMocks();
	getSession.mockResolvedValue(SESSION);
});

describe("已登录访问 /auth/login：redirectTo 白名单", () => {
	it("站内相对路径 → 307 回跳到该路径（入队链接回跳链路）", async () => {
		const target = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123";
		const res = await run(loginUrl({ redirectTo: target }));

		expect(res.status).toBe(307);
		expect(location(res)).toBe(`${ORIGIN}${target}`);
	});

	it("站内路径带 query → 原样保留", async () => {
		const target = "/events/HgJ4A7Vw/submissions?tab=mine&q=%E8%8A%B1";
		const res = await run(loginUrl({ redirectTo: target }));

		expect(location(res)).toBe(
			`${ORIGIN}/events/HgJ4A7Vw/submissions?tab=mine&q=%E8%8A%B1`,
		);
	});

	it.each([
		["绝对 URL", "https://evil.com/phish"],
		["同源绝对 URL 也不放行（只收相对路径）", `${ORIGIN}/events`],
		["协议相对 //host", "//evil.com/phish"],
		["反斜杠 /\\host（等价 //host）", "/\\evil.com"],
		["多处反斜杠", "/events\\@evil.com"],
		["tab 注入 /\\t/evil.com", "/\t/evil.com"],
		["换行注入", "/\n/evil.com"],
		["javascript: 伪协议", "javascript:alert(1)"],
		["data: 伪协议", "data:text/html,<script>alert(1)</script>"],
		["不以 / 开头", "events/x"],
		["空串", ""],
		["空白包裹", " /events"],
		["遗留 /app（由 legacy 映射处理）", "/app"],
	])("非法 redirectTo（%s）→ 丢弃并回落默认落点", async (_label, value) => {
		const res = await run(loginUrl({ redirectTo: value }));

		expect(res.status).toBe(307);
		expect(location(res)).toBe(`${ORIGIN}${defaultSignInPath}`);
	});

	it("redirectTo 非法但 callbackUrl 合法 → 回落合法的 callbackUrl", async () => {
		const res = await run(
			loginUrl({ redirectTo: "https://evil.com", callbackUrl: "/me" }),
		);

		expect(location(res)).toBe(`${ORIGIN}/me`);
	});

	it("redirectTo 合法时优先于 callbackUrl（callbackUrl 可为任意值）", async () => {
		const res = await run(
			loginUrl({
				redirectTo: "/events/e1",
				callbackUrl: "https://evil.com",
			}),
		);

		expect(location(res)).toBe(`${ORIGIN}/events/e1`);
	});

	it("两个参数都非法且都非空 → 回落默认落点", async () => {
		const res = await run(
			loginUrl({ redirectTo: "//evil.com", callbackUrl: "\\\\evil.com" }),
		);

		expect(location(res)).toBe(`${ORIGIN}${defaultSignInPath}`);
	});

	it("未传 redirectTo → 默认落点（既有行为）", async () => {
		const res = await run("/auth/login");

		expect(location(res)).toBe(`${ORIGIN}${defaultSignInPath}`);
	});

	it("未带任何参数的登录页不被改写为站外地址（响应始终同源）", async () => {
		for (const value of [
			"https://evil.com",
			"//evil.com",
			"/\\evil.com",
			"%2F%2Fevil.com",
			"%2F%5Cevil.com",
			"https:%2F%2Fevil.com",
			"http:%5C%5Cevil.com",
			"javascript:alert(1)",
			"%09%2F%2Fevil.com",
		]) {
			const res = await run(`/auth/login?redirectTo=${value}`);
			expect(location(res)?.startsWith(ORIGIN), value).toBe(true);
		}
	});

	// TEAM-QR-01 回归修复补充：回跳白名单保持「只收相对路径」，没有为同源绝对地址
	// 开口子。以下形似同源的绝对地址都必须被丢弃（同源判断若做前缀匹配就会中招）。
	it.each([
		["后缀拼接域名", "https://community.example.evil.com/phish"],
		["子域名", "https://evil.community.example/phish"],
		["http 冒充 https", "http://community.example/events"],
		["非默认端口", "https://community.example:8443/events"],
		[
			"userinfo 冒充（真实主机是 evil.com）",
			"https://community.example@evil.com/phish",
		],
		["路径落成协议相对形态", "https://community.example//evil.example/x"],
	])("形似同源的绝对地址（%s）→ 回落默认落点", async (_label, value) => {
		for (const name of ["redirectTo", "callbackUrl"]) {
			const res = await run(
				`/auth/login?${name}=${encodeURIComponent(value)}`,
			);
			expect(location(res), `${name}: ${value}`).toBe(
				`${ORIGIN}${defaultSignInPath}`,
			);
		}
	});

	it("重定向响应不带外部域名字样", async () => {
		const res = await run("/auth/login?redirectTo=https%3A%2F%2Fevil.com");

		expect(location(res)).not.toContain("evil.com");
	});
});

describe("其余分支不受影响", () => {
	it("匿名访问 /auth/login → 放行（200），不因 redirectTo 触发跳转", async () => {
		getSession.mockResolvedValue(null);

		const res = await run(loginUrl({ redirectTo: "https://evil.com" }));

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});

	it("已登录访问 /auth/reset-password → 不跳转（既有豁免）", async () => {
		const res = await run(
			loginUrl({ redirectTo: "https://evil.com" }).replace(
				"/auth/login",
				"/auth/reset-password",
			),
		);

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});

	it("匿名访问受保护页 → 仍 redirect /auth/login?redirectTo=<原路径>（服务端自建，恒为相对路径）", async () => {
		getSession.mockResolvedValue(null);

		const res = await run("/events/evt-1/edit?tab=team");

		expect(res.status).toBe(307);
		const redirectUrl = new URL(location(res) ?? "", ORIGIN);
		expect(redirectUrl.origin).toBe(ORIGIN);
		expect(redirectUrl.pathname).toBe("/auth/login");
		expect(redirectUrl.searchParams.get("redirectTo")).toBe(
			"/events/evt-1/edit?tab=team",
		);
	});

	it("入队页不在保护表内：匿名可直达（由页面自己做登录交接，保留回跳）", async () => {
		getSession.mockResolvedValue(null);

		const res = await run(
			"/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc",
		);

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});

	it("非 /auth 路径不读 redirectTo（不会被登录回跳逻辑改写）", async () => {
		const res = await run("/events/HgJ4A7Vw?redirectTo=https://evil.com");

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});
});

describe("微信首次登录临时账号路由闸门（WX-LAUNCH-01）", () => {
	const PLACEHOLDER_SESSION = {
		user: {
			id: "user-wechat-placeholder",
			email: "abc123def456@wechat.app",
			phoneNumber: null,
			onboardingComplete: false,
			locale: "zh",
		},
		session: { id: "session-placeholder" },
	};
	const NORMAL_SESSION = {
		user: {
			id: "user-normal",
			email: "member@example.com",
			phoneNumber: "+8613800000000",
			onboardingComplete: true,
			locale: "zh",
		},
		session: { id: "session-normal" },
	};
	const SESSION_COOKIE = "better-auth.session_token=tok_live";

	const runWithCookie = (pathWithQuery: string, cookie = SESSION_COOKIE) =>
		proxy(
			new NextRequest(`${ORIGIN}${pathWithQuery}`, {
				headers: cookie ? { cookie } : undefined,
			}),
		);

	const enableWeChatEnv = () => {
		vi.stubEnv("WECHAT_WEBSITE_APP_ID", "wx-site-id");
		vi.stubEnv("WECHAT_WEBSITE_APP_SECRET", "wx-site-secret");
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		vi.stubEnv("WECHAT_LOGIN_ENABLED", "");
	};

	beforeEach(() => {
		vi.unstubAllEnvs();
		enableWeChatEnv();
		getSession.mockResolvedValue(PLACEHOLDER_SESSION);
	});

	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("临时账号访问首页 → 307 送回 /auth/bind-phone（不带多余 redirectTo）", async () => {
		const res = await runWithCookie("/");

		expect(res.status).toBe(307);
		expect(location(res)).toBe(`${ORIGIN}/auth/bind-phone`);
	});

	it("临时账号离开绑定页去公开页或受保护页 → 307 送回 /auth/bind-phone 并保留原去向", async () => {
		for (const target of [
			"/events/HgJ4A7Vw?tab=works",
			"/me",
			"/settings/notifications",
			"/onboarding",
		]) {
			const res = await runWithCookie(target);

			expect(res.status, target).toBe(307);
			const url = new URL(location(res) ?? "", ORIGIN);
			expect(url.pathname).toBe("/auth/bind-phone");
			expect(url.searchParams.get("redirectTo")).toBe(target);
		}
	});

	it("临时账号访问 /auth/bind-phone 本身 → 200 放行（不循环）", async () => {
		const res = await runWithCookie("/auth/bind-phone?redirectTo=/events");

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});

	// 2026-12-02 线上：临时账号停在绑定页时，隐私政策/用户协议的预取与点击都被闸门打回，
	// 元数据图标 /icon.png 被拦截后浏览器每几秒重试一次，每次多查一遍会话。
	it("隐私政策 / 用户协议对未完成绑定的用户同样可读", async () => {
		for (const target of ["/legal/privacy-policy", "/legal/terms"]) {
			const res = await runWithCookie(target);

			expect(res.status, target).toBe(200);
			expect(location(res)).toBeNull();
		}
	});

	it("静态资源与图标路径不拦，也不为它们查会话", async () => {
		getSession.mockClear();

		const res = await runWithCookie("/icon.png?icon.85774fb5.png");

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
		expect(getSession).not.toHaveBeenCalled();
	});

	it("临时账号访问 /auth/login → 送去 /auth/bind-phone，站外 redirectTo 仍被清洗", async () => {
		const safe = await runWithCookie("/auth/login?redirectTo=/events/e1");
		expect(safe.status).toBe(307);
		expect(location(safe)).toBe(
			`${ORIGIN}/auth/bind-phone?redirectTo=%2Fevents%2Fe1`,
		);

		const evil = await runWithCookie(
			"/auth/login?redirectTo=https://evil.com/phish",
		);
		expect(evil.status).toBe(307);
		expect(location(evil)).toBe(`${ORIGIN}/auth/bind-phone`);
	});

	it("支持 __Secure- 前缀与自定义 COOKIE_DOMAIN 的 session_token cookie", async () => {
		for (const cookie of [
			"__Secure-better-auth.session_token=tok",
			"__Secure-app-session.session_token=tok",
		]) {
			const res = await runWithCookie("/events", cookie);
			expect(res.status, cookie).toBe(307);
			expect(location(res)).toBe(
				`${ORIGIN}/auth/bind-phone?redirectTo=%2Fevents`,
			);
		}
	});

	it("匿名访客访问公开页（无会话 cookie）→ 不查 getSession，直接放行", async () => {
		const res = await runWithCookie("/events", "");

		expect(res.status).toBe(200);
		expect(getSession).not.toHaveBeenCalled();
	});

	it("正常账号（非占位邮箱或已绑手机号）→ 公开页正常放行", async () => {
		getSession.mockResolvedValue(NORMAL_SESSION);

		const res = await runWithCookie("/events");

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});

	it("微信开关关闭或运行期急停 → 不把历史临时会话卡死在绑定页", async () => {
		vi.stubEnv("WECHAT_LOGIN_ENABLED", "false");

		const res = await runWithCookie("/events");

		expect(res.status).toBe(200);
		expect(location(res)).toBeNull();
	});
});
