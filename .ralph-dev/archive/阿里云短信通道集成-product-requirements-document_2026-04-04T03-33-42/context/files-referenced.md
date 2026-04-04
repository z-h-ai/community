# Referenced Files Index

## Files Read
- `packages/lib-server/src/sms/tencent-sms.ts` - Current Tencent Cloud SMS implementation (to be used as reference for Aliyun implementation)
- `packages/lib-server/src/services/communication-service.ts` - Communication service factory with SMSService interface
- `packages/lib-server/src/auth/auth.ts` - Auth module that uses sendVerificationCodeSMS for phone login
- `apps/web/src/server/routes/events/registrations.ts` - Event registrations route that sends review notifications
- `packages/config/src/index.ts` - Application config (no SMS config currently)
- `scripts/validate-env.sh` - Environment variable validation (contains Tencent SMS env vars)
- `scripts/test-sms-registration.ts` - Test script for SMS functionality

## Files to Create/Modify
- `packages/lib-server/src/sms/aliyun-sms.ts` - NEW: Alibaba Cloud SMS implementation
- `packages/lib-server/src/sms/index.ts` - NEW or MODIFY: SMS provider factory/selector
- `packages/lib-server/src/auth/auth.ts` - MODIFY: Use new SMS factory instead of direct Tencent import
- `apps/web/src/server/routes/events/registrations.ts` - MODIFY: Use new SMS factory
- `scripts/validate-env.sh` - MODIFY: Add Aliyun SMS environment variables
- `apps/web/.env.example` - MODIFY: Add Aliyun SMS config documentation

## Environment Variables (Current - Tencent)
- `TENCENT_CLOUD_SECRET_ID`
- `TENCENT_CLOUD_SECRET_KEY`
- `TENCENT_SMS_REGION`
- `TENCENT_SMS_SDK_APP_ID`
- `TENCENT_SMS_SIGN_NAME`
- `TENCENT_SMS_TEMPLATE_ID`
- `TENCENT_SMS_EVENT_APPROVED_TEMPLATE_ID`
- `TENCENT_SMS_EVENT_REJECTED_TEMPLATE_ID`

## Environment Variables (To Add - Aliyun)
- `ALIYUN_SMS_ACCESS_KEY_ID` (or `ALIBABA_CLOUD_ACCESS_KEY_ID`)
- `ALIYUN_SMS_ACCESS_KEY_SECRET`
- `ALIYUN_SMS_REGION` (default: cn-hangzhou)
- `ALIYUN_SMS_SIGN_NAME`
- `ALIYUN_SMS_TEMPLATE_CODE` (verification code)
- `ALIYUN_SMS_EVENT_APPROVED_TEMPLATE_CODE`
- `ALIYUN_SMS_EVENT_REJECTED_TEMPLATE_CODE`
