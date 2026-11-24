import { APIError } from "better-auth/api";

/**
 * DEF-ACCOUNT-003（B3）：手机号注册 × 邮箱验证口径交叉——策略收口。
 *
 * 现状不对称：邮箱注册受 `emailAndPassword.requireEmailVerification`
 * （= enableSignup，恒 true）硬闸——未验证不能登录；手机号 OTP 注册经
 * phoneNumber 插件 `signUpOnVerification` 直接建号 + 建会话，落库为
 * 临时邮箱（本模块保留域）+ `emailVerified: false` + `phoneNumberVerified:
 * true`——用户持 OTP 证明手机号占有，身份已验证，但邮箱验证态恒假。
 *
 * 处置（票面两分支取「明确豁免」，另一分支「强制补验」会打断存量手机
 * 用户的重复登录且临时邮箱域收不到验证邮件，违反既有合法请求兼容）：
 *  1. 手机通道明确豁免邮箱验证：验证强度以 `phoneNumberVerified` 为准，
 *     豁免不改变任何 `emailVerified` 数据（不伪造 true）；
 *  2. 保留域隔离（本模块守卫，权限收紧面）：`@<PHONE_TEMP_EMAIL_DOMAIN>`
 *     只属于手机通道，邮箱注册/换绑不得声明该域地址——防两通道身份
 *     混淆（邮箱侧伪造手机临时邮箱地址 → 蹭 accountLinking/
 *     duplicate 清理等按 email 归并的逻辑）。
 *
 * 本模块为纯函数/常量 + better-auth before 守卫，不触 DB。
 */

/** 手机通道临时邮箱保留域：真实邮箱不可声明（守卫强制），也不可达（不投递） */
export const PHONE_TEMP_EMAIL_DOMAIN = "sms.www.z-h-ai.com";

/**
 * 手机号 → 临时邮箱。与原 getTempEmail 内联实现逐字节同格式
 * （`<去+手机号>_<时间戳>@保留域`），只是抽到策略模块统一口径。
 */
export const buildPhoneTempEmail = (phoneNumber: string): string => {
	// 使用手机号确保唯一性，加上时间戳防止冲突
	const timestamp = Date.now();
	const cleanPhone = phoneNumber.replace("+", "");
	return `${cleanPhone}_${timestamp}@${PHONE_TEMP_EMAIL_DOMAIN}`;
};

/** 是否手机通道临时邮箱地址（大小写不敏感） */
export const isPhoneTempEmail = (email: string | null | undefined): boolean => {
	if (typeof email !== "string") {
		return false;
	}
	return email.toLowerCase().endsWith(`@${PHONE_TEMP_EMAIL_DOMAIN}`);
};

/** 身份验证通道 */
export type IdentityChannel = "email" | "phone" | "wechat";

/**
 * 各通道「登录前邮箱验证」门槛口径（TC-ACCOUNT-007 断言面）：
 *  - email：邮箱注册硬闸，沿用 `requireEmailVerification`（不变）；
 *  - phone：明确豁免——OTP 已证明手机号占有，`phoneNumberVerified=true`
 *    即身份验证态；豁免是政策决定，不是缺口；
 *  - wechat：沿用既有「微信登录后引导绑定手机号」流程，不在本票范围。
 */
export const emailVerificationRequired = (channel: IdentityChannel): boolean =>
	channel === "email";

/** 需要拦截「声明保留域邮箱」的 better-auth 端点 */
const RESERVED_DOMAIN_EMAIL_PATHS = new Set([
	"/sign-up/email", // 邮箱注册
	"/change-email", // 换绑邮箱（含 settings 邮箱变更）
]);

interface PhoneTempEmailGuardContext {
	path?: string;
	body?: { email?: unknown };
	[key: string]: unknown;
}

/**
 * better-auth `hooks.before` 入口：邮箱注册/换绑不得使用手机保留域地址，
 * 其余端点立即返回（零开销、零行为变化）。fail-closed：命中即抛 400。
 */
export const phoneTempEmailDomainGuard = async (
	ctx: PhoneTempEmailGuardContext,
): Promise<void> => {
	const path = ctx?.path ?? "";
	if (!RESERVED_DOMAIN_EMAIL_PATHS.has(path)) {
		return;
	}
	const email = ctx?.body?.email;
	if (typeof email === "string" && isPhoneTempEmail(email)) {
		throw new APIError("BAD_REQUEST", {
			message: `该邮箱地址属于系统保留域（@${PHONE_TEMP_EMAIL_DOMAIN}），不能用于邮箱注册或换绑`,
		});
	}
};
