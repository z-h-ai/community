---
id: sms.factory
module: sms
priority: 1
status: completed
estimatedMinutes: 20
dependencies:
  - sms.types,sms.aliyun.impl
---

# 创建 SMS 工厂函数，根据 SMS_PROVIDER 环境变量选择短信服务提供商

## Acceptance Criteria
1. getSMSProvider() 根据 SMS_PROVIDER 返回对应提供商实例
2. 默认使用腾讯云 (backward compatible)
3. 导出便捷函数 sendVerificationCodeSMS 和 sendEventReviewNotificationSMS
4. 无效的 SMS_PROVIDER 值记录警告并回退到腾讯云

## Notes
Completed in 20m
