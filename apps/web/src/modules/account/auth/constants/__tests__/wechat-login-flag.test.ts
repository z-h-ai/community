import { afterEach, describe, expect, it, vi } from "vitest";
import * as constants from "../oauth-providers";

/**
 * WX-AUTH-01：微信登录开关来源收口。
 *
 * 修复前 WECHAT_LOGIN_ENABLED 是硬编码 false，恢复入口必须改代码发版；且
 * 设置页「连接微信」只看 config.auth.enableSocialLogin（恒 true），登录被关
 * 时仍露出可点的绑定入口。修复后开关改读构建期环境变量
 * NEXT_PUBLIC_WECHAT_LOGIN_ENABLED，全端入口统一从这一个常量派生。
 *
 * 口径：仅当取值 trim + 小写后严格等于 "true" 才启用，其余（未设置/空串/
 * false/yes/on/数字）一律关闭——默认安全。
 */
describe("parseWeChatLoginEnabled（WX-AUTH-01 构建期开关解析）", () => {
	it.each([
		["unset", undefined, false],
		["空串", "", false],
		["false", "false", false],
		["true", "true", true],
		["TRUE", "TRUE", true],
		['带空白但不等于 true（" yes "）', " yes ", false],
		['数字乱码（"1"）', "1", false],
		["on", "on", false],
		["True", "True", true],
		['首尾空白 + 大小写（" True "）', " True ", true],
		['尾部换行（"true\\n"）', "true\n", true],
		['近似但多一个字符（"true1"）', "true1", false],
	])("%s → %j", (_label, raw, expected) => {
		expect(
			constants.parseWeChatLoginEnabled(raw as string | undefined),
		).toBe(expected);
	});
});

describe("WECHAT_LOGIN_ENABLED 常量与入口过滤", () => {
	afterEach(() => {
		vi.unstubAllEnvs();
		vi.resetModules();
	});

	const load = async () => {
		vi.resetModules();
		return await import("../oauth-providers");
	};

	it("默认（未设置）：开关关闭，可用 provider 列表不含微信", async () => {
		const mod = await load();

		expect(mod.WECHAT_LOGIN_ENABLED).toBe(false);
		expect(mod.getEnabledOAuthProviders()).toEqual([]);
	});

	it("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=true：开关开启，微信回到可用列表", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		const mod = await load();

		expect(mod.WECHAT_LOGIN_ENABLED).toBe(true);
		expect(mod.getEnabledOAuthProviders()).toEqual(["wechat"]);
	});

	it("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED=false：关闭（不因变量存在而开启）", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "false");
		const mod = await load();

		expect(mod.WECHAT_LOGIN_ENABLED).toBe(false);
		expect(mod.getEnabledOAuthProviders()).toEqual([]);
	});

	it("unstub 后恢复默认关闭（env 泄漏守卫）", async () => {
		vi.stubEnv("NEXT_PUBLIC_WECHAT_LOGIN_ENABLED", "true");
		await load();
		vi.unstubAllEnvs();

		const mod = await load();

		expect(mod.WECHAT_LOGIN_ENABLED).toBe(false);
	});
});
