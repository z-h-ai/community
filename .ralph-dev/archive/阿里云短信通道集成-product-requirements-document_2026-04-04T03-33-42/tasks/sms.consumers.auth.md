---
id: sms.consumers.auth
module: sms
type: api
priority: 2
status: pending
estimatedMinutes: 15
parallelGroup: 4
dependencies: [sms.factory]
---
# 更新 auth.ts 短信导入

## Description
更新 `packages/lib-server/src/auth/auth.ts` 中的短信导入，从直接导入 `@community/lib-server/sms/tencent-sms` 改为使用新的 SMS 工厂 `@community/lib-server/sms`。

## Environment Context
- File: packages/lib-server/src/auth/auth.ts
- Lines to modify: ~653-666 (sendOTP and sendPasswordResetOTP callbacks)
- Pattern: Dynamic import for code splitting

## Acceptance Criteria
1. 移除对 `@community/lib-server/sms/tencent-sms` 的直接导入
2. 改为导入 `@community/lib-server/sms` 的工厂函数
3. 保持原有的 sendOTP 和 sendPasswordResetOTP 回调逻辑不变
4. 错误处理逻辑保持一致

## Test Cases (Red Phase)
- TEST: sendOTP with valid phone number → calls sendVerificationCodeSMS from factory
- TEST: sendOTP when SMS fails → throws error with message from SMS service
- TEST: sendPasswordResetOTP with valid phone number → calls sendVerificationCodeSMS from factory
- TEST: sendPasswordResetOTP when SMS fails → throws error with message from SMS service
- TEST: Import statement changed from `@community/lib-server/sms/tencent-sms` to `@community/lib-server/sms`
- TEST: No other behavior changes in auth.ts → existing tests still pass

## API Contract
No API changes - internal refactoring only.

## Fixtures Required
- Mock sendVerificationCodeSMS from factory
- Existing auth test fixtures
