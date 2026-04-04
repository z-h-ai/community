# 阿里云短信通道集成 - Product Requirements Document

## Context Index (CRITICAL - Read These First After Compression)

> **Recovery Instructions**: If context was compressed, read these files in order:

| Priority | File | Contains |
|----------|------|----------|
| 1 | `.ralph-dev/context/user-intent.md` | User's exact requirements |
| 2 | `.ralph-dev/context/decisions.md` | Design decisions and rationale |
| 3 | `.ralph-dev/context/files-referenced.md` | All file paths and URLs |

---

## 1. Project Overview

### 1.1 Goals
- 为智回社区添加阿里云短信服务通道
- 支持验证码短信和活动审核通知短信
- 通过环境变量配置选择使用腾讯云或阿里云

### 1.2 Scope
**In Scope:**
- 创建阿里云短信服务实现类
- 创建短信服务工厂，支持多通道切换
- 更新现有代码使用新的工厂方法
- 添加相关环境变量配置
- 单元测试

**Out of Scope:**
- 短信模板创建（已在阿里云控制台创建）
- 前端UI变更
- 数据库变更

### 1.3 Constraints
- 保持向后兼容：默认使用腾讯云（现有行为）
- 不修改现有腾讯云短信实现
- 使用阿里云 SDK @alicloud/dysmsapi20170525

---

## 2. Technical Stack

| Component | Technology |
|-----------|------------|
| Language | TypeScript |
| Runtime | Node.js 20+ |
| SMS SDK (Aliyun) | @alicloud/dysmsapi20170525 |
| SMS SDK (Tencent) | tencentcloud-sdk-nodejs (existing) |
| Testing | Vitest/Jest + Mocks |

---

## 3. Data Model

No database changes required.

### SMS Response Interface
```typescript
interface SMSResponse {
  success: boolean;
  message?: string;
  requestId?: string;
  code?: string;  // Aliyun-specific error code
}
```

### SMS Provider Interface
```typescript
interface SMSProvider {
  sendVerificationCode(phoneNumber: string, code: string): Promise<SMSResponse>;
  sendEventReviewNotification(
    phoneNumber: string,
    eventTitle: string,
    status: 'APPROVED' | 'REJECTED'
  ): Promise<SMSResponse>;
}
```

---

## 4. API Contracts

### Exported Functions (packages/lib-server/src/sms/index.ts)
```typescript
// Factory functions (recommended)
export function sendVerificationCodeSMS(phoneNumber: string, code: string): Promise<SMSResponse>;
export function sendEventReviewNotificationSMS(
  phoneNumber: string,
  eventTitle: string,
  status: 'APPROVED' | 'REJECTED'
): Promise<SMSResponse>;

// Provider access (for advanced use)
export function getSMSProvider(): SMSProvider;
export function createTencentSMSService(): TencentSMSService;
export function createAliyunSMSService(): AliyunSMSService;
```

---

## 5. User Stories

### US-1: 环境变量配置短信通道
**As a** DevOps engineer
**I want to** configure SMS provider via environment variable
**So that** I can switch between Tencent and Aliyun without code changes

**Acceptance Criteria:**
- Given `SMS_PROVIDER=aliyun`, system uses Aliyun SMS
- Given `SMS_PROVIDER=tencent` or unset, system uses Tencent SMS (backward compatible)
- Invalid provider value logs warning and falls back to Tencent

### US-2: 验证码短信发送
**As a** user logging in with phone
**I want to** receive verification code via SMS
**So that** I can authenticate my account

**Acceptance Criteria:**
- Aliyun channel sends verification code with template parameters
- Response includes success status and request ID
- Errors are logged with context

### US-3: 活动审核通知短信
**As an** event organizer
**I want to** receive SMS notification when my event is approved/rejected
**So that** I know the review status immediately

**Acceptance Criteria:**
- Aliyun channel sends approval/rejection notification
- Uses correct template based on status
- Response includes success status

---

## 6. Design Decisions

> **Reference**: `.ralph-dev/context/decisions.md`

### 6.1 Channel Selection Strategy
- **Decision**: Environment variable `SMS_PROVIDER`
- **Options**: `tencent` (default) | `aliyun`
- **Rationale**: User selected environment variable configuration

### 6.2 File Structure
```
packages/lib-server/src/sms/
├── index.ts           # Factory and exports (NEW)
├── types.ts           # Shared interfaces (NEW)
├── tencent-sms.ts     # Tencent Cloud (EXISTING - no changes)
└── aliyun-sms.ts      # Alibaba Cloud (NEW)
```

### 6.3 Environment Variables

**New Variables (Aliyun):**
```bash
ALIYUN_SMS_ACCESS_KEY_ID=       # Required when SMS_PROVIDER=aliyun
ALIYUN_SMS_ACCESS_KEY_SECRET=   # Required when SMS_PROVIDER=aliyun
ALIYUN_SMS_REGION=cn-hangzhou   # Optional, default cn-hangzhou
ALIYUN_SMS_SIGN_NAME=           # Required when SMS_PROVIDER=aliyun
ALIYUN_SMS_TEMPLATE_CODE=       # Verification code template
ALIYUN_SMS_EVENT_APPROVED_TEMPLATE_CODE=
ALIYUN_SMS_EVENT_REJECTED_TEMPLATE_CODE=
```

**New Variable (Provider Selection):**
```bash
SMS_PROVIDER=tencent  # or 'aliyun'
```

---

## 7. Non-Functional Requirements

### 7.1 Performance
- SMS sending should not block request response (async)
- Connection pooling for SDK clients

### 7.2 Reliability
- Proper error handling and logging
- Fallback to Tencent if Aliyun fails critically

### 7.3 Security
- Access keys stored in environment variables
- No secrets in code or logs
- Phone numbers logged with masking

### 7.4 Testing
- **Test Strategy**: Mock all external services
- **Test DB Isolation**: N/A (no DB changes)
- **Visual Testing**: N/A (no UI changes)
- **CI/CD Access**: Full cloud access available

---

## 8. Implementation Notes

### 8.1 Files to Modify
1. `packages/lib-server/src/auth/auth.ts` - Change import to use factory
2. `apps/web/src/server/routes/events/registrations.ts` - Change import to use factory
3. `scripts/validate-env.sh` - Add Aliyun environment variables

### 8.2 Files to Create
1. `packages/lib-server/src/sms/types.ts` - Shared interfaces
2. `packages/lib-server/src/sms/aliyun-sms.ts` - Aliyun implementation
3. `packages/lib-server/src/sms/index.ts` - Factory and exports

### 8.3 Dependencies to Add
```json
{
  "@alicloud/dysmsapi20170525": "^3.0.0",
  "@alicloud/openapi": "^0.4.0",
  "@alicloud/tea-util": "^1.4.0"
}
```

---

## Appendix A: User Intent Record

> **Source**: `.ralph-dev/context/user-intent.md`

Original request:
> 验证码 + 活动审核短信通知 增加阿里云的通道

---

## Appendix B: Referenced Files

> **Source**: `.ralph-dev/context/files-referenced.md`

### Existing SMS Implementation
- `packages/lib-server/src/sms/tencent-sms.ts` - Current Tencent implementation

### Consumers (to be updated)
- `packages/lib-server/src/auth/auth.ts:653-666` - Phone login OTP
- `apps/web/src/server/routes/events/registrations.ts:15,644,797` - Event review notifications

### Configuration
- `scripts/validate-env.sh` - Environment variable validation
