// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { config } from "@community/config";

import {
	enableReactActEnvironment,
	mountClient,
	stubResizeObserver,
	typeInto,
} from "@/test/client-mount";

import { OtpForm } from "../OtpForm";

/**
 * TEAM-QR-01 安全跟进：两因子验证页（/auth/verify）的回跳目标白名单。
 *
 * 邮箱登录命中 2FA 时，EmailLoginForm 把全部 query（含 redirectTo）转发到
 * /auth/verify；本页验证通过后 router.replace(redirectPath)。修复前同样直接
 * 取 URL 上的 redirectTo。
 *
 * 真实渲染（jsdom + createRoot + act）：输码框 onChange 里自动提交，
 * twoFactor.verifyTotp 成功后跳转。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
	verifyTotp: vi.fn(),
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
		usePathname: () => "/auth/verify",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

vi.mock("@account/auth/hooks/errors-messages", () => ({
	useAuthErrorMessages: () => ({
		getAuthErrorMessage: (code: unknown) => String(code),
	}),
}));

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: { twoFactor: { verifyTotp: slots.verifyTotp } },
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
	return mountClient(<OtpForm />);
}

function replaceTargets(): string[] {
	return slots.replace.mock.calls.map((call) => call[0]);
}

function expectNavigatedTo(target: string) {
	const targets = replaceTargets();
	expect(targets.length).toBeGreaterThan(0);
	for (const actual of targets) {
		expect(actual).toBe(target);
	}
}

/** 输满 6 位验证码（onChange 自动提交） */
async function submitCode(container: HTMLElement) {
	const otpInput = container.querySelector<HTMLInputElement>(
		"input[data-input-otp]",
	);
	expect(otpInput).not.toBeNull();
	await typeInto(otpInput as HTMLInputElement, "123456");
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.verifyTotp.mockResolvedValue({ data: { session: {} }, error: null });
	restore = [enableReactActEnvironment(), stubResizeObserver()];
});

afterEach(() => {
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("OtpForm · 两因子验证通过后跳转", () => {
	it("站外 redirectTo → 回落默认落点，不离开本站", async () => {
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountForm();

		await submitCode(container);

		expect(slots.verifyTotp).toHaveBeenCalledWith({ code: "123456" });
		expectNavigatedTo(DEFAULT);

		await unmount();
	});

	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
	])("非法形态（%s）同样回落默认落点", async (_label, value) => {
		slots.query = `redirectTo=${encodeURIComponent(value)}`;
		const { container, unmount } = await mountForm();

		await submitCode(container);

		expectNavigatedTo(DEFAULT);

		await unmount();
	});

	it("站内相对路径 → 验证通过后原样转发", async () => {
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountForm();

		await submitCode(container);

		expectNavigatedTo(JOIN_PAGE);

		await unmount();
	});

	it("未带 redirectTo → 默认落点（既有行为）", async () => {
		const { container, unmount } = await mountForm();

		await submitCode(container);

		expectNavigatedTo(DEFAULT);

		await unmount();
	});

	it("带 invitationId → 仍优先去组织邀请页（既有行为）", async () => {
		slots.query = `invitationId=inv-1&redirectTo=${encodeURIComponent("/events/other")}`;
		const { container, unmount } = await mountForm();

		await submitCode(container);

		expectNavigatedTo("/orgs/organization-invitation/inv-1");

		await unmount();
	});
});
