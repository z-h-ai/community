import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * WX-AUTH-01：SocialSigninButton 自身的微信闸门。
 *
 * 该组件是所有「微信登录」按钮的唯一渲染出口（登录页/注册页都经由它）。
 * 闸门放在组件内部而不是只放在调用方：无论谁渲染 <SocialSigninButton
 * provider="wechat" />，开关关闭时都不得产出可点的微信入口。
 *
 * 开关是模块加载期求值的常量，故「开启」用例先 stubEnv 再 resetModules
 * 重新加载模块图。
 */
const mocks = vi.hoisted(() => ({ query: "" as string }));

vi.mock("next/navigation", () => ({
	useSearchParams: () => new URLSearchParams(mocks.query),
}));
vi.mock("nuqs", () => ({
	parseAsString: { parse: (value: string) => value },
	useQueryState: (key: string) => {
		const value = new URLSearchParams(mocks.query).get(key) ?? "";
		return [value, vi.fn()];
	},
}));
vi.mock("@community/config", () => ({
	config: {
		auth: {
			enableSocialLogin: true,
			redirectAfterSignIn: "/events",
		},
	},
}));
vi.mock("@community/lib-client/auth/client", () => ({ authClient: {} }));
vi.mock("next/image", () => ({
	default: (props: Record<string, unknown>) =>
		React.createElement("img", props),
}));

const loadButton = async () => {
	vi.resetModules();
	return await import("../SocialSigninButton");
};

describe("SocialSigninButton 微信闸门（WX-AUTH-01）", () => {
	beforeEach(() => {
		mocks.query = "";
	});

	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	it("默认（开关关闭）：provider=wechat 渲染为空，不露出微信入口", async () => {
		const { SocialSigninButton } = await loadButton();

		const html = renderToStaticMarkup(
			<SocialSigninButton provider="wechat" />,
		);

		expect(html).toBe("");
	});

	it("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=true：渲染微信登录按钮", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		const { SocialSigninButton } = await loadButton();

		const html = renderToStaticMarkup(
			<SocialSigninButton provider="wechat" className="gate-btn" />,
		);

		expect(html).toContain("微信登录");
		expect(html).toContain("gate-btn");
	});
});
