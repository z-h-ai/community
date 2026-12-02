import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：设置页「关联账户」里的微信连接入口随开关收口。
 *
 * 修复前 ConnectedAccountsBlock 只要被渲染就列出 oAuthProviders 全量
 *（当前只有微信），于是登录关闭时仍露出「连接」按钮，点了会走进不可用的
 * 微信绑定。修复后组件内部按开关过滤 provider；一个可用 provider 都没有时
 * 整块不渲染（避免留一个空标题）。
 */
const mocks = vi.hoisted(() => ({
	query: "",
	accounts: [] as Array<{ providerId?: string }>,
	toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(mocks.query),
}));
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
vi.mock("@community/lib-client/auth/client", () => ({ authClient: {} }));
vi.mock("@account/auth/lib/api", () => ({
	useUserAccountsQuery: () => ({
		data: mocks.accounts,
		isPending: false,
	}),
}));
vi.mock("@shared/components/SettingsItem", () => ({
	SettingsItem: ({
		title,
		children,
	}: {
		title: string;
		children?: React.ReactNode;
	}) =>
		React.createElement(
			"section",
			{ "data-settings-title": title },
			children,
		),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.toastError } }));
vi.mock("next/image", () => ({
	default: (props: Record<string, unknown>) =>
		React.createElement("img", props),
}));

const OAUTH_PROVIDERS_ALIAS = "@account/auth/constants/oauth-providers";

/**
 * vitest alias 不覆盖 @account/*（见 login-session-refetch.test.ts 说明），这里
 * 把该说明符转发到真实模块，组件走的是真实开关解析而不是手写替身。
 *
 * 必须用 doMock 而不是顶层 vi.mock：hoisted 工厂的求值结果不随
 * resetModules 失效，stubEnv 后读到的仍是旧开关；doMock 每次用例重新注册。
 */
const render = async () => {
	vi.resetModules();
	vi.doMock(
		OAUTH_PROVIDERS_ALIAS,
		async () => await import("../../../auth/constants/oauth-providers"),
	);
	const { ConnectedAccountsBlock } = await import(
		"../ConnectedAccountsBlock"
	);
	return renderToStaticMarkup(<ConnectedAccountsBlock />);
};

describe("关联账户块微信闸门（WX-AUTH-01）", () => {
	beforeEach(() => {
		mocks.query = "";
		mocks.accounts = [];
		mocks.toastError.mockClear();
	});

	afterEach(() => {
		vi.doUnmock(OAUTH_PROVIDERS_ALIAS);
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("默认（开关关闭）：没有任何可用 provider，整块不渲染", async () => {
		const html = await render();

		expect(html).toBe("");
	});

	it("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=true：渲染 WeChat 行与「连接」按钮", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");

		const html = await render();

		expect(html).toContain("WeChat");
		expect(html).toContain("连接");
		expect(html).toContain("关联账户");
	});

	/**
	 * WX-AUTH-01：绑定失败的回站反馈。绑定请求的 errorCallbackURL 默认为
	 * 「当前页 + error=wechat」，better-auth 出错时重定向回该地址并再追加一个
	 * &error=<库内错误码>。用户被送回发起页时必须看到提示，而不是像之前那样
	 * 被丢到 /?error=<code> 且毫无反馈。
	 */
	it("开关开启且回站 URL 带 error=wechat → 渲染绑定失败提示", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		mocks.query = "error=wechat&error=oauth_code_verification_failed";

		const html = await render();

		expect(html).toContain("微信绑定未完成，请重试");
		expect(html).not.toContain("还没完成手机号绑定");
		expect(html).toContain('role="alert"');
		// 列表仍在，用户可以直接重试
		expect(html).toContain("连接");
	});

	/**
	 * WX-LAUNCH-01：库内错误码是 account_already_linked_to_different_user 时，
	 * 说明这个微信身份还挂在一个没完成绑定的临时账号上。单纯「请重试」解决
	 * 不了，必须告诉用户走「微信登录 + 验证手机号」。
	 */
	it("回站 URL 带-account_already_linked_to_different_user → 给出走得通的说明", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		mocks.query =
			"error=wechat&error=account_already_linked_to_different_user";

		const html = await render();

		expect(html).toContain("还没完成手机号绑定");
		expect(html).toContain("改用「微信登录」并验证手机号");
		expect(html).not.toContain("微信绑定未完成，请重试");
	});

	it("开关开启但没有微信失败标记 → 不出提示", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		mocks.query = "error=access_denied";

		const html = await render();

		expect(html).not.toContain("微信绑定未完成");
	});
});
