import { describe, expect, test } from "vitest";

// PERF-MEDIA-02：共用出口 IP 下的认证端点全局限流回归。
// better-auth 库默认全局 10 秒 100 次 / IP：会场全员共用出口 IP 时，一波并发
// 打开页面即可被 get-session 打满（表现为「莫名掉登录」）。这里断言显式放宽后的
// 契约：短窗口不变、额度 ≥ 1000；按端点的防刷规则仍由 PHONE_OTP_RATE_LIMIT_RULES
// 与库默认特殊规则（sign-in 3 次/10 秒）承担。

import { AUTH_GLOBAL_RATE_LIMIT } from "@community/lib-server/auth/lib/phone-otp-rate-limit";

describe("认证端点全局按 IP 限流（共用出口 IP 口径）", () => {
	test("窗口保持 10 秒：超限最多锁十秒", () => {
		expect(AUTH_GLOBAL_RATE_LIMIT.window).toBe(10);
	});

	test("额度较库默认（100）至少放宽一个数量级", () => {
		expect(AUTH_GLOBAL_RATE_LIMIT.max).toBeGreaterThanOrEqual(1000);
	});
});
