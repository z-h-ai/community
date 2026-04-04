# Technical Decisions

## Source
- Collected during: Phase 1 Clarify
- Timestamp: 2026-04-04

## User Decisions

### SMS Channel Strategy
- **Strategy**: Environment variable configuration (`SMS_PROVIDER=tencent|aliyun`)
- **Rationale**: User selected to configure provider via environment variable

### Template Status
- **Status**: Already created in Alibaba Cloud console
- **Action**: User can provide template codes during implementation

### Test Strategy
- **External services**: Mock all external services (fast, isolated)
- **Rationale**: Unit tests mock SMS providers for speed

### CI/CD Constraints
- **Cloud access**: Full access
- **Rationale**: CI can access Alibaba Cloud and Tencent Cloud APIs

---

## Architecture Decisions

### SMS Provider Interface
Both Tencent and Aliyun implementations will share a common interface:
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

### File Structure
```
packages/lib-server/src/sms/
├── index.ts           # SMS factory and exports
├── types.ts           # Shared types and interfaces
├── tencent-sms.ts     # Tencent Cloud implementation (existing)
└── aliyun-sms.ts      # Alibaba Cloud implementation (new)
```

### Environment Variables (New - Aliyun)
```bash
# SMS Provider Selection
SMS_PROVIDER=tencent  # or 'aliyun'

# Alibaba Cloud SMS Configuration
ALIYUN_SMS_ACCESS_KEY_ID=
ALIYUN_SMS_ACCESS_KEY_SECRET=
ALIYUN_SMS_REGION=cn-hangzhou
ALIYUN_SMS_SIGN_NAME=
ALIYUN_SMS_TEMPLATE_CODE=           # Verification code template
ALIYUN_SMS_EVENT_APPROVED_TEMPLATE_CODE=
ALIYUN_SMS_EVENT_REJECTED_TEMPLATE_CODE=
```

### Import Path Change
All consumers should import from `@community/lib-server/sms` instead of `@community/lib-server/sms/tencent-sms`:
```typescript
// Before (direct import)
import { sendVerificationCodeSMS } from "@community/lib-server/sms/tencent-sms";

// After (factory import)
import { sendVerificationCodeSMS } from "@community/lib-server/sms";
```
