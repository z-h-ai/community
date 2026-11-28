// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config } from "@community/config";

import {
	clickElement,
	enableReactActEnvironment,
	mountClient,
	stubResizeObserver,
	submitForm,
	typeInto,
} from "@/test/client-mount";

import { SignupForm } from "../SignupForm";

/**
 * TEAM-QR-01 安全跟进：注册页的回跳目标白名单。
 *
 * 注册成功后不直接跳转，而是把 redirectPath 作为 callbackURL 交给 better-auth
 * （验证邮件链接里携带，验证完成后由服务端回跳）。修复前它直接取 URL 上的
 * redirectTo：/auth/signup?redirectTo=https://evil.example 注册后，回跳目标即被
 * 写成站外地址。
 *
 * 真实渲染（jsdom + createRoot + act）：填表、勾协议、提交，
 * 断言 authClient.signUp.email 收到的 callbackURL。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
	signUpEmail: vi.fn(),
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
		usePathname: () => "/auth/signup",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

vi.mock("@/hooks/form-errors", () => ({
	useFormErrors: () => ({ zodErrorMap: vi.fn() }),
}));

vi.mock("@account/auth/hooks/errors-messages", () => ({
	useAuthErrorMessages: () => ({
		getAuthErrorMessage: (code: unknown) => String(code),
	}),
}));

vi.mock(
	"@account/organizations/components/OrganizationInvitationAlert",
	() => ({
		OrganizationInvitationAlert: () => null,
	}),
);

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: { signUp: { email: slots.signUpEmail } },
}));

vi.mock("@community/lib-client/error/handler", () => ({
	AppErrorHandler: {
		handleRateLimitError: () => null,
		showErrorToast: vi.fn(),
		createError: vi.fn(),
	},
}));

// 另一分支已在治理，本测试不触碰其实现（也不应因它引入 nuqs 上下文）
vi.mock("../SocialSigninButton", () => ({
	SocialSigninButton: () => null,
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
	return mountClient(<SignupForm />);
}

/** signUp.email 收到的 callbackURL */
function callbackUrl(): string {
	expect(slots.signUpEmail).toHaveBeenCalledTimes(1);
	return slots.signUpEmail.mock.calls[0][0].callbackURL;
}

/** 所有交给 better-auth 的回跳目标都必须是站内相对路径 */
function expectNeverHandedOffSite() {
	for (const call of slots.signUpEmail.mock.calls) {
		const target = call[0].callbackURL as string;
		expect(typeof target === "string" && target.startsWith("/")).toBe(true);
		expect(target).not.toContain("evil.example");
	}
}

/** 填满注册表单、勾选协议并提交 */
async function submitSignup(container: HTMLElement) {
	const type = async (name: string, value: string) => {
		const input = container.querySelector<HTMLInputElement>(
			`input[name="${name}"]`,
		);
		expect(input, `input[name="${name}"]`).not.toBeNull();
		await typeInto(input as HTMLInputElement, value);
	};
	await type("name", "林一");
	await type("email", "alice@example.com");
	await type("password", "secret-password-1");

	const checkbox = container.querySelector<HTMLElement>(
		'button[role="checkbox"]',
	);
	expect(checkbox).not.toBeNull();
	await clickElement(checkbox as HTMLElement);

	const form = container.querySelector<HTMLFormElement>("form");
	expect(form).not.toBeNull();
	await submitForm(form as HTMLFormElement);
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.signUpEmail.mockResolvedValue({
		data: { user: { id: "user-1" } },
		error: null,
	});
	restore = [enableReactActEnvironment(), stubResizeObserver()];
});

afterEach(() => {
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("SignupForm · 注册时交给 better-auth 的 callbackURL", () => {
	it("站外 redirectTo → 回落默认落点，不把站外地址交给回跳", async () => {
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountForm();

		await submitSignup(container);

		expect(slots.signUpEmail).toHaveBeenCalledWith(
			expect.objectContaining({
				email: "alice@example.com",
				password: "secret-password-1",
				name: "林一",
				callbackURL: DEFAULT,
			}),
		);
		expect(callbackUrl()).toBe(DEFAULT);
		expectNeverHandedOffSite();

		await unmount();
	});

	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
	])("非法形态（%s）同样回落默认落点", async (_label, value) => {
		slots.query = `redirectTo=${encodeURIComponent(value)}`;
		const { container, unmount } = await mountForm();

		await submitSignup(container);

		expect(callbackUrl()).toBe(DEFAULT);
		expectNeverHandedOffSite();

		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountForm();

		await submitSignup(container);

		expect(callbackUrl()).toBe(JOIN_PAGE);

		await unmount();
	});

	it("未带 redirectTo → 默认落点（既有行为）", async () => {
		const { container, unmount } = await mountForm();

		await submitSignup(container);

		expect(callbackUrl()).toBe(DEFAULT);

		await unmount();
	});

	it("带 invitationId → 仍优先回组织邀请页（既有行为）", async () => {
		slots.query = `invitationId=inv-1&redirectTo=${encodeURIComponent("/events/other")}`;
		const { container, unmount } = await mountForm();

		await submitSignup(container);

		expect(callbackUrl()).toBe("/orgs/organization-invitation/inv-1");

		await unmount();
	});
});
