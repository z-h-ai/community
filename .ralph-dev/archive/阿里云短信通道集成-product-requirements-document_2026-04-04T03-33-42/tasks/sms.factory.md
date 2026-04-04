---
id: sms.factory
module: sms
type: domain
priority: 1
status: pending
estimatedMinutes: 20
parallelGroup: 3
dependencies: [sms.types, sms.aliyun.impl]
---
# SMS 工厂函数

## Description
创建 SMS 工厂函数 `packages/lib-server/src/sms/index.ts`，根据 `SMS_PROVIDER` 环境变量选择短信服务提供商（腾讯云或阿里云）。导出便捷函数供消费者使用。

## Environment Context
- Language: TypeScript
- Test strategy: Mock all external services
- Env var: SMS_PROVIDER=tencent|aliyun (default: tencent)
- Logger: @community/lib-server/logs

## Acceptance Criteria
1. getSMSProvider() 根据 SMS_PROVIDER 返回对应提供商实例
2. 默认使用腾讯云 (backward compatible)
3. 导出便捷函数 sendVerificationCodeSMS 和 sendEventReviewNotificationSMS
4. 无效的 SMS_PROVIDER 值记录警告并回退到腾讯云

## Test Cases (Red Phase)
- TEST: getSMSProvider() with SMS_PROVIDER=aliyun → returns AliyunSMSService instance
- TEST: getSMSProvider() with SMS_PROVIDER=tencent → returns TencentSMSService instance
- TEST: getSMSProvider() with SMS_PROVIDER unset → returns TencentSMSService (backward compatible)
- TEST: getSMSProvider() with SMS_PROVIDER=invalid → logs warning, returns TencentSMSService
- TEST: sendVerificationCodeSMS("+8613800138000", "123456") → calls provider.sendVerificationCode
- TEST: sendEventReviewNotificationSMS("+8613800138000", "Event", "APPROVED") → calls provider.sendEventReviewNotification
- TEST: getSMSProvider() caches provider instance → subsequent calls return same instance
- TEST: createTencentSMSService() exported for backward compatibility → returns TencentSMSService
- TEST: createAliyunSMSService() exported → returns AliyunSMSService

## Boundary Matrix
| Input | Condition | Expected Output |
|-------|-----------|----------------|
| SMS_PROVIDER="" | Empty string | TencentSMSService (default) |
| SMS_PROVIDER="ALIYUN" | Uppercase | Should be case-insensitive or log warning |
| SMS_PROVIDER=" aliyun " | With whitespace | Should trim or log warning |

## Fixtures Required
- Mock environment variables
- Mock TencentSMSService and AliyunSMSService
- Mock logger
