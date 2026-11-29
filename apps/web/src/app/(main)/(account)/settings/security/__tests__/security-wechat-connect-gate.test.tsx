import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：设置页安全页的「关联账户」块随微信开关收口。
 *
 * 修复前 page.tsx 只判 config.auth.enableSocialLogin（硬编码 true），于是
 * 微信登录关闭时设置页仍渲染 ConnectedAccountsBlock、露出「连接」按钮。
 * 修复后追加「至少有一个启用的 OAuth provider」条件：开关关闭且没有其它
 * provider 时整块不挂载。
 *
 * 驱动方式沿用 security-password-branch.test.tsx：mock 全部依赖后直接 await
 * 页面函数拿 JSX 树，按 stub 组件引用判定分支。开关是模块加载期常量，
 * 「开启」用例 stubEnv 后 resetModules 重新加载页面模块图。
 */
const mocks = vi.hoisted(() => ({
	getSession: vi.fn(),
	getUserAccounts: vi.fn(),
	getUserPasskeys: vi.fn(),
	config: {
		auth: {
			enablePasswordLogin: false,
			enableSocialLogin: true,
			enablePasskeys: false,
			enableTwoFactor: false,
		},
	},
}));

/** 关联账户块 stub：用引用身份在 JSX 树里判定是否被渲染 */
const stubs = vi.hoisted(() => {
	const mk = () => () => null;
	return { ConnectedAccountsBlock: mk() };
});

vi.mock("@account/settings/components/ActiveSessionsBlock", () => ({
	ActiveSessionsBlock: () => null,
}));
vi.mock("@account/settings/components/ChangePassword", () => ({
	ChangePasswordForm: () => null,
}));
vi.mock("@account/settings/components/SetPassword", () => ({
	SetPasswordForm: () => null,
}));
vi.mock("@account/settings/components/ConnectedAccountsBlock", () => ({
	ConnectedAccountsBlock: stubs.ConnectedAccountsBlock,
}));
vi.mock("@account/settings/components/EventsTokenBlock", () => ({
	EventsTokenBlock: () => null,
}));
vi.mock("@account/settings/components/PasskeysBlock", () => ({
	PasskeysBlock: () => null,
}));
vi.mock("@account/settings/components/PhoneNumberBindingBlock", () => ({
	PhoneNumberBindingBlock: () => null,
}));
vi.mock("@account/settings/components/TwoFactorBlock", () => ({
	TwoFactorBlock: () => null,
}));
vi.mock("@community/config", () => ({ config: mocks.config }));
vi.mock("@community/lib-server/server", () => ({
	getServerQueryClient: () => ({ prefetchQuery: async () => {} }),
}));
vi.mock("@shared/auth/lib/api", () => ({
	userAccountQueryKey: ["user-accounts"],
}));
vi.mock("@shared/auth/lib/server", () => ({
	getSession: mocks.getSession,
	getUserAccounts: mocks.getUserAccounts,
}));
vi.mock("@shared/components/SettingsList", () => ({
	SettingsList: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
}));
vi.mock("next-intl/server", () => ({
	getTranslations: async () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/image", () => ({
	default: (props: Record<string, unknown>) =>
		React.createElement("img", props),
}));

/** 递归收集 JSX 树里的组件类型引用 */
const collectTypes = (node: unknown, acc: unknown[] = []): unknown[] => {
	if (!node || typeof node !== "object") {
		return acc;
	}
	const el = node as { type?: unknown; props?: { children?: unknown } };
	if (el.type !== undefined) {
		acc.push(el.type);
	}
	const kids = el.props?.children;
	if (Array.isArray(kids)) {
		for (const kid of kids) {
			collectTypes(kid, acc);
		}
	} else {
		collectTypes(kids, acc);
	}
	return acc;
};

const OAUTH_PROVIDERS_ALIAS = "@account/auth/constants/oauth-providers";

/**
 * vitest alias 不覆盖 @account/*（见 login-session-refetch.test.ts 说明），这里
 * 把该说明符转发到真实模块，页面走的是真实开关解析而不是手写替身。
 *
 * 必须用 doMock 而不是顶层 vi.mock：hoisted 工厂的求值结果不随
 * resetModules 失效，stubEnv 后读到的仍是旧开关；doMock 每次用例重新注册。
 */
const renderPage = async () => {
	vi.resetModules();
	vi.doMock(
		OAUTH_PROVIDERS_ALIAS,
		async () =>
			await import(
				"../../../../../../modules/account/auth/constants/oauth-providers"
			),
	);
	const page = await import("../page");
	const tree = await page.default();
	return collectTypes(tree);
};

describe("设置页安全页关联账户块闸门（WX-AUTH-01）", () => {
	beforeEach(() => {
		mocks.getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
		mocks.getUserAccounts.mockReset().mockResolvedValue([]);
		mocks.getUserPasskeys.mockReset().mockResolvedValue([]);
		mocks.config.auth.enableSocialLogin = true;
	});

	afterEach(() => {
		vi.doUnmock(OAUTH_PROVIDERS_ALIAS);
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("enableSocialLogin=true 但微信开关关闭：不渲染关联账户块", async () => {
		const types = await renderPage();

		expect(types).not.toContain(stubs.ConnectedAccountsBlock);
	});

	it("enableSocialLogin=true 且 NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=true：渲染关联账户块", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");

		const types = await renderPage();

		expect(types).toContain(stubs.ConnectedAccountsBlock);
	});

	it("enableSocialLogin=false：即使微信开关开启也不渲染（config 总闸保留）", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		mocks.config.auth.enableSocialLogin = false;

		const types = await renderPage();

		expect(types).not.toContain(stubs.ConnectedAccountsBlock);
	});
});
