import { describe, expect, test } from "vitest";

// OTP-RL（2026-11-28）：手机验证码按 IP 限流规则回归。
// 事故：better-auth 1.4.18 phoneNumber 插件内置 `window: 60 * 1e3`（单位为秒）
// = 10 次/约 16.7 小时/IP，共用出口 IP 的第 11 人起全部 429。本文件断言覆盖
// 规则的契约：端点路径精确（写错即静默退回库默认）、窗口按分钟计、放行量足够。
// 规则本体见 packages/lib-server/src/auth/lib/phone-otp-rate-limit.ts。

import {
	PHONE_OTP_RATE_LIMIT_RULES,
	PHONE_OTP_SEND_RULE,
	PHONE_OTP_VERIFY_RULE,
} from "@community/lib-server/auth/lib/phone-otp-rate-limit";

describe("手机验证码按 IP 限流规则（OTP-RL）", () => {
	test("精确覆盖客户端在用的两个端点（路径错一位就静默退回库默认）", () => {
		expect(Object.keys(PHONE_OTP_RATE_LIMIT_RULES).sort()).toEqual([
			"/phone-number/send-otp",
			"/phone-number/verify",
		]);
	});

	test("两条规则各自挂在对应端点上", () => {
		expect(PHONE_OTP_RATE_LIMIT_RULES["/phone-number/send-otp"]).toBe(
			PHONE_OTP_SEND_RULE,
		);
		expect(PHONE_OTP_RATE_LIMIT_RULES["/phone-number/verify"]).toBe(
			PHONE_OTP_VERIFY_RULE,
		);
	});

	test("窗口按分钟计：超限最多锁一分钟", () => {
		for (const rule of Object.values(PHONE_OTP_RATE_LIMIT_RULES)) {
			expect(rule.window).toBeGreaterThan(0);
			expect(rule.window).toBeLessThanOrEqual(60);
		}
	});

	test("共用出口 IP 可用性：一分钟窗口内的放行量高于库内置的 10 次", () => {
		expect(PHONE_OTP_SEND_RULE.max).toBeGreaterThan(10);
		// verify 不发短信，且每条验证码最多试错 3 次，上限不低于发送端
		expect(PHONE_OTP_VERIFY_RULE.max).toBeGreaterThanOrEqual(
			PHONE_OTP_SEND_RULE.max,
		);
	});
});
