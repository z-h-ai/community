import { describe, expect, it } from "vitest";

/**
 * WX-LAUNCH-01：微信首次登录绑定页的错误文案选择。
 *
 * 接口返回稳定错误码；这里钉死「错误码 → 文案 key」与「哪些错误要标在验证码
 * 输入框上」。所有 key 都必须是 auth.bindPhone.* 下真实存在的文案（见
 * zh.json / en.json）。
 */
import {
	isOtpInputError,
	mergeIncompleteText,
	weChatBindErrorText,
} from "../wechat-bind-errors";

describe("weChatBindErrorText", () => {
	it.each([
		["INVALID_OTP", "auth.bindPhone.errors.codeExpiredOrIncorrect"],
		["OTP_EXPIRED", "auth.bindPhone.errors.codeExpiredOrIncorrect"],
		["TOO_MANY_ATTEMPTS", "auth.bindPhone.errors.tooManyAttempts"],
		["INVALID_CREDENTIALS", "auth.bindPhone.errors.emailOrPasswordWrong"],
		["EMAIL_NOT_VERIFIED", "auth.bindPhone.errors.emailNotVerified"],
		["TWO_FACTOR_REQUIRED", "auth.bindPhone.errors.twoFactorRequired"],
		["INVALID_PHONE_NUMBER", "auth.bindPhone.errors.invalidPhoneNumber"],
		["TIMEOUT", "auth.bindPhone.errors.networkError"],
		["NETWORK_ERROR", "auth.bindPhone.errors.networkError"],
		["NOT_WECHAT_PLACEHOLDER", "auth.bindPhone.errors.bindingFailed"],
		["UNKNOWN", "auth.bindPhone.errors.bindingFailed"],
	] as const)("%s → %s", (code, key) => {
		expect(weChatBindErrorText({ code, message: "raw" })).toEqual({ key });
	});

	it("限流带等待秒数 → 用插值文案", () => {
		expect(
			weChatBindErrorText({
				code: "RATE_LIMITED",
				message: "x",
				retryAfter: 42,
			}),
		).toEqual({
			key: "auth.bindPhone.errors.retryAfterSeconds",
			seconds: 42,
		});
	});

	it("限流没有等待秒数 → 通用提示", () => {
		expect(
			weChatBindErrorText({ code: "RATE_LIMITED", message: "x" }),
		).toEqual({
			key: "auth.bindPhone.errors.tooManyRequests",
		});
	});
});

describe("isOtpInputError", () => {
	it("只有验证码本身的错误标在验证码输入框上", () => {
		for (const code of [
			"INVALID_OTP",
			"OTP_EXPIRED",
			"TOO_MANY_ATTEMPTS",
		]) {
			expect(isOtpInputError(code as never)).toBe(true);
		}
		for (const code of [
			"INVALID_CREDENTIALS",
			"RATE_LIMITED",
			"NETWORK_ERROR",
			"UNKNOWN",
		]) {
			expect(isOtpInputError(code as never)).toBe(false);
		}
	});
});

describe("mergeIncompleteText", () => {
	it("临时账号名下有数据 → 说明原因并提示找管理员", () => {
		expect(mergeIncompleteText("PLACEHOLDER_HAS_DATA")).toEqual({
			key: "auth.bindPhone.mergeBlockedHasData",
		});
	});

	it.each([
		"NOT_PLACEHOLDER",
		"PLACEHOLDER_GONE",
		"TARGET_NOT_FOUND",
		"MERGE_FAILED",
	] as const)("其它原因（%s）→ 通用的「稍后再绑定」", (code) => {
		expect(mergeIncompleteText(code)).toEqual({
			key: "auth.bindPhone.mergeIncomplete",
		});
	});
});
