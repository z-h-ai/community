import React from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import AccountSettingsPage from "../page";

/**
 * T-ACCT-V5-03 · ACCOUNT-008：已设密码用户被展示「设置密码」。
 *
 * D-诊断：security/page.tsx 按 `account.provider === "credential"` 判定，
 * 而 better-auth 1.4.18 listUserAccounts 返回字段是 providerId（无
 * provider）→ 判定恒 false → 已设密码用户只看到「设置密码」入口，误点会
 * 触发重置邮件，UI 改密码不可达。
 *
 * 修复：改用 providerId。本文件驱动真实 page（服务端组件无 hook，可直接
 * await 调用拿 JSX 树），mock 全部依赖后按渲染出的表单 stub 断言分支。
 */

const mocks = vi.hoisted(() => ({
	getSession: vi.fn(),
	getUserAccounts: vi.fn(),
	getUserPasskeys: vi.fn(),
	redirect: vi.fn((url: string) => {
		throw new Error(`REDIRECT:${url}`);
	}),
}));

/** 密码两表单 stub：用引用身份在 JSX 树里判定哪个分支被渲染 */
const stubs = vi.hoisted(() => {
	const mk = () => () => null;
	return { ChangePasswordForm: mk(), SetPasswordForm: mk() };
});

vi.mock("@account/settings/components/ActiveSessionsBlock", () => ({
	ActiveSessionsBlock: () => null,
}));
vi.mock("@account/settings/components/ChangePassword", () => ({
	ChangePasswordForm: stubs.ChangePasswordForm,
}));
vi.mock("@account/settings/components/ConnectedAccountsBlock", () => ({
	ConnectedAccountsBlock: () => null,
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
vi.mock("@account/settings/components/SetPassword", () => ({
	SetPasswordForm: stubs.SetPasswordForm,
}));
vi.mock("@account/settings/components/TwoFactorBlock", () => ({
	TwoFactorBlock: () => null,
}));
// WX-AUTH-01：page 新增 @account/auth/constants/oauth-providers 依赖（vitest
// alias 不覆盖 @account/*），转发到真实模块。本文件用例均为
// enableSocialLogin=false，该依赖不参与任何既有断言。
vi.mock(
	"@account/auth/constants/oauth-providers",
	async () =>
		await import(
			"../../../../../../modules/account/auth/constants/oauth-providers"
		),
);
vi.mock("@community/config", () => ({
	config: {
		auth: {
			enablePasswordLogin: true,
			enableSocialLogin: false,
			enablePasskeys: false,
			enableTwoFactor: false,
		},
	},
}));
vi.mock("@community/lib-server/server", () => ({
	getServerQueryClient: () => ({ prefetchQuery: async () => {} }),
}));
vi.mock("@shared/auth/lib/api", () => ({
	userAccountQueryKey: ["user-accounts"],
	userPasskeyQueryKey: ["user-passkeys"],
}));
vi.mock("@shared/auth/lib/server", () => ({
	getSession: mocks.getSession,
	getUserAccounts: mocks.getUserAccounts,
	getUserPasskeys: mocks.getUserPasskeys,
}));
vi.mock("@shared/components/SettingsList", () => ({
	SettingsList: ({ children }: { children?: React.ReactNode }) =>
		React.createElement("div", null, children),
}));
vi.mock("next-intl/server", () => ({
	getTranslations: async () => (key: string) => key,
}));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));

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

const renderPage = async () => {
	const tree = await AccountSettingsPage();
	return collectTypes(tree);
};

describe("T-ACCT-V5-03 · ACCOUNT-008 已设密码判定（providerId 对齐 better-auth）", () => {
	beforeEach(() => {
		mocks.getSession.mockReset().mockResolvedValue({ user: { id: "u1" } });
		mocks.getUserAccounts.mockReset();
		mocks.getUserPasskeys.mockReset().mockResolvedValue([]);
	});

	it("providerId='credential'（better-auth 真实形态）→ 修改密码分支", async () => {
		mocks.getUserAccounts.mockResolvedValue([
			{ providerId: "credential", accountId: "a1" },
		]);

		const types = await renderPage();

		expect(types).toContain(stubs.ChangePasswordForm);
		expect(types).not.toContain(stubs.SetPasswordForm);
	});

	it("多条 account 混合，其中一条 credential → 修改密码分支", async () => {
		mocks.getUserAccounts.mockResolvedValue([
			{ providerId: "github", accountId: "g1" },
			{ providerId: "credential", accountId: "a2" },
		]);

		const types = await renderPage();

		expect(types).toContain(stubs.ChangePasswordForm);
	});

	it("空列表 → 设置密码分支", async () => {
		mocks.getUserAccounts.mockResolvedValue([]);

		const types = await renderPage();

		expect(types).toContain(stubs.SetPasswordForm);
		expect(types).not.toContain(stubs.ChangePasswordForm);
	});

	it("undefined（未登录过密码）→ 设置密码分支（?. 安全兜底）", async () => {
		mocks.getUserAccounts.mockResolvedValue(undefined);

		const types = await renderPage();

		expect(types).toContain(stubs.SetPasswordForm);
	});

	it("守卫回归：仅旧字段 provider='credential' 无 providerId → 仍设置密码分支（证明判定用 providerId 而非 provider）", async () => {
		mocks.getUserAccounts.mockResolvedValue([
			{ provider: "credential" } as unknown as {
				providerId?: string;
			},
		]);

		const types = await renderPage();

		expect(types).toContain(stubs.SetPasswordForm);
	});

	it("无 session → redirect(/auth/login)", async () => {
		mocks.getSession.mockResolvedValue(null);

		await expect(renderPage()).rejects.toThrow("REDIRECT:/auth/login");
	});
});
