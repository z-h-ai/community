// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config } from "@community/config";

import {
	enableReactActEnvironment,
	mountClient,
	stubResizeObserver,
	submitForm,
	typeInto,
} from "@/test/client-mount";

import { PhoneVerifyForm } from "../PhoneVerifyForm";

/**
 * TEAM-QR-01 安全跟进：手机验证码登录后的回跳目标白名单。
 *
 * 入队链接的登录交接正是走这条链：扫码 → /auth/login?redirectTo=<入队页> →
 * 手机号登录 → 本页输码 → router.replace(redirectPath)。修复前 redirectPath
 * 直接取 URL 上的 redirectTo：匿名访客打开
 * /auth/login?redirectTo=https://evil.example 输完验证码即被带离本站。
 *
 * 真实渲染（jsdom + createRoot + act，沿用 notification-click-read.test.tsx）：
 * - 已登录用户打开本页 → useEffect 自动跳转；
 * - 未登录用户输满 6 位验证码并提交 → verifyPhoneOTP 成功后跳转。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
	user: null as Record<string, unknown> | null,
	loaded: true,
	verifyPhoneOTP: vi.fn(),
}));

// next/navigation 替身：router 对象与同一 query 的 searchParams 都保持引用稳定（同 Next）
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
		usePathname: () => "/auth/login/phone/verify",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

// @account/* 模块按别名替身（会话 / 查询键）
vi.mock("@account/auth/hooks/use-session", () => ({
	useSession: () => ({
		user: slots.user,
		loaded: slots.loaded,
		reloadSession: vi.fn(),
	}),
}));

vi.mock("@account/auth/lib/api", () => ({
	sessionQueryKey: ["session"],
}));

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: { getSession: vi.fn() },
}));

vi.mock("@community/lib-client/auth/phone-api", () => ({
	sendPhoneOTP: vi.fn(),
	verifyPhoneOTP: slots.verifyPhoneOTP,
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("next/link", () => ({
	default: (props: { href?: string; children?: React.ReactNode }) =>
		React.createElement("a", { href: props.href }, props.children),
}));

vi.mock("nprogress", () => ({
	default: { start: vi.fn(), done: vi.fn(), configure: vi.fn() },
}));

const DEFAULT = config.auth.redirectAfterSignIn;
const PHONE = "phoneNumber=%2B8613800000000";
const JOIN_PAGE = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123?from=qr";
const OFF_SITE = "https://evil.example/phish";

function mountForm() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return mountClient(
		<QueryClientProvider client={queryClient}>
			<PhoneVerifyForm />
		</QueryClientProvider>,
	);
}

/** router.replace 的目标（首参；次参是 options） */
function replaceTargets(): string[] {
	return slots.replace.mock.calls.map((call) => call[0]);
}

/**
 * 断言跳转目标。useEffect 的依赖里有 router（@/hooks/router 每次渲染返回新对象），
 * 组件重渲染会再触发一次，所以只要求「至少跳一次且每次都是同一个目标」。
 */
function expectNavigatedTo(target: string) {
	const targets = replaceTargets();
	expect(targets.length).toBeGreaterThan(0);
	for (const actual of targets) {
		expect(actual).toBe(target);
	}
}

/** 所有导航目标都必须是站内相对路径 */
function expectNeverLeftSite() {
	for (const target of [
		...replaceTargets(),
		...slots.push.mock.calls.map((call) => call[0]),
	]) {
		expect(typeof target === "string" && target.startsWith("/")).toBe(true);
		expect(target).not.toContain("evil.example");
	}
}

/** 输满 6 位验证码并提交表单 */
async function submitOtp(container: HTMLElement) {
	const otpInput = container.querySelector<HTMLInputElement>(
		"input[data-input-otp]",
	);
	const form = container.querySelector<HTMLFormElement>("form");
	expect(otpInput).not.toBeNull();
	expect(form).not.toBeNull();
	await typeInto(otpInput as HTMLInputElement, "123456");
	await submitForm(form as HTMLFormElement);
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = PHONE;
	slots.user = null;
	slots.loaded = true;
	slots.verifyPhoneOTP.mockResolvedValue({
		data: { session: { id: "session-1" } },
		error: null,
	});
	// dev 验证码提示条会 fetch /api/dev-auth/otp：统一返回不可达
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => ({ ok: false })),
	);
	restore = [enableReactActEnvironment(), stubResizeObserver()];
});

afterEach(async () => {
	vi.unstubAllGlobals();
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("PhoneVerifyForm · 已登录打开验证页（useEffect 自动跳转）", () => {
	it("站外 redirectTo → 回落默认落点，不离开本站", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `${PHONE}&redirectTo=${encodeURIComponent(OFF_SITE)}`;

		const { unmount } = await mountForm();

		expectNavigatedTo(DEFAULT);
		expectNeverLeftSite();

		await unmount();
	});

	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["tab 注入", "/\t/evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
	])("非法形态（%s）同样回落默认落点", async (_label, value) => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `${PHONE}&redirectTo=${encodeURIComponent(value)}`;

		const { unmount } = await mountForm();

		expectNavigatedTo(DEFAULT);
		expectNeverLeftSite();

		await unmount();
	});

	it("站内相对路径（含 query）→ 原样转发", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `${PHONE}&redirectTo=${encodeURIComponent(JOIN_PAGE)}`;

		const { unmount } = await mountForm();

		expectNavigatedTo(JOIN_PAGE);

		await unmount();
	});

	it("未带 redirectTo → 默认落点（既有行为）", async () => {
		slots.user = { id: "user-1", name: "林一" };

		const { unmount } = await mountForm();

		expectNavigatedTo(DEFAULT);

		await unmount();
	});

	it("带 invitationId → 仍优先去组织邀请页（既有行为）", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `${PHONE}&invitationId=inv-1&redirectTo=${encodeURIComponent("/events/other")}`;

		const { unmount } = await mountForm();

		expectNavigatedTo("/orgs/organization-invitation/inv-1");

		await unmount();
	});
});

describe("PhoneVerifyForm · 输码验证成功后跳转（onSubmit）", () => {
	it("站外 redirectTo → 验证成功后回落默认落点，不离开本站", async () => {
		slots.query = `${PHONE}&redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountForm();

		await submitOtp(container);

		expect(slots.verifyPhoneOTP).toHaveBeenCalledWith(
			"+8613800000000",
			"123456",
			"LOGIN",
		);
		expectNavigatedTo(DEFAULT);
		expectNeverLeftSite();

		await unmount();
	});

	it("站内相对路径 → 验证成功后原样转发", async () => {
		slots.query = `${PHONE}&redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountForm();

		await submitOtp(container);

		expect(slots.verifyPhoneOTP).toHaveBeenCalledTimes(1);
		expectNavigatedTo(JOIN_PAGE);

		await unmount();
	});
});
