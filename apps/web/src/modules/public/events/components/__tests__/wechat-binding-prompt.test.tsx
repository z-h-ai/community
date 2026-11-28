import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：报名支付链路的「绑定微信」引导弹窗随微信登录总开关收口。
 *
 * 修复前 EventRegistrationModal 在非小程序环境一旦下单报 WECHAT_OPENID_REQUIRED
 * （或文案含 openid）就弹 WeChatBindingPrompt，引导用户去做微信 OAuth 绑定——
 * 而微信登录本身是关闭的，点「去绑定微信」只会走进不可用流程。
 *
 * 修复分两层，各自可测：
 * 1. 调用方只在开关开启时打开弹窗（接线契约见
 *    event-registration-modal-wechat-binding.test.ts，那里同时锁定「小程序
 *    bind-token 支付恢复分支不受开关影响」）；
 * 2. 组件自身闸门（本文件）：开关关闭时即便被 <WeChatBindingPrompt open />
 *    渲染，也输出空，防其它调用方绕过。
 */
vi.mock("next-intl", async () => {
	const { default: zh } = await import(
		"@community/lib-shared/i18n/translations/zh.json"
	);
	const resolve = (scope: string, key: string) => {
		const value = [scope, key]
			.filter(Boolean)
			.join(".")
			.split(".")
			.reduce<Record<string, unknown> | string | undefined>(
				(node, part) =>
					node && typeof node === "object"
						? (node as Record<string, unknown>)[part]
						: undefined,
				zh as Record<string, unknown>,
			);
		return typeof value === "string" ? value : key;
	};
	return {
		useTranslations: (scope?: string) => (key: string) =>
			resolve(scope ?? "", key),
	};
});
// Radix Dialog 在 SSR 静态渲染下 Portal 不产出内容，换成按 open 直出的 stub
vi.mock("@community/ui/ui/dialog", () => ({
	Dialog: ({
		open,
		children,
	}: {
		open: boolean;
		children?: React.ReactNode;
	}) =>
		open
			? React.createElement("div", { "data-testid": "dialog" }, children)
			: null,
	DialogContent: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
	DialogDescription: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("p", null, children),
	DialogFooter: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("footer", null, children),
	DialogHeader: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("header", null, children),
	DialogTitle: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("h2", null, children),
}));
vi.mock("@community/lib-client/auth/client", () => ({ authClient: {} }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const OAUTH_PROVIDERS_ALIAS = "@account/auth/constants/oauth-providers";

/**
 * vitest alias 不覆盖 @account/*（见 login-session-refetch.test.ts 说明），这里
 * 把该说明符转发到真实模块，走的是真实开关解析而不是手写替身。
 *
 * 必须用 doMock 而不是顶层 vi.mock：hoisted 工厂的求值结果不随
 * resetModules 失效，stubEnv 后读到的仍是旧开关；doMock 每次用例重新注册。
 */
const load = async () => {
	vi.resetModules();
	vi.doMock(
		OAUTH_PROVIDERS_ALIAS,
		async () =>
			await import("../../../../account/auth/constants/oauth-providers"),
	);
	return await import("../WeChatBindingPrompt");
};

describe("WeChatBindingPrompt 组件自身闸门（WX-AUTH-01）", () => {
	afterEach(() => {
		vi.doUnmock(OAUTH_PROVIDERS_ALIAS);
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("默认（开关关闭）：open 也渲染为空", async () => {
		const { WeChatBindingPrompt } = await load();

		const html = renderToStaticMarkup(
			<WeChatBindingPrompt open onOpenChange={vi.fn()} />,
		);

		expect(html).toBe("");
	});

	it("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=true：open 时渲染引导弹窗", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		const { WeChatBindingPrompt } = await load();

		const html = renderToStaticMarkup(
			<WeChatBindingPrompt open onOpenChange={vi.fn()} />,
		);

		expect(html).toContain("绑定微信后继续支付");
		expect(html).toContain("去绑定微信");
	});
});
