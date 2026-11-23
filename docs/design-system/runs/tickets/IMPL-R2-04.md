# 工单 IMPL-R2-04 · 角色 R2：B05 注册与引导三页花火化（P009/P010/P048）

| 字段 | 值 |
|---|---|
| 角色 | R2 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 页号 | P009 / P010 / P048（manifest batch B05） |
| 基线 | QA-05 收工现场（施工面指纹 a7203cf0a5b4c480 口径） |
| 类型 | 页面施工（与 FIX-R1-04、IMPL-S-04 并行；白名单零交集） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）
- 已签收样板（auth 域同模式）：modules/account/auth/components/huahuo-form.tsx（样式模块）、EmailLoginForm.tsx / ForgotPasswordForm.tsx（**D1 修复后的 useFormField 接线模式——aria-invalid 直写 Input 本体，本批表单必须沿用此模式**）、ResetPasswordForm.tsx（P008，QA-04/05 双验收通过）、P007 验证码页（倒计时/重发/JetBrains Mono 数字码模式）
- 本批三页页卡与 data/contracts.md 对应契约

## 三页清单
| 页号 | 路由 | 目录 |
|---|---|---|
| P009 | /auth/signup | apps/web/src/app/(app)/auth/signup/ |
| P010 | /auth/verify | apps/web/src/app/(app)/auth/verify/ |
| P048 | /onboarding | apps/web/src/app/(main)/(account)/onboarding/ |

## 施工范围
1. 三页页面文件与页内私有组件花火化：字体字号、orange CTA/ink 选中/paper 背景/line 边框、圆角间距阴影、输入框/卡片/按钮/标签按值表。
2. P009 注册表单：沿用 huahuo-form.tsx + useFormField 接线（错误态边 #D97757/底 #FBEFE9，零红色）；协议勾选/提交按钮语义保持原有逻辑。
3. P010 OTP 验证：验证码输入框 JetBrains Mono 数字码（对齐 P007 模式）、倒计时/重发交互保持原有逻辑、错误态值表化。
4. P048 引导页：步骤指示/卡片/跳过与继续按钮值表化；消费 AuthWrapper（其卡壳正由 IMPL-S-04 并行改造，本单**禁止动 AuthWrapper.tsx**，正常消费即可）。
5. 认证逻辑/表单校验规则/取数/路由零改动；只动视觉呈现层。
6. 共享输入控件不再加页面侧 aria-invalid 相关 className（错误态由接线模式提供）。

## 白名单（唯一写者）
上述三页目录内全部文件 + 各页引用的页内私有组件 + 允许新增页内组件文件。
**禁止**：modules/shared/components/AuthWrapper.tsx（S 单持有）、auth 其他页（login/email/forgot-password/reset-password/bind-phone/email-verified 及其组件——已签收）、huahuo-form.tsx（若确需扩展样式常量，登记而不是改）、packages/ui、globals.css、events/templates 域、huahuo-events.ts。

## 自验（真实运行）
1. dev server 起服（端口建议 8920+），三页逐页双视口（1440×900 / 390×844）真实渲染截图。
2. P009：空提交/格式错错误态真实点击触发截图；协议未勾选提交的拦截态按实际实现验收。
3. P010：验证码位数不足错误态真实触发；倒计时走秒/重发交互截图。
4. P048：无库终态（守卫/登录墙/错误条）按实际实现登记 BLOCKED；可达的引导内容真实渲染验收。
5. ISOLATE 边界：三页 0 次 /api/demo/* 调用（demo 身份不透传 auth/onboarding）。
6. 旧视觉自查：三页 grep（色板/destructive/bg-white/font-mono 等）0 命中 + 截图目检无红色/旧灰。
7. type-check + lint 真实 exit 0。
8. 截图入 runs/qa/shots/impl-r2-04/。

## 交付
- 代码（不 commit）
- 交付报告 runs/tickets/IMPL-R2-04-report.md：改动文件清单（核对白名单外零改动）、三页自验结论与截图路径、依赖登记（文件:行+现象+建议归属）、type-check/lint 结果、资源收尾确认

## 资源收尾
dev server 用完即停，复查端口消失。

## 最终返回
纯文本：三页完成状态、改动文件数与白名单核对、依赖登记清单、自验截图路径、type-check/lint 真实退出码、资源收尾确认。
