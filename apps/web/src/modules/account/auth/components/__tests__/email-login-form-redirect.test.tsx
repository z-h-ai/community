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

import { EmailLoginForm } from "../EmailLoginForm";

/**
 * TEAM-QR-01 安全跟进：邮箱密码登录后的回跳目标白名单。
 *
 * 修复前 redirectPath 直接取 URL 上的 redirectTo：匿名访客打开
 * /auth/login/email?redirectTo=https://evil.example 输完密码即被带离本站。
 *
 * 真实渲染（jsdom + createRoot + act，沿用 notification-click-read.test.tsx）：
 * - 已登录用户打开本页 → useEffect 自动跳转；
 * - 未登录用户填邮箱密码并提交 → signIn.email 成功后跳转。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
	user: null as Record<string, unknown> | null,
	loaded: true,
	signInEmail: vi.fn(),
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
		usePathname: () => "/auth/login/email",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

vi.mock("@account/auth/hooks/use-session", () => ({
	useSession: () => ({
		user: slots.user,
		loaded: slots.loaded,
		reloadSession: vi.fn(),
	}),
}));

vi.mock("@account/auth/hooks/errors-messages", () => ({
	useAuthErrorMessages: () => ({
		getAuthErrorMessage: (code: unknown) => String(code),
	}),
}));

vi.mock("@account/auth/lib/api", () => ({
	sessionQueryKey: ["session"],
}));

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: { signIn: { email: slots.signInEmail }, getSession: vi.fn() },
}));

vi.mock("@community/lib-client/error/handler", () => ({
	AppErrorHandler: {
		handleRateLimitError: () => null,
		showErrorToast: vi.fn(),
		createError: vi.fn(),
	},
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
const JOIN_PAGE = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123";
const OFF_SITE = "https://evil.example/phish";

function mountForm() {
	const queryClient = new QueryClient({
		defaultOptions: { queries: { retry: false } },
	});
	return mountClient(
		<QueryClientProvider client={queryClient}>
			<EmailLoginForm />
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

/** 填入合法邮箱密码并提交 */
async function submitCredentials(container: HTMLElement) {
	const email = container.querySelector<HTMLInputElement>(
		'input[name="email"]',
	);
	const password = container.querySelector<HTMLInputElement>(
		'input[name="password"]',
	);
	const form = container.querySelector<HTMLFormElement>("form");
	expect(email).not.toBeNull();
	expect(password).not.toBeNull();
	expect(form).not.toBeNull();
	await typeInto(email as HTMLInputElement, "alice@example.com");
	await typeInto(password as HTMLInputElement, "secret-password-1");
	await submitForm(form as HTMLFormElement);
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.user = null;
	slots.loaded = true;
	slots.signInEmail.mockResolvedValue({
		data: { user: { id: "user-1" } },
		error: null,
	});
	restore = [enableReactActEnvironment(), stubResizeObserver()];
});

afterEach(async () => {
	vi.unstubAllGlobals();
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("EmailLoginForm · 已登录打开登录页（useEffect 自动跳转）", () => {
	it("站外 redirectTo → 回落默认落点，不离开本站", async () => {
		slots.user = { id: "user-1", name: "林一" };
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
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(value)}`;

		const { unmount } = await mountForm();

		expectNavigatedTo(DEFAULT);
		expectNeverLeftSite();

		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.user = { id: "user-1", name: "林一" };
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;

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
		slots.query = `invitationId=inv-1&redirectTo=${encodeURIComponent("/events/other")}`;

		const { unmount } = await mountForm();

		expectNavigatedTo("/orgs/organization-invitation/inv-1");

		await unmount();
	});
});

describe("EmailLoginForm · 邮箱密码登录成功后跳转（onSubmit）", () => {
	it("站外 redirectTo → 登录成功后回落默认落点，不离开本站", async () => {
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountForm();

		await submitCredentials(container);

		expect(slots.signInEmail).toHaveBeenCalledWith({
			email: "alice@example.com",
			password: "secret-password-1",
		});
		expectNavigatedTo(DEFAULT);
		expectNeverLeftSite();

		await unmount();
	});

	it("站内相对路径（含 query）→ 登录成功后原样转发", async () => {
		slots.query = `redirectTo=${encodeURIComponent(`${JOIN_PAGE}?from=mail`)}`;
		const { container, unmount } = await mountForm();

		await submitCredentials(container);

		expectNavigatedTo(`${JOIN_PAGE}?from=mail`);

		await unmount();
	});
});
