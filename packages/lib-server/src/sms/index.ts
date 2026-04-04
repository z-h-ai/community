import { logger } from "@community/lib-server/logs";
import type { SMSResponse, SMSProvider, EventReviewStatus } from "./types";
import { TencentSMSService, createTencentSMSService } from "./tencent-sms";
import { AliyunSMSService, createAliyunSMSService } from "./aliyun-sms";

export type { SMSResponse, SMSProvider, EventReviewStatus } from "./types";

/**
 * SMS 提供商类型
 */
export type SMSProviderType = "tencent" | "aliyun";

/**
 * 获取当前配置的 SMS 提供商类型
 * @returns SMSProviderType
 */
export function getSMSProviderType(): SMSProviderType {
	const provider = process.env.SMS_PROVIDER?.toLowerCase() as SMSProviderType;

	if (provider === "aliyun") {
		return "aliyun";
	}

	// 默认使用腾讯云（向后兼容）
	return "tencent";
}

/**
 * 获取 SMS 提供商实例（单例模式）
 * @returns SMSProvider
 */
let smsProviderInstance: SMSProvider | null = null;

/**
 * 获取 SMS 提供商实例
 * 根据环境变量 SMS_PROVIDER 选择使用腾讯云或阿里云
 * @returns SMSProvider
 */
export function getSMSProvider(): SMSProvider {
	if (!smsProviderInstance) {
		const providerType = getSMSProviderType();

		if (providerType === "aliyun") {
			logger.info("[SMS] Using Aliyun SMS provider");
			smsProviderInstance = createAliyunSMSService();
		} else {
			logger.info("[SMS] Using Tencent SMS provider (default)");
			smsProviderInstance = createTencentSMSService();
		}
	}

	return smsProviderInstance;
}

/**
 * 发送验证码短信
 * @param phoneNumber 手机号码
 * @param code 验证码
 * @returns Promise<SMSResponse>
 */
export async function sendVerificationCodeSMS(
	phoneNumber: string,
	code: string,
): Promise<SMSResponse> {
	const provider = getSMSProvider();
	return provider.sendVerificationCode(phoneNumber, code);
}

/**
 * 发送活动审核通知短信
 * @param phoneNumber 手机号码
 * @param eventTitle 活动标题
 * @param status 审核状态
 * @returns Promise<SMSResponse>
 */
export async function sendEventReviewNotificationSMS(
	phoneNumber: string,
	eventTitle: string,
	status: EventReviewStatus,
): Promise<SMSResponse> {
	const provider = getSMSProvider();
	return provider.sendEventReviewNotification(
		phoneNumber,
		eventTitle,
		status,
	);
}

// 重新导出腾讯云服务（向后兼容）
export {
	TencentSMSService,
	createTencentSMSService,
	sendVerificationCodeSMS as sendTencentVerificationCodeSMS,
	sendEventReviewNotificationSMS as sendTencentEventReviewNotificationSMS,
} from "./tencent-sms";

// 重新导出阿里云服务
export {
	AliyunSMSService,
	createAliyunSMSService,
} from "./aliyun-sms";
