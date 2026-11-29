/**
 * OTP-RL（2026-11-28）：手机验证码端点的 better-auth 限流规则（按来源 IP），
 * 覆盖 phoneNumber 插件的内置规则。
 *
 * 事故：better-auth 1.4.18 的 phoneNumber 插件自带规则为
 * `{ window: 60 * 1e3, max: 10 }`，而 `window` 的单位是**秒**——实际语义是
 * 每 IP 每端点 60,000 秒（约 16.7 小时）的滑动窗口内最多 10 次。办公室、
 * 活动场地等多人共用一个出口 IP 时，第 11 个起请求验证码的人全部 429
 * （前端文案「发送验证码过于频繁」），窗口随每次放行顺延，只要还有人重试
 * 就一直锁到次日。线上实测：同 IP 第 11 次 429，`x-retry-after: 59994`。
 *
 * better-auth 的取值顺序：内置特殊规则 → 插件规则 → `rateLimit.customRules`
 * （后者覆盖前者；键为去掉 `/api/auth` 前缀后的端点路径，精确匹配或通配符）。
 * 这里按端点精确路径覆盖为按分钟计的短窗口：同一出口 IP 下一分钟内可有多人
 * 各自取码，超限最多锁一分钟。
 *
 * 口径：本规则只管按 IP 的总量。单条验证码的试错次数由插件
 * `allowedAttempts: 3` 兜底，与这里的数值无关。
 */

/** 一条限流规则：`window` 秒的滑动窗口内最多 `max` 次 */
export interface PhoneOtpRateLimitRule {
	window: number;
	max: number;
}

/** 发送验证码（真实下发短信）：同 IP 每分钟上限 */
export const PHONE_OTP_SEND_RULE: PhoneOtpRateLimitRule = {
	window: 60,
	max: 20,
};

/** 校验验证码（不发短信）：同 IP 每分钟上限 */
export const PHONE_OTP_VERIFY_RULE: PhoneOtpRateLimitRule = {
	window: 60,
	max: 60,
};

/**
 * better-auth 全局按 IP 限流（未被 customRules / 插件规则命中的认证端点，如
 * get-session、update-user）。库默认 10 秒 100 次 / IP：会场全员共用出口 IP 时，
 * 一波并发打开页面即可打满，表现为「莫名掉登录」。与 PERF-MEDIA-02 同一事故族，
 * 预防性放宽到 10 秒 1000 次 / IP；按端点的防刷规则（sign-in 3 次/10 秒等）不受影响。
 */
export const AUTH_GLOBAL_RATE_LIMIT = {
	window: 10,
	max: 1000,
} as const;

/** 直接作为 better-auth `rateLimit.customRules` 入参 */
export const PHONE_OTP_RATE_LIMIT_RULES = {
	"/phone-number/send-otp": PHONE_OTP_SEND_RULE,
	"/phone-number/verify": PHONE_OTP_VERIFY_RULE,
} as const;
