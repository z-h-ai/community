import { describe, expect, test } from "vitest";

// DEF-ACCOUNT-003（B3）：TC-ACCOUNT-007 —— 手机注册用户邮箱验证态断言。
// 票面两分支取「明确豁免」：手机 OTP 通道以 phoneNumberVerified=true 为
// 身份验证依据，豁免邮箱验证硬闸（强制补验会打断存量手机用户重复登录，
// 且临时邮箱保留域不可达、收不到验证邮件）；豁免不伪造 emailVerified。
// 本文件断言策略口径 + 保留域隔离守卫（邮箱通道不得声明保留域地址）。

import {
	PHONE_TEMP_EMAIL_DOMAIN,
	buildPhoneTempEmail,
	emailVerificationRequired,
	isPhoneTempEmail,
	phoneTempEmailDomainGuard,
} from "@community/lib-server/auth/lib/phone-email-verification-policy";

describe("手机通道邮箱验证豁免策略（DEF-ACCOUNT-003）", () => {
	test("临时邮箱落在保留域且格式稳定（与历史格式逐字节同构）", () => {
		const tempEmail = buildPhoneTempEmail("+8613800138000");
		expect(tempEmail.endsWith(`@${PHONE_TEMP_EMAIL_DOMAIN}`)).toBe(true);
		expect(tempEmail.startsWith("8613800138000_")).toBe(true);
		expect(isPhoneTempEmail(tempEmail)).toBe(true);
	});

	test("isPhoneTempEmail 大小写不敏感且不误伤真实邮箱", () => {
		expect(
			isPhoneTempEmail(`A_1@${PHONE_TEMP_EMAIL_DOMAIN.toUpperCase()}`),
		).toBe(true);
		expect(isPhoneTempEmail("user@gmail.com")).toBe(false);
		expect(isPhoneTempEmail("sms@z-h-ai.com")).toBe(false);
		expect(isPhoneTempEmail(null)).toBe(false);
		expect(isPhoneTempEmail(undefined)).toBe(false);
	});

	test("验证门槛口径：email 通道要求邮箱验证，phone 通道显式豁免", () => {
		expect(emailVerificationRequired("email")).toBe(true);
		expect(emailVerificationRequired("phone")).toBe(false);
		expect(emailVerificationRequired("wechat")).toBe(false);
	});

	test("保留域守卫：邮箱注册/换绑不得声明保留域地址（fail-closed 400）", async () => {
		await expect(
			phoneTempEmailDomainGuard({
				path: "/sign-up/email",
				body: { email: `13900000000_1@${PHONE_TEMP_EMAIL_DOMAIN}` },
			}),
		).rejects.toThrow(/保留域/);

		await expect(
			phoneTempEmailDomainGuard({
				path: "/change-email",
				body: { email: `A_1@${PHONE_TEMP_EMAIL_DOMAIN.toUpperCase()}` },
			}),
		).rejects.toThrow(/保留域/);
	});

	test("保留域守卫：真实邮箱与其它端点零行为变化", async () => {
		await expect(
			phoneTempEmailDomainGuard({
				path: "/sign-up/email",
				body: { email: "user@example.com" },
			}),
		).resolves.toBeUndefined();

		await expect(
			phoneTempEmailDomainGuard({
				path: "/sign-in/email",
				body: { email: `13900000000_1@${PHONE_TEMP_EMAIL_DOMAIN}` },
			}),
		).resolves.toBeUndefined();

		await expect(
			phoneTempEmailDomainGuard({ path: "/get-session" }),
		).resolves.toBeUndefined();
	});
});
