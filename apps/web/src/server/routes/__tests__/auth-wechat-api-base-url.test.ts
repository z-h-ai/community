import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * WX-LAUNCH-01：微信服务端接口根地址的非生产覆盖。
 *
 * 没有开放平台凭据的机器要能把 OAuth 回调整条链路跑通，靠 WECHAT_API_BASE_URL
 * 指向本地假微信服务。这个覆盖只在非生产构建下生效——生产里无论环境变量
 * 怎么配都必须连微信官方地址（否则验证码 / token 会被发往别处）。
 */
import { resolveWeChatApiBaseUrl } from "@community/lib-server/auth/plugins/wechat-oauth-plugin";

describe("resolveWeChatApiBaseUrl", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
	});

	it("默认连微信官方地址", () => {
		expect(resolveWeChatApiBaseUrl({ NODE_ENV: "development" })).toBe(
			"https://api.weixin.qq.com",
		);
	});

	it("非生产：WECHAT_API_BASE_URL 生效，末尾斜杠去掉", () => {
		expect(
			resolveWeChatApiBaseUrl({
				NODE_ENV: "development",
				WECHAT_API_BASE_URL: "http://127.0.0.1:8996/",
			}),
		).toBe("http://127.0.0.1:8996");
		expect(
			resolveWeChatApiBaseUrl({
				NODE_ENV: "test",
				WECHAT_API_BASE_URL: "  http://127.0.0.1:8996  ",
			}),
		).toBe("http://127.0.0.1:8996");
	});

	it.each(["production", "PRODUCTION"])(
		"生产构建（NODE_ENV=%s）：忽略覆盖",
		(nodeEnv) => {
			expect(
				resolveWeChatApiBaseUrl({
					NODE_ENV: nodeEnv,
					WECHAT_API_BASE_URL: "http://evil.example",
				}),
			).toBe("https://api.weixin.qq.com");
		},
	);

	it("非生产但覆盖为空白 → 仍连官方地址", () => {
		expect(
			resolveWeChatApiBaseUrl({
				NODE_ENV: "development",
				WECHAT_API_BASE_URL: "   ",
			}),
		).toBe("https://api.weixin.qq.com");
	});

	it("缺省入参读 process.env", () => {
		vi.stubEnv("NODE_ENV", "development");
		vi.stubEnv("WECHAT_API_BASE_URL", "http://127.0.0.1:8996");

		expect(resolveWeChatApiBaseUrl()).toBe("http://127.0.0.1:8996");
	});
});
