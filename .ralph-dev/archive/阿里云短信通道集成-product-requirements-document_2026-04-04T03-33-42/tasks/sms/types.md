---
id: sms.types
module: sms
priority: 1
status: completed
estimatedMinutes: 15
---

# 创建 SMS 共享类型定义文件，包含 SMSResponse 和 SMSProvider 接口

## Acceptance Criteria
1. 定义 SMSResponse 接口 (success, message?, requestId?, code?)
2. 定义 SMSProvider 接口 (sendVerificationCode, sendEventReviewNotification)
3. 导出类型供其他模块使用

## Notes
Completed in 15m
