---
id: sms.config.env
module: sms
type: domain
priority: 2
status: pending
estimatedMinutes: 10
parallelGroup: 1
dependencies: []
---
# 更新环境变量验证脚本

## Description
更新 `scripts/validate-env.sh` 添加阿里云短信相关的环境变量验证和文档。同时更新 `apps/web/.env.example` 添加阿里云短信配置示例。

## Environment Context
- File: scripts/validate-env.sh
- Current SMS vars: TENCENT_SMS_*
- New vars to add: SMS_PROVIDER, ALIYUN_SMS_*

## Acceptance Criteria
1. validate-env.sh 包含 SMS_PROVIDER 变量说明
2. validate-env.sh 包含所有 ALIYUN_SMS_* 变量说明
3. .env.example 添加阿里云短信配置示例（带注释）
4. 变量说明与现有腾讯云变量格式一致

## Test Cases (Red Phase)
- TEST: validate-env.sh contains SMS_PROVIDER in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_ACCESS_KEY_ID in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_ACCESS_KEY_SECRET in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_REGION in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_SIGN_NAME in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_TEMPLATE_CODE in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_EVENT_APPROVED_TEMPLATE_CODE in ENV_TEMPLATES array
- TEST: validate-env.sh contains ALIYUN_SMS_EVENT_REJECTED_TEMPLATE_CODE in ENV_TEMPLATES array
- TEST: .env.example contains # SMS Provider Selection section with SMS_PROVIDER
- TEST: .env.example contains # Alibaba Cloud SMS Configuration section with all Aliyun vars

## Fixtures Required
- None (script and documentation changes)
