---
id: sms.aliyun.impl
module: sms
type: domain
priority: 1
status: pending
estimatedMinutes: 25
parallelGroup: 2
dependencies: [sms.types]
---
# 阿里云短信服务实现

## Description
创建阿里云短信服务实现类 `AliyunSMSService`，实现 `SMSProvider` 接口。使用 `@alicloud/dysmsapi20170525` SDK 发送验证码和活动审核通知短信。

## Environment Context
- Language: TypeScript
- Test strategy: Mock all external services
- New deps needed: @alicloud/dysmsapi20170525 ^3.0.0, @alicloud/openapi ^0.4.0, @alicloud/tea-util ^1.4.0
- Phone format utility: @community/lib-shared/utils/phone-format

## Acceptance Criteria
1. AliyunSMSService 类实现 SMSProvider 接口
2. sendVerificationCode 方法调用阿里云 Dysms API
3. sendEventReviewNotification 方法根据状态选择模板
4. 正确处理手机号格式化和错误处理

## Test Cases (Red Phase)
- TEST: AliyunSMSService implements SMSProvider interface → compiles without error
- TEST: sendVerificationCode with valid phone +8613800138000 and code 123456 → calls Dysms SendSms with correct template
- TEST: sendVerificationCode with phone +1-800-123-4567 → normalizes phone format before sending
- TEST: sendVerificationCode when API returns Code=OK → returns { success: true, requestId: "..." }
- TEST: sendVerificationCode when API returns Code=isv.BUSINESS_LIMIT_CONTROL → returns { success: false, message: "..." }
- TEST: sendVerificationCode when API throws network error → catches and returns { success: false, message: "..." }
- TEST: sendEventReviewNotification with status=APPROVED → uses ALIYUN_SMS_EVENT_APPROVED_TEMPLATE_CODE
- TEST: sendEventReviewNotification with status=REJECTED → uses ALIYUN_SMS_EVENT_REJECTED_TEMPLATE_CODE
- TEST: sendEventReviewNotification with missing template ID → throws error "Missing template ID"
- TEST: Constructor with missing required env vars → throws error listing missing vars

## Boundary Matrix
| Input | Condition | Expected Output |
|-------|-----------|----------------|
| phoneNumber="" | Empty string | ValidationError or API error |
| phoneNumber="invalid" | Not a phone format | Normalization may fail or API rejects |
| code="" | Empty verification code | API may reject, return error |
| code="1234567" | 7-digit code | API accepts (6-8 digits typical) |
| status="INVALID" | Invalid status | TypeScript compile error |

## Input/Output Types
```typescript
Input: {
  phoneNumber: string;  // e.g., "+8613800138000"
  code?: string;        // for verification code
  eventTitle?: string;  // for review notification (kept for compatibility)
  status?: 'APPROVED' | 'REJECTED';  // for review notification
}
Output: SMSResponse {
  success: boolean;
  message?: string;
  requestId?: string;
  code?: string;
}
```

## Fixtures Required
- Mock Dysms client that returns success/error responses
- Environment variables for testing: ALIYUN_SMS_ACCESS_KEY_ID, ALIYUN_SMS_ACCESS_KEY_SECRET, etc.
