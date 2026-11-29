// @vitest-environment jsdom
import { act } from "react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	clickElement,
	enableReactActEnvironment,
	findElementByText,
	mountClient,
} from "@/test/client-mount";

import { EmailVerifiedClient } from "../email-verified-client";

/**
 * TEAM-QR-01 安全跟进：邮箱验证结果页（/auth/email-verified）的回跳目标白名单。
 *
 * 修复前 redirectTo 直接取 URL 参数（缺省 "/"）：已登录用户打开
 * /auth/email-verified?redirectTo=https://evil.example 会在 5 秒倒计时结束后被
 * router.push 带离本站；未登录分支还会把它拼进「去登录」链接继续传递。
 *
 * 真实渲染（jsdom + createRoot + act）：
 * - 已登录：倒计时自动跳转（假定时器推进 5 秒）与「进入」按钮点击；
 * - 未登录：「去登录」链接 href 里的 redirectTo。
 */

const slots = vi.hoisted(() => ({
	push: vi.fn(),
	replace: vi.fn(),
	query: "",
	user: null as Record<string, unknown> | null,
	loaded: true,
}));

vi.mock("next/navigation", () => {
	const cache = new Map<string, URLSearchParams>();
	const router = {
		push: slots.push,
		replace: slots.replace,
		refresh: vi.fn(),
		back: vi.fn(),
		forward: vi.fn(),
		prefetch: vi.fn(),
	};
	return {
		useRouter: () => router,
		usePathname: () => "/auth/email-verified",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

// 本组件经 @/ 别名引会话 hook
vi.mock("@/modules/account/auth/hooks/use-session", () => ({
	useSession: () => ({ user: slots.user, loaded: slots.loaded }),
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("next/link", () => ({
	default: (props: { href?: string; children?: React.ReactNode }) =>
		React.createElement("a", { href: props.href }, props.children),
}));

const DEFAULT = "/";
const JOIN_PAGE = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123";
const OFF_SITE = "https://evil.example/phish";

function mountPage() {
	return mountClient(<EmailVerifiedClient />);
}

function pushTargets(): string[] {
	return slots.push.mock.calls.map((call) => call[0]);
}

function expectNavigatedTo(target: string) {
	const targets = pushTargets();
	expect(targets.length).toBeGreaterThan(0);
	for (const actual of targets) {
		expect(actual).toBe(target);
	}
}

/** 已登录：推进 5 秒倒计时触发自动跳转 */
async function waitForAutoRedirect() {
	await act(async () => {
		await vi.advanceTimersByTimeAsync(5000);
	});
}

/** 已登录：点「进入」按钮立即跳转 */
async function clickEnter(container: HTMLElement) {
	await clickElement(
		findElementByText(
			container,
			"button",
			"auth.emailVerified.redirectToApp",
		),
	);
}

/** 未登录：「去登录」链接里的 redirectTo 参数值 */
function signInRedirectParam(container: HTMLElement): string | null {
	const link = findElementByText(container, "a", "auth.emailVerified.signIn");
	return new URL(
		link.getAttribute("href") ?? "",
		"https://community.example",
	).searchParams.get("redirectTo");
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.user = null;
	slots.loaded = true;
	vi.useFakeTimers();
	restore = [enableReactActEnvironment()];
});

afterEach(() => {
	vi.useRealTimers();
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("EmailVerifiedClient · 已登录：倒计时自动跳转", () => {
	it("站外 redirectTo → 回落默认落点 /，不离开本站", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { unmount } = await mountPage();

		await waitForAutoRedirect();

		expectNavigatedTo(DEFAULT);
		await unmount();
	});

	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
	])("非法形态（%s）同样回落默认落点", async (_label, value) => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(value)}`;
		const { unmount } = await mountPage();

		await waitForAutoRedirect();

		expectNavigatedTo(DEFAULT);
		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { unmount } = await mountPage();

		await waitForAutoRedirect();

		expectNavigatedTo(JOIN_PAGE);
		await unmount();
	});

	it("未带 redirectTo → 默认落点 /（既有行为）", async () => {
		slots.user = { id: "user-1", name: "林一" };
		const { unmount } = await mountPage();

		await waitForAutoRedirect();

		expectNavigatedTo(DEFAULT);
		await unmount();
	});
});

describe("EmailVerifiedClient · 已登录：点「进入」按钮跳转", () => {
	it("站外 redirectTo → 回落默认落点 /", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountPage();

		await clickEnter(container);

		expectNavigatedTo(DEFAULT);
		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountPage();

		await clickEnter(container);

		expectNavigatedTo(JOIN_PAGE);
		await unmount();
	});
});

describe("EmailVerifiedClient · 未登录：「去登录」链接继续传递的 redirectTo", () => {
	it("站外 redirectTo → 链接里只带默认落点 /，不把站外地址带进登录链路", async () => {
		slots.user = null;
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountPage();

		expect(signInRedirectParam(container)).toBe(DEFAULT);
		await unmount();
	});

	it("站内相对路径 → 原样带进登录链接", async () => {
		slots.user = null;
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountPage();

		expect(signInRedirectParam(container)).toBe(JOIN_PAGE);
		await unmount();
	});
});
