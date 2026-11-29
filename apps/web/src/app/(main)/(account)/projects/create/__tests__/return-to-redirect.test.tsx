// @vitest-environment jsdom
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
	clickElement,
	enableReactActEnvironment,
	mountClient,
} from "@/test/client-mount";

import CreateProjectPage from "../page";

/**
 * TEAM-QR-01 安全跟进：作品创建页的回跳目标白名单（参数名是 returnTo）。
 *
 * 与登录表单同一类问题：/projects/create?returnTo=https://evil.example 创建成功后
 * router.push(returnTo) 即被带离本站。入口（活动详情 / 报名弹窗）拼的都是站内
 * 路径，站外值只能来自手工构造的链接。
 *
 * 真实渲染（jsdom + createRoot + act）：ProjectCreateForm 替身捕获 onSubmit，
 * 由测试触发提交，fetch 返回成功后断言 router.push 的目标。
 */

const slots = vi.hoisted(() => ({
	replace: vi.fn(),
	push: vi.fn(),
	query: "",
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
		usePathname: () => "/projects/create",
		useSearchParams: () => {
			if (!cache.has(slots.query)) {
				cache.set(slots.query, new URLSearchParams(slots.query));
			}
			return cache.get(slots.query);
		},
	};
});

vi.mock("@shared/auth/hooks/use-session", () => ({
	useSession: () => ({ user: { id: "user-1" } }),
}));

vi.mock("@/modules/public/shared/components/MobilePageHeader", () => ({
	MobilePageHeader: () => null,
}));

vi.mock("../ProjectCreateForm", () => ({
	ProjectCreateForm: (props: {
		onSubmit: (data: unknown) => Promise<void>;
		isLoading: boolean;
	}) =>
		React.createElement(
			"button",
			{
				type: "button",
				"data-testid": "create-project-submit",
				onClick: () => void props.onSubmit({ name: "新作品" }),
			},
			"submit-stub",
		),
}));

vi.mock("next-intl", () => ({
	useTranslations: () => (key: string) => key,
}));

vi.mock("next/link", () => ({
	default: (props: { href?: string; children?: React.ReactNode }) =>
		React.createElement("a", { href: props.href }, props.children),
}));

vi.mock("sonner", () => ({
	toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));

vi.mock("nprogress", () => ({
	default: { start: vi.fn(), done: vi.fn(), configure: vi.fn() },
}));

const DEFAULT = "/projects";
const RETURN_PAGE = "/events/HgJ4A7Vw?tab=works";
const OFF_SITE = "https://evil.example/phish";

function mountPage() {
	return mountClient(<CreateProjectPage />);
}

function pushTargets(): string[] {
	return slots.push.mock.calls.map((call) => call[0]);
}

/** 触发表单提交（创建成功） */
async function submitCreate(container: HTMLElement) {
	const trigger = container.querySelector<HTMLElement>(
		'[data-testid="create-project-submit"]',
	);
	expect(trigger).not.toBeNull();
	await clickElement(trigger as HTMLElement);
}

let restore: Array<() => void> = [];

beforeEach(() => {
	vi.clearAllMocks();
	slots.query = "";
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => ({ ok: true, json: async () => ({ data: {} }) })),
	);
	restore = [enableReactActEnvironment()];
});

afterEach(() => {
	vi.unstubAllGlobals();
	for (const undo of restore.reverse()) undo();
	restore = [];
});

describe("CreateProjectPage · 创建成功后的回跳（returnTo）", () => {
	it("站外 returnTo → 回落默认落点 /projects，不离开本站", async () => {
		slots.query = `returnTo=${encodeURIComponent(OFF_SITE)}`;
		const { container, unmount } = await mountPage();

		await submitCreate(container);

		expect(fetch).toHaveBeenCalledWith(
			"/api/projects",
			expect.objectContaining({ method: "POST" }),
		);
		expect(pushTargets()).toEqual([DEFAULT]);

		await unmount();
	});

	it.each([
		["协议相对 //host", "//evil.example/phish"],
		["反斜杠 /\\host", "/\\evil.example"],
		["javascript: 伪协议", "javascript:alert(document.cookie)"],
	])("非法形态（%s）同样回落默认落点", async (_label, value) => {
		slots.query = `returnTo=${encodeURIComponent(value)}`;
		const { container, unmount } = await mountPage();

		await submitCreate(container);

		expect(pushTargets()).toEqual([DEFAULT]);

		await unmount();
	});

	it("站内相对路径（含 query）→ 原样转发", async () => {
		slots.query = `returnTo=${encodeURIComponent(RETURN_PAGE)}`;
		const { container, unmount } = await mountPage();

		await submitCreate(container);

		expect(pushTargets()).toEqual([RETURN_PAGE]);

		await unmount();
	});

	it("未带 returnTo → 默认落点 /projects（既有行为）", async () => {
		const { container, unmount } = await mountPage();

		await submitCreate(container);

		expect(pushTargets()).toEqual([DEFAULT]);

		await unmount();
	});
});
