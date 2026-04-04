---
id: sms.tests
module: sms
type: domain
priority: 1
status: pending
estimatedMinutes: 20
parallelGroup: 4
dependencies: [sms.factory]
---
# SMS 模块单元测试

## Description
为 SMS 模块创建全面的单元测试，覆盖类型定义、阿里云实现和工厂函数。使用 Mock 策略避免调用真实短信 API。

## Environment Context
- Test framework: Vitest (based on project patterns)
- Test strategy: Mock all external services
- Location: packages/lib-server/src/sms/__tests__/

## Acceptance Criteria
1. types.ts 的类型编译测试
2. AliyunSMSService 的单元测试
3. SMS 工厂函数的单元测试
4. 所有测试使用 Mock，不调用真实 API

## Test Cases (Red Phase)

### types.ts Tests
- TEST: SMSResponse with success=true compiles → type check passes
- TEST: SMSResponse with optional fields compiles → type check passes
- TEST: SMSProvider interface requires both methods → compilation fails if missing

### AliyunSMSService Tests
- TEST: sendVerificationCode with valid params → mock returns success
- TEST: sendVerificationCode normalizes phone number → calls with +86 format
- TEST: sendVerificationCode API error → returns { success: false, message: "..." }
- TEST: sendVerificationCode network error → catches and returns error
- TEST: sendEventReviewNotification APPROVED → uses approved template
- TEST: sendEventReviewNotification REJECTED → uses rejected template
- TEST: Constructor missing env vars → throws error with list
- TEST: Logs successful send with masked phone → phone logged as +86****8000

### SMS Factory Tests
- TEST: getSMSProvider with SMS_PROVIDER=aliyun → returns AliyunSMSService
- TEST: getSMSProvider with SMS_PROVIDER=tencent → returns TencentSMSService
- TEST: getSMSProvider with unset SMS_PROVIDER → returns TencentSMSService (default)
- TEST: getSMSProvider with invalid SMS_PROVIDER → logs warning, returns TencentSMSService
- TEST: sendVerificationCodeSMS factory function → delegates to provider
- TEST: sendEventReviewNotificationSMS factory function → delegates to provider
- TEST: Provider instance is cached → second call returns same instance

## Fixtures Required
- Mock Dysms client with configurable responses
- Mock Tencent SMS client with configurable responses
- Mock logger to verify warning logs
- Test environment variables setup/cleanup
