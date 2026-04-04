---
id: sms.consumers.events
module: sms
type: api
priority: 2
status: pending
estimatedMinutes: 15
parallelGroup: 4
dependencies: [sms.factory]
---
# 更新 Events 模块使用 SMS 工厂

## Description
更新 `apps/web/src/server/routes/events/registrations.ts` 中的短信导入，从直接导入腾讯云改为使用 SMS 工厂。影响活动审核通知的发送逻辑。

## Environment Context
- File: apps/web/src/server/routes/events/registrations.ts
- Lines affected: 15, 644, 797
- Current import: `import { sendEventReviewNotificationSMS } from "@community/lib-server/sms/tencent-sms"`

## Acceptance Criteria
1. 移除对 `@community/lib-server/sms/tencent-sms` 的直接导入
2. 改为导入 `@community/lib-server/sms` 的工厂函数
3. 保持原有的审核通知逻辑不变
4. 错误处理逻辑保持一致

## Test Cases (Red Phase)
- TEST: Event approval sends SMS via factory → calls sendEventReviewNotificationSMS
- TEST: Event rejection sends SMS via factory → calls sendEventReviewNotificationSMS with REJECTED
- TEST: Import statement changed from `@community/lib-server/sms/tencent-sms` to `@community/lib-server/sms`
- TEST: No other behavior changes in registrations.ts → existing tests still pass
- TEST: When user has no phone number → SMS is not sent (existing behavior)
- TEST: Batch approval sends SMS to each user → calls factory for each registration

## API Contract
No API changes - internal refactoring only.

## Fixtures Required
- Mock sendEventReviewNotificationSMS from factory
- Existing event registration test fixtures
- Test user with phone number
- Test user without phone number
