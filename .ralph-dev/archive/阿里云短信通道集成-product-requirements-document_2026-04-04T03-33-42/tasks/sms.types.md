---
id: sms.types
module: sms
type: domain
priority: 1
status: pending
estimatedMinutes: 15
parallelGroup: 1
dependencies: []
---
# SMS 共享类型定义

## Description
创建 SMS 模块的共享类型定义文件 `packages/lib-server/src/sms/types.ts`，定义 `SMSResponse` 和 `SMSProvider` 接口，供腾讯云和阿里云实现共用。

## Environment Context
- Language: TypeScript
- Test strategy: Mock all external services
- Framework: Node.js 20+
- Existing deps: tencentcloud-sdk-nodejs ^4.1.104, zod ^4.3.6

## Acceptance Criteria
1. 定义 SMSResponse 接口
2. 定义 SMSProvider 接口
3. 导出类型供其他模块使用

## Test Cases (Red Phase)
- TEST: SMSResponse interface with success=true → compiles without error
- TEST: SMSResponse interface with success=false, message="error" → compiles without error
- TEST: SMSResponse interface with requestId and code fields → compiles without error
- TEST: SMSProvider interface requires sendVerificationCode method → compilation fails if missing
- TEST: SMSProvider interface requires sendEventReviewNotification method → compilation fails if missing
- TEST: sendVerificationCode signature (phoneNumber: string, code: string) → returns Promise<SMSResponse>
- TEST: sendEventReviewNotification signature with status APPROVED → returns Promise<SMSResponse>
- TEST: sendEventReviewNotification signature with status REJECTED → returns Promise<SMSResponse>

## Fixtures Required
- None (pure type definitions)
