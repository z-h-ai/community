import { logger } from "@community/lib-server/logs";

/**
 * dev 环境手机验证码存储。
 *
 * 背景：SMS 通道走真实腾讯云/阿里云短信，本地 dev 没有凭据也没有真机短信，
 * 用户无法收到验证码。dev（NODE_ENV !== "production"）下 sendOTP 钩子把
 * 验证码写入此处，由 dev-only 路由（/api/dev-auth/otp）对外可查，
 * 让手机号注册/登录在 dev 全流程可用。生产环境不写入、不挂载查询路由。
 */
interface DevOtpEntry {
	code: string;
	createdAt: number;
}

const MAX_ENTRIES = 200;
const store = new Map<string, DevOtpEntry>();

export function rememberDevOtp(phoneNumber: string, code: string): void {
	if (process.env.NODE_ENV === "production") {
		return;
	}
	// 简单上限防泄漏式增长
	if (store.size >= MAX_ENTRIES) {
		const oldest = store.keys().next().value;
		if (oldest) {
			store.delete(oldest);
		}
	}
	store.set(phoneNumber, { code, createdAt: Date.now() });
	logger.info(
		`[DEV_SMS] OTP for ${phoneNumber}: ${code}（dev 存储，可经 /api/dev-auth/otp 查询）`,
	);
}

export function listDevOtps(): Array<{
	phoneNumber: string;
	code: string;
	createdAt: number;
}> {
	return Array.from(store.entries())
		.sort((a, b) => b[1].createdAt - a[1].createdAt)
		.map(([phoneNumber, entry]) => ({
			phoneNumber,
			code: entry.code,
			createdAt: entry.createdAt,
		}));
}
