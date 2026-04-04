/**
 * SMS 模块共享类型定义
 * 用于腾讯云和阿里云短信服务的统一接口
 */

/**
 * 短信发送响应接口
 */
export interface SMSResponse {
	/** 发送是否成功 */
	success: boolean;
	/** 响应消息或错误信息 */
	message?: string;
	/** 请求ID，用于追踪 */
	requestId?: string;
	/** 错误码（阿里云特定） */
	code?: string;
}

/**
 * 事件审核状态
 */
export type EventReviewStatus = "APPROVED" | "REJECTED";

/**
 * SMS 服务提供商接口
 * 所有短信服务实现必须遵循此接口
 */
export interface SMSProvider {
	/**
	 * 发送验证码短信
	 * @param phoneNumber 手机号码（包含国家代码，如 +86）
	 * @param code 验证码
	 * @returns Promise<SMSResponse>
	 */
	sendVerificationCode(
		phoneNumber: string,
		code: string,
	): Promise<SMSResponse>;

	/**
	 * 发送活动审核通知短信
	 * @param phoneNumber 手机号码（包含国家代码，如 +86）
	 * @param eventTitle 活动标题（用于日志记录，某些实现可能不使用）
	 * @param status 审核状态：APPROVED 或 REJECTED
	 * @returns Promise<SMSResponse>
	 */
	sendEventReviewNotification(
		phoneNumber: string,
		eventTitle: string,
		status: EventReviewStatus,
	): Promise<SMSResponse>;
}

/**
 * SMS 服务配置基类
 */
export interface SMSConfigBase {
	/** 短信签名 */
	signName: string;
	/** 验证码模板ID */
	templateId: string;
	/** 活动审核通过模板ID */
	eventApprovedTemplateId?: string;
	/** 活动审核拒绝模板ID */
	eventRejectedTemplateId?: string;
}
