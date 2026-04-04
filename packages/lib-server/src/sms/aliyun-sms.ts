import { logger } from "@community/lib-server/logs";
import type { SMSProvider, SMSResponse, EventReviewStatus } from "./types";

/**
 * 阿里云短信服务配置接口
 */
interface AliyunSMSConfig {
	accessKeyId: string;
	accessKeySecret: string;
	region?: string;
	signName: string;
	templateCode: string;
	eventApprovedTemplateCode?: string;
	eventRejectedTemplateCode?: string;
}

/**
 * 阿里云短信服务类
 * 实现SMSProvider接口，提供验证码和活动审核通知短信发送功能
 */
export class AliyunSMSService implements SMSProvider {
	private config: AliyunSMSConfig;

	constructor(config: AliyunSMSConfig) {
		this.config = config;
	}

	/**
	 * 格式化手机号码
	 * 阿里云要求手机号格式：国内手机号直接使用11位号码，国际号码需要国家码
	 * @param phoneNumber 原始手机号码
	 * @returns 格式化后的手机号码
	 */
	private formatPhoneNumber(phoneNumber: string): string {
		// 使用统一的格式化函数
		const {
			normalizePhoneNumber,
		} = require("@community/lib-shared/utils/phone-format");
		const normalized = normalizePhoneNumber(phoneNumber);

		// 阿里云国内短信只需要11位手机号（去掉+86前缀）
		// 国际短信需要保留国家码格式
		if (normalized.startsWith("+86")) {
			return normalized.substring(3);
		}
		return normalized;
	}

	/**
	 * 发送验证码短信
	 * @param phoneNumber 手机号码（包含国家代码，如 +86）
	 * @param code 验证码
	 * @returns Promise<SMSResponse>
	 */
	async sendVerificationCode(
		phoneNumber: string,
		code: string,
	): Promise<SMSResponse> {
		try {
			// 动态导入阿里云 SDK
			const Dysmsapi20170525 =
				require("@alicloud/dysmsapi20170525").default;
			const dysmsapi = require("@alicloud/dysmsapi20170525");

			// 创建客户端配置
			const client = new Dysmsapi20170525({
				accessKeyId: this.config.accessKeyId,
				accessKeySecret: this.config.accessKeySecret,
				endpoint: "dysmsapi.aliyuncs.com",
			});

			const formattedPhone = this.formatPhoneNumber(phoneNumber);

			const request = new dysmsapi.SendSmsRequest({
				phoneNumbers: formattedPhone,
				signName: this.config.signName,
				templateCode: this.config.templateCode,
				templateParam: JSON.stringify({ code }),
			});

			const response = await client.sendSms(request);

			const success = response.body?.code === "OK";

			if (success) {
				logger.info(
					`[AliyunSMS] Verification code sent to ${this.maskPhone(phoneNumber)}`,
					{
						requestId: response.body?.requestId,
						bizId: response.body?.bizId,
						phoneNumber: formattedPhone,
					},
				);

				return {
					success: true,
					requestId: response.body?.requestId,
					message: "验证码发送成功",
				};
			}

			logger.warn(
				`[AliyunSMS] Failed to send verification code to ${this.maskPhone(phoneNumber)}`,
				{
					code: response.body?.code,
					message: response.body?.message,
				},
			);

			return {
				success: false,
				code: response.body?.code,
				message: response.body?.message || "发送短信失败",
			};
		} catch (error) {
			logger.error(
				`[AliyunSMS] Error sending verification code to ${this.maskPhone(phoneNumber)}`,
				error,
			);

			return {
				success: false,
				message:
					error instanceof Error ? error.message : "发送短信失败",
			};
		}
	}

	/**
	 * 发送活动审核通知短信
	 * @param phoneNumber 手机号码（包含国家代码，如 +86）
	 * @param eventTitle 活动标题（保留兼容性，阿里云模板可能是固定内容）
	 * @param status 审核状态："APPROVED" 或 "REJECTED"
	 * @returns Promise<SMSResponse>
	 */
	async sendEventReviewNotification(
		phoneNumber: string,
		eventTitle: string,
		status: EventReviewStatus,
	): Promise<SMSResponse> {
		try {
			// 根据状态选择模板
			const templateCode =
				status === "APPROVED"
					? this.config.eventApprovedTemplateCode
					: this.config.eventRejectedTemplateCode;

			if (!templateCode) {
				throw new Error(
					`Missing template code for ${status} notification`,
				);
			}

			// 动态导入阿里云 SDK
			const Dysmsapi20170525 =
				require("@alicloud/dysmsapi20170525").default;
			const dysmsapi = require("@alicloud/dysmsapi20170525");

			// 创建客户端配置
			const client = new Dysmsapi20170525({
				accessKeyId: this.config.accessKeyId,
				accessKeySecret: this.config.accessKeySecret,
				endpoint: "dysmsapi.aliyuncs.com",
			});

			const formattedPhone = this.formatPhoneNumber(phoneNumber);

			// 阿里云审核通知模板可能不需要参数，使用固定内容
			const request = new dysmsapi.SendSmsRequest({
				phoneNumbers: formattedPhone,
				signName: this.config.signName,
				templateCode: templateCode,
				// 如果模板需要参数，可以传入：templateParam: JSON.stringify({ eventTitle })
			});

			const response = await client.sendSms(request);

			const success = response.body?.code === "OK";

			if (success) {
				logger.info(
					`[AliyunSMS] Event review notification sent to ${this.maskPhone(phoneNumber)}`,
					{
						requestId: response.body?.requestId,
						bizId: response.body?.bizId,
						status,
						eventTitle,
					},
				);

				return {
					success: true,
					requestId: response.body?.requestId,
					message: `活动审核${status === "APPROVED" ? "通过" : "拒绝"}通知发送成功`,
				};
			}

			logger.warn(
				`[AliyunSMS] Failed to send event review notification to ${this.maskPhone(phoneNumber)}`,
				{
					code: response.body?.code,
					message: response.body?.message,
					status,
				},
			);

			return {
				success: false,
				code: response.body?.code,
				message: response.body?.message || "发送活动审核通知短信失败",
			};
		} catch (error) {
			logger.error(
				`[AliyunSMS] Error sending event review notification to ${this.maskPhone(phoneNumber)}`,
				error,
			);

			return {
				success: false,
				message:
					error instanceof Error
						? error.message
						: "发送活动审核通知短信失败",
			};
		}
	}

	/**
	 * 遮蔽手机号码中间部分，用于日志记录
	 * @param phoneNumber 原始手机号码
	 * @returns 遮蔽后的手机号码
	 */
	private maskPhone(phoneNumber: string): string {
		if (phoneNumber.length <= 7) {
			return phoneNumber;
		}
		const start = phoneNumber.substring(0, 3);
		const end = phoneNumber.substring(phoneNumber.length - 4);
		return `${start}****${end}`;
	}

	/**
	 * 验证手机号码格式
	 * @param phoneNumber 手机号码
	 * @returns 是否有效
	 */
	static isValidPhoneNumber(phoneNumber: string): boolean {
		const phoneRegex = /^\+?[1-9]\d{1,14}$/;
		return phoneRegex.test(phoneNumber.replace(/\s/g, ""));
	}
}

/**
 * 创建阿里云短信服务实例
 * @returns AliyunSMSService 实例
 */
export function createAliyunSMSService(): AliyunSMSService {
	const requiredEnvVars = [
		"ALIYUN_SMS_ACCESS_KEY_ID",
		"ALIYUN_SMS_ACCESS_KEY_SECRET",
		"ALIYUN_SMS_SIGN_NAME",
		"ALIYUN_SMS_TEMPLATE_CODE",
	];

	const missingVars = requiredEnvVars.filter((v) => !process.env[v]);
	if (missingVars.length > 0) {
		throw new Error(
			`Missing required environment variables: ${missingVars.join(", ")}`,
		);
	}

	const config: AliyunSMSConfig = {
		accessKeyId: process.env.ALIYUN_SMS_ACCESS_KEY_ID!,
		accessKeySecret: process.env.ALIYUN_SMS_ACCESS_KEY_SECRET!,
		region: process.env.ALIYUN_SMS_REGION || "cn-hangzhou",
		signName: process.env.ALIYUN_SMS_SIGN_NAME!,
		templateCode: process.env.ALIYUN_SMS_TEMPLATE_CODE!,
		eventApprovedTemplateCode:
			process.env.ALIYUN_SMS_EVENT_APPROVED_TEMPLATE_CODE,
		eventRejectedTemplateCode:
			process.env.ALIYUN_SMS_EVENT_REJECTED_TEMPLATE_CODE,
	};

	return new AliyunSMSService(config);
}
