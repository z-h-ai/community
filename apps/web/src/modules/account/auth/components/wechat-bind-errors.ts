import type {
	WeChatBindError,
	WeChatBindMergeErrorCode,
} from "@community/lib-client/auth/wechat-bind-api";

/**
 * 微信首次登录绑定页的文案选择（WX-LAUNCH-01）。
 *
 * 绑定接口返回稳定的错误码；这里只把错误码映射成 next-intl 的 key（都在
 * auth.bindPhone.* 下），由组件去 t()。不直接调用 t，是为了能脱离
 * next-intl 做单测。
 */

export interface BindTextSpec {
	key: string;
	/** retryAfterSeconds 的插值 */
	seconds?: number;
}

const OTP_WRONG_CODES: ReadonlySet<string> = new Set([
	"INVALID_OTP",
	"OTP_EXPIRED",
	"TOO_MANY_ATTEMPTS",
]);

/** 这些错误说明问题出在验证码输入框，而不只是整页提示 */
export const isOtpInputError = (code: WeChatBindError["code"]): boolean =>
	OTP_WRONG_CODES.has(code);

export function weChatBindErrorText(error: WeChatBindError): BindTextSpec {
	switch (error.code) {
		case "INVALID_OTP":
		case "OTP_EXPIRED":
			return { key: "auth.bindPhone.errors.codeExpiredOrIncorrect" };
		case "TOO_MANY_ATTEMPTS":
			return { key: "auth.bindPhone.errors.tooManyAttempts" };
		case "INVALID_CREDENTIALS":
			return { key: "auth.bindPhone.errors.emailOrPasswordWrong" };
		case "EMAIL_NOT_VERIFIED":
			return { key: "auth.bindPhone.errors.emailNotVerified" };
		case "TWO_FACTOR_REQUIRED":
			return { key: "auth.bindPhone.errors.twoFactorRequired" };
		case "INVALID_PHONE_NUMBER":
			return { key: "auth.bindPhone.errors.invalidPhoneNumber" };
		case "RATE_LIMITED":
			return typeof error.retryAfter === "number"
				? {
						key: "auth.bindPhone.errors.retryAfterSeconds",
						seconds: error.retryAfter,
					}
				: { key: "auth.bindPhone.errors.tooManyRequests" };
		case "TIMEOUT":
		case "NETWORK_ERROR":
			return { key: "auth.bindPhone.errors.networkError" };
		default:
			return { key: "auth.bindPhone.errors.bindingFailed" };
	}
}

/**
 * 已登录原账号、但临时账号没能并入时的说明。只有「临时账号名下有业务数据」
 * 是用户需要知道原因并找管理员的情况，其余统一说稍后再绑定。
 */
export function mergeIncompleteText(
	code: WeChatBindMergeErrorCode,
): BindTextSpec {
	return code === "PLACEHOLDER_HAS_DATA"
		? { key: "auth.bindPhone.mergeBlockedHasData" }
		: { key: "auth.bindPhone.mergeIncomplete" };
}
