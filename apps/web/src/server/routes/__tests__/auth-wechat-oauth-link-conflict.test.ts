import { describe, expect, it } from "vitest";

/**
 * WX-LAUNCH-01：回站 URL 上「微信身份已被别的用户占用」的识别。
 *
 * better-auth 的绑定回调发现该微信身份属于另一个用户时，会在 errorCallbackURL
 * 后追加 error=account_already_linked_to_different_user。此时通常是用户之前用
 * 「微信登录」进过站、得到一个没完成绑定的临时账号。设置页据此给出专门的
 * 说明（走「微信登录 + 验证手机号」），而不是让用户对着「请重试」反复试。
 */
import {
	WECHAT_OAUTH_LINK_CONFLICT_VALUE,
	hasWeChatOAuthError,
	hasWeChatOAuthLinkConflict,
} from "@community/lib-client/auth/wechat-oauth-requests";

const params = (query: string) => new URLSearchParams(query);

describe("hasWeChatOAuthLinkConflict", () => {
	it("库内错误码是 account_already_linked_to_different_user → true（与 error=wechat 并存）", () => {
		const searchParams = params(
			`error=wechat&error=${WECHAT_OAUTH_LINK_CONFLICT_VALUE}`,
		);

		expect(hasWeChatOAuthLinkConflict(searchParams)).toBe(true);
		// 同时仍是「微信绑定失败」
		expect(hasWeChatOAuthError(searchParams)).toBe(true);
	});

	it("顺序无关", () => {
		expect(
			hasWeChatOAuthLinkConflict(
				params(
					`error=${WECHAT_OAUTH_LINK_CONFLICT_VALUE}&error=wechat`,
				),
			),
		).toBe(true);
	});

	it("其它失败码 → false", () => {
		expect(
			hasWeChatOAuthLinkConflict(
				params("error=wechat&error=oauth_code_verification_failed"),
			),
		).toBe(false);
		expect(hasWeChatOAuthLinkConflict(params("error=access_denied"))).toBe(
			false,
		);
		expect(hasWeChatOAuthLinkConflict(params(""))).toBe(false);
	});

	it("没有 searchParams → false", () => {
		expect(hasWeChatOAuthLinkConflict(null)).toBe(false);
		expect(hasWeChatOAuthLinkConflict(undefined)).toBe(false);
	});

	it("只认完整的错误码（前缀 / 子串不算）", () => {
		expect(
			hasWeChatOAuthLinkConflict(
				params("error=account_already_linked_to_different_user_other"),
			),
		).toBe(false);
		expect(
			hasWeChatOAuthLinkConflict(
				params("error=xaccount_already_linked_to_different_user"),
			),
		).toBe(false);
	});
});
