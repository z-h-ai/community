// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config } from "@community/config";

import {
	clickElement,
	enableReactActEnvironment,
	findElementByText,
	mountClient,
} from "@/test/client-mount";

import { BindPhoneForm } from "../BindPhoneForm";

/**
 * TEAM-QR-01 安全跟进：绑定手机号页（/auth/bind-phone）的回跳目标白名单。
 *
 * 这是入队链路上最直接的一处：proxy 对 /auth/bind-phone 明确豁免登录回跳校验，
 * 已绑定手机号的登录用户只要打开
 * /auth/bind-phone?redirectTo=https://evil.example 就会被 useEffect 立刻带离本站；
 * 未绑定用户点「暂时跳过」或绑定成功后同样跳到该地址。
 *
 * 真实渲染（jsdom + createRoot + act）：
 * - 已绑定手机号 → 打开即跳（useEffect）；
 * - 未绑定 → 点「暂时跳过」按钮跳转。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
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
		usePathname: () => "/auth/bind-phone",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

// 组件用相对路径引会话 hook（../hooks/use-session），替身须按同一路径注册
vi.mock("../../hooks/use-session", () => ({
	useSession: () => ({
		user: slots.user,
		loaded: slots.loaded,
		reloadSession: vi.fn(),
	}),
}));

vi.mock("@account/auth/lib/api", () => ({
	sessionQueryKey: ["session"],
}));

vi.mock("@community/lib-client/auth/phone-api", () => ({
	sendPhoneOTP: vi.fn(),
	verifyPhoneOTP: vi.fn(),
}));

vi.mock("@community/lib-client/error/handler", () => ({
	AppErrorHandler: {
		handleRateLimitError: () => null,
		showErrorToast: vi.fn(),
		createError: vi.fn(),
	},
	ErrorType: { RATE_LIMIT: "RATE_LIMIT" },
}));

vi.mock("@community/ui/ui/phone-input", () => ({
	PhoneInput: (props: Record<string, unknown>) =>
		React.createElement("input", {
			"data-testid": "phone-input-stub",
			value: props.value as string,
			readOnly: true,
		}),
}));

vi.mock("../PhoneNumberConflictActions", () => ({
	PhoneNumberConflictActions: () => null,
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("nprogress", () => ({
	default: { start: vi.fn(), done: vi.fn(), configure: vi.fn() },
}));

const DEFAULT = config.auth.redirectAfterSignIn;
const JOIN_PAGE = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123";
const OFF_SITE = "https://evil.example/phish";

/** 已绑定并验证手机号的登录用户 */
const USER_WITH_PHONE = {
	id: "user-1",
	phoneNumber: "+8613800000000",
	phoneNumberVerified: true,
};
/** 未绑定手机号的登录用户 */
const USER_WITHOUT_PHONE = { id: "user-1" };

function mountForm() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return mountClient(
		<QueryClientProvider client={queryClient}>
			<BindPhoneForm />
		</QueryClientProvider>,
	);
}

function replaceTargets(): string[] {
	return slots.replace.mock.calls.map((call) => call[0]);
}

/** 至少跳一次，且每次都是同一个目标（重渲染会重跑 useEffect） */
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

/** 点「暂时跳过」 */
async function clickSkip(container: HTMLElement) {
	const skipButton = findElementByText(
		container,
		"button",
		"auth.bindPhone.skipForNow",
	);
	await clickElement(skipButton);
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.user = null;
	slots.loaded = true;
	restore = [enableReactActEnvironment()];
});

afterEach(() => {
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("BindPhoneForm · 已绑定手机号的登录用户打开本页（useEffect 自动跳转）", () => {
	it("站外 redirectTo → 回落默认落点，不离开本站", async () => {
		slots.user = USER_WITH_PHONE;
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;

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
		slots.user = USER_WITH_PHONE;
		slots.query = `redirectTo=${encodeURIComponent(value)}`;

		const { unmount } = await mountForm();

		expectNavigatedTo(DEFAULT);
		expectNeverLeftSite();

		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.user = USER_WITH_PHONE;
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;

		const { unmount } = await mountForm();

		expectNavigatedTo(JOIN_PAGE);

		await unmount();
	});

	it("未带 redirectTo → 默认落点（既有行为）", async () => {
		slots.user = USER_WITH_PHONE;

		const { unmount } = await mountForm();

		expectNavigatedTo(DEFAULT);

		await unmount();
	});
});

describe("BindPhoneForm · 未绑定用户点「暂时跳过」", () => {
	it("站外 redirectTo → 回落默认落点，不离开本站", async () => {
		slots.user = USER_WITHOUT_PHONE;
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountForm();

		// 打开时不跳转（尚未绑定）
		expect(replaceTargets()).toEqual([]);
		await clickSkip(container);

		expect(replaceTargets()).toEqual([DEFAULT]);
		expectNeverLeftSite();

		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.user = USER_WITHOUT_PHONE;
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountForm();

		await clickSkip(container);

		expect(replaceTargets()).toEqual([JOIN_PAGE]);

		await unmount();
	});

	it("未带 redirectTo → 默认落点（既有行为）", async () => {
		slots.user = USER_WITHOUT_PHONE;
		const { container, unmount } = await mountForm();

		await clickSkip(container);

		expect(replaceTargets()).toEqual([DEFAULT]);

		await unmount();
	});
});
