// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	clickElement,
	enableReactActEnvironment,
	findElementByText,
	mountClient,
} from "@/test/client-mount";

import { OnboardingForm } from "../OnboardingForm";

/**
 * TEAM-QR-01 安全跟进：新手引导页（/onboarding）的回跳目标白名单。
 *
 * 修复前 redirectTo 直接取 URL 参数（缺省 "/"）：proxy 会把未完成引导的登录
 * 用户连同 redirectTo 一起送到 /onboarding，完成后 router.replace(redirectTo)，
 * 于是 /onboarding?redirectTo=https://evil.example 点「完成设置 / 暂时跳过」即被
 * 带离本站。
 *
 * 真实渲染（jsdom + createRoot + act）：点「暂时跳过」按钮触发跳转。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
	updateUser: vi.fn(),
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
		usePathname: () => "/onboarding",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

// 夹具用户带头像：头像区块（非本测试对象）把 FormItem 渲染在 FormField 之外，
// 共享 useFormField 会抛错——无头像用户本来就会触发，与本票无关，这里绕开。
vi.mock("@account/auth/hooks/use-session", () => ({
	useSession: () => ({
		user: {
			id: "user-1",
			name: "林一",
			username: "linyi",
			image: "https://example.com/avatar.png",
		},
	}),
}));

vi.mock("@account/profile/components/UserRoleInput", () => ({
	UserRoleInput: () => null,
}));

vi.mock("@account/settings/components/UserAvatarUpload", () => ({
	UserAvatarUpload: () => null,
}));

vi.mock("@/actions/clear-cache", () => ({
	clearCache: vi.fn(async () => {}),
}));

vi.mock("@community/lib-client/auth/client", () => ({
	authClient: { updateUser: slots.updateUser },
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("sonner", () => ({
	toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("nprogress", () => ({
	default: { start: vi.fn(), done: vi.fn(), configure: vi.fn() },
}));

const DEFAULT = "/";
const JOIN_PAGE = "/events/HgJ4A7Vw/submissions/sub-1/join/tok_abc-123";
const OFF_SITE = "https://evil.example/phish";

function mountForm() {
	return mountClient(<OnboardingForm />);
}

function replaceTargets(): string[] {
	return slots.replace.mock.calls.map((call) => call[0]);
}

/** 点「暂时跳过，稍后设置」 */
async function clickSkip(container: HTMLElement) {
	await clickElement(
		findElementByText(container, "button", "暂时跳过，稍后设置"),
	);
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	slots.updateUser.mockResolvedValue({ data: { user: {} }, error: null });
	restore = [enableReactActEnvironment()];
});

afterEach(() => {
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("OnboardingForm · 点「暂时跳过」后的跳转", () => {
	it("站外 redirectTo → 回落默认落点 /，不离开本站", async () => {
		slots.query = `redirectTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountForm();

		await clickSkip(container);

		expect(slots.updateUser).toHaveBeenCalledWith({
			onboardingComplete: true,
		});
		expect(replaceTargets()).toEqual([DEFAULT]);

		await unmount();
	});

	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
	])("非法形态（%s）同样回落默认落点", async (_label, value) => {
		slots.query = `redirectTo=${encodeURIComponent(value)}`;
		const { container, unmount } = await mountForm();

		await clickSkip(container);

		expect(replaceTargets()).toEqual([DEFAULT]);

		await unmount();
	});

	it("站内相对路径 → 原样转发", async () => {
		slots.query = `redirectTo=${encodeURIComponent(JOIN_PAGE)}`;
		const { container, unmount } = await mountForm();

		await clickSkip(container);

		expect(replaceTargets()).toEqual([JOIN_PAGE]);

		await unmount();
	});

	it("未带 redirectTo → 默认落点 /（既有行为）", async () => {
		const { container, unmount } = await mountForm();

		await clickSkip(container);

		expect(replaceTargets()).toEqual([DEFAULT]);

		await unmount();
	});
});
