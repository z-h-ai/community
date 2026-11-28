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
