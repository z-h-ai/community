import enMessages from "@community/lib-shared/i18n/translations/en.json";
import zhMessages from "@community/lib-shared/i18n/translations/zh.json";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：登录页（LoginMethodSelector）的微信入口随开关收口。
 *
 * SocialSigninButton 被 stub 成带 data-social-provider 的按钮：这里要验证的
 * 是「登录页是否把微信条目渲染出来」这一层闸门，组件自身的闸门另见
 * social-signin-button-wechat-gate.test.tsx。next-intl 用真实 zh 文案，便于
 * 断言用户实际看到的文字。
 */
const mocks = vi.hoisted(() => ({
	query: "",
	socialRenders: [] as string[],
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
vi.mock("@/hooks/router", () => ({
	useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@community/config", () => ({
	config: {
		auth: {
			enableSocialLogin: true,
			enablePhoneLogin: true,
			enablePasswordLogin: true,
			enableSignup: true,
			redirectAfterSignIn: "/events",
			redirectAfterLogout: "/auth/login",
		},
	},
}));
vi.mock(
	"@account/organizations/components/OrganizationInvitationAlert",
	() => ({ OrganizationInvitationAlert: () => null }),
);
vi.mock("../SocialSigninButton", () => ({
	SocialSigninButton: (props: { provider: string }) => {
		mocks.socialRenders.push(props.provider);
		return React.createElement(
			"button",
			{ type: "button", "data-social-provider": props.provider },
			`social:${props.provider}`,
		);
	},
}));

const render = async () => {
	vi.resetModules();
	const { LoginMethodSelector } = await import("../LoginMethodSelector");
	return renderToStaticMarkup(<LoginMethodSelector />);
};

describe("登录页微信入口闸门（WX-AUTH-01）", () => {
	beforeEach(() => {
		mocks.query = "";
		mocks.socialRenders.length = 0;
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("默认（开关关闭）：不渲染微信登录条目，手机号/邮箱入口照常", async () => {
		const html = await render();

		expect(mocks.socialRenders).not.toContain("wechat");
		expect(html).not.toContain("social:wechat");
		expect(html).toContain("手机号登录");
		expect(html).toContain("邮箱登录");
	});

	it("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=true：渲染微信登录条目", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");

		const html = await render();

		expect(mocks.socialRenders).toContain("wechat");
		expect(html).toContain('data-social-provider="wechat"');
	});
});

/**
 * WX-AUTH-01：微信 OAuth 失败回站提示。
 *
 * 此前谁都不传 errorCallbackURL，失败落到 /?error=<code>，登录页没有任何
 * 提示。现在登录失败的 errorCallbackURL 为 /auth/login?error=wechat&redirectTo=…；
 * better-auth 回调出错时还会在其后追加一个 &error=<库内错误码>
 * （generic-oauth routes.mjs redirectOnError），所以页面按「出现 error=wechat」
 * 判定，而不是读单个 error 值。
 */
describe("登录页 OAuth 失败回站提示（WX-AUTH-01）", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("URL 带 error=wechat（含 better-auth 追加的第二个 error）→ 渲染友好提示", async () => {
		mocks.query =
			"error=wechat&redirectTo=%2Fevents%2F1&error=oauth_code_verification_failed";

		const html = await render();

		expect(html).toContain("微信登录未完成，请重试或改用手机号登录");
		expect(html).toContain('role="alert"');
		// 提示不替代登录入口：手机号/邮箱登录仍可用（文案里「改用手机号登录」才成立）
		expect(html).toContain("手机号登录");
		expect(html).toContain("邮箱登录");
	});

	it.each([
		[""],
		["redirect=%2Fevents%2F1"],
		["error=access_denied"],
		["error=oauth_code_verification_failed"],
		["redirectTo=%2Fevents%2F1"],
	])("query %j 不含微信失败标记 → 无提示", async (query) => {
		mocks.query = query;

		const html = await render();

		expect(html).not.toContain("微信登录未完成");
	});
});

describe("OAuth 失败提示文案 i18n（WX-AUTH-01）", () => {
	const readPath = (source: unknown, path: string) =>
		path.split(".").reduce<unknown>((node, key) => {
			if (!node || typeof node !== "object") {
				return undefined;
			}
			return (node as Record<string, unknown>)[key];
		}, source);

	it.each([
		["登录失败", "auth.login.wechatLoginFailed"],
		[
			"设置页绑定失败",
			"settings.account.security.connectedAccounts.linkFailed",
		],
	])("%s：zh 与 en 都有非空文案", (_label, path) => {
		const zh = readPath(zhMessages, path);
		const en = readPath(enMessages, path);

		expect(typeof zh).toBe("string");
		expect(typeof en).toBe("string");
		expect(zh).not.toBe(path.split(".").at(-1));
		expect(en).not.toBe(path.split(".").at(-1));
	});
});
