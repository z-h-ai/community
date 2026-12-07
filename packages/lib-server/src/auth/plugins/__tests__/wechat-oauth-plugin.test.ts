import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * HH-ITER-R1-A6：两个微信 provider config 必须都开 overrideUserInfo
 * （better-auth 1.4.18 genericOAuth 的实际键名；写在 config 上的
 * `overrideUserInfoOnSignIn` 不生效，见 wechat-oauth-plugin.ts 注释块），
 * 否则扫码登录从不刷新 User.name/image，签到名单显示不出真实微信昵称。
 */

const genericOAuthCalls = vi.hoisted(() => {
	return [] as Array<{ config: Array<Record<string, unknown>> }>;
});

vi.mock("better-auth/plugins/generic-oauth", () => ({
	genericOAuth: (pluginOptions: {
		config: Array<Record<string, unknown>>;
	}) => {
		genericOAuthCalls.push(pluginOptions);
		return { id: "genericOAuth", config: pluginOptions.config };
	},
}));

// 切断 wechat-cross-provider-link → database（pg 连接池）的 import 链
vi.mock("@community/lib-server/auth/lib/wechat-cross-provider-link", () => ({
	findLinkedWeChatUserEmail: vi.fn(async () => null),
}));

import {
	createDualWeChatOAuthPlugin,
	createWeChatOAuthPlugin,
} from "../wechat-oauth-plugin";

const lastConfig = (): Array<Record<string, unknown>> => {
	const call = genericOAuthCalls.at(-1);
	if (!call) {
		throw new Error("genericOAuth was not invoked");
	}
	return call.config;
};

describe("wechat-oauth-plugin overrideUserInfo (HH-ITER-R1-A6)", () => {
	beforeEach(() => {
		genericOAuthCalls.length = 0;
	});

	it("single-plugin: both providers override user info on sign-in", () => {
		createWeChatOAuthPlugin({
			appId: "wx-test-app",
			appSecret: "wx-test-secret",
		});

		const config = lastConfig();
		expect(config.map((provider) => provider.providerId)).toEqual([
			"wechat-pc",
			"wechat-mobile",
		]);
		for (const provider of config) {
			expect(provider.overrideUserInfo).toBe(true);
		}
	});

	it("dual-plugin: both providers override user info on sign-in", () => {
		createDualWeChatOAuthPlugin({
			website: { appId: "wx-site", appSecret: "site-secret" },
			serviceAccount: {
				appId: "wx-service",
				appSecret: "service-secret",
			},
		});

		const config = lastConfig();
		expect(config.map((provider) => provider.providerId)).toEqual([
			"wechat-pc",
			"wechat-mobile",
		]);
		for (const provider of config) {
			expect(provider.overrideUserInfo).toBe(true);
		}
	});

	it("never sets the ineffective overrideUserInfoOnSignIn key", () => {
		createWeChatOAuthPlugin({
			appId: "wx-test-app",
			appSecret: "wx-test-secret",
		});
		createDualWeChatOAuthPlugin({
			website: { appId: "wx-site", appSecret: "site-secret" },
			serviceAccount: {
				appId: "wx-service",
				appSecret: "service-secret",
			},
		});

		for (const { config } of genericOAuthCalls) {
			for (const provider of config) {
				// 防回归：文档口径的键名在 1.4.18 的 genericOAuth config 上是死键
				expect("overrideUserInfoOnSignIn" in provider).toBe(false);
			}
		}
	});
});
