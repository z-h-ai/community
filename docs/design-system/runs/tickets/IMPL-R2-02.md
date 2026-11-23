# 工单 IMPL-R2-02 · 角色 R2：B04 auth 邮箱域四页

| 字段 | 值 |
|---|---|
| 角色 | R2 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 页号 | P004（/auth/login/email）、P003（/auth/forgot-password）、P008（/auth/reset-password）、P002（/auth/email-verified） |
| 基线 | 集成指纹 62afcd02f8707f80 |
| 类型 | 实现 + 自测 |
| 状态 | DONE（2026-11-18） |

## 必读
1. 页卡：P004.md、P003.md、P008.md、P002.md
2. 规则：huahuo-derived-v1.md（表单/输入框/按钮/状态页规范）+ full-style.md
3. 前置交付物：StatusState.tsx（P002 邮箱验证结果页可复用其成功/失败态语言）、globals.css token
4. a-mapping-v1.md auth 域相关 + d-conflicts-v1.md

## 任务
1. 四页按 huahuo 表单规范迁移：邮箱输入（格式校验错误态）、密码输入（显隐切换）、主按钮 orange、成功/失败结果态。
2. **P002 邮箱验证结果**是结果状态页——用 StatusState 同语言呈现成功/失效/已验证三分支（读页卡确认分支集合），视觉统一但语义不动。
3. **认证边界（ISOLATE）**：忘记密码/重置密码是真实认证流——demo 不伪造；只动视觉与表单交互，token 校验、回调参数、重定向逻辑零改动。邮件服务本环境不可用，提交路径登记「未验」。
4. 表单错误态 UI 自查（空提交/格式错/密码强度提示等前端校验层）。
5. P004 与 P006（R1 所有）同属登录域——**只做本单四页**，登录入口页（P005）的 tab/链接指向两端的可达性自查但不改 R1 文件。
6. 双视口自查截图；type-check + lint 0 错误；CTRL 要素齐备。

## 文件白名单（唯一写者=本单）
- `apps/web/src/app/(app)/auth/{login/email,forgot-password,reset-password,email-verified}/page.tsx` 及各自专属表单/结果组件（沿 import 树确认仅本页消费；auth 域共享组件禁改，登记依赖）
- 禁改：auth/layout.tsx、R1 白名单（P005/P006/P007/P001、about）、server/**、packages/ui、qa/

## 交付
代码 + 双视口截图（runs/shots/r2-02/）+ P002 三分支说明 + 错误态自查 + type-check/lint 结果 + 依赖登记。最终返回纯文本摘要。

## 交付记录（R2 施工队 2，2026-11-18）

### 实际改动文件（均在白名单内）
| 页 | 文件 | 说明 |
|---|---|---|
| P004 | `apps/web/src/modules/account/auth/components/EmailLoginForm.tsx` | 仅 JSX/视觉；认证逻辑零改动 |
| P003 | `apps/web/src/modules/account/auth/components/ForgotPasswordForm.tsx` | 仅 JSX/视觉；requestPasswordReset 流零改动 |
| P008 | `apps/web/src/modules/account/auth/components/ResetPasswordForm.tsx` | 页内新增 ResetPasswordField（拆自共享 PasswordInput，见依赖④）；authClient.resetPassword 零改动 |
| P002 | `apps/web/src/app/(app)/auth/email-verified/page.tsx` | 移除旧 min-h-screen 结果块，改 Suspense + 结果组件 |
| P002 | `apps/web/src/app/(app)/auth/email-verified/email-verified-client.tsx` | StatusState 同语言三分支；useSession 倒计时/跳转逻辑原样保留 |

（P004/P003/P008 的 page.tsx 无需改动——视觉全部在表单组件内。）

### 验证
- `pnpm type-check`：0 错误（turbo web 任务成功）
- `pnpm lint`（Biome）：725 files checked，0 错误（3 处格式经 `biome format --write` 修正后复查通过）
- 四页 URL 在 dev server（port 8999）均 HTTP 200
- 截图 28 张：`docs/design-system/runs/shots/r2-02/`（13 组 × 双视口 1440x900 / 390x844）
- 错误态自查（前端校验层实拍）：P004/P003 空提交 + 邮箱格式错；P008 空提交 + 弱密码实时提示 + 短密码提交——全部橙系（warn-bg/orange-soft/orange-d），零红色

### 依赖登记（共享侧待办）
1. `AuthWrapper`（auth 域卡壳）未迁移：`rounded-xl bg-card border-border` 旧视觉，消费者 3+，auth/layout.tsx 本单禁改
2. `spring-press` 是死类：定义在 `src/styles/globals.css`，该文件从未被 import（app/globals.css 不引它）→ 共享 Button/StatusState 的按压动效实际未生效；本单四页改用显式 Tailwind 过渡替代
3. 共享 `Button` 默认变体带 `bg-linear-to-br` 渐变（与花火纯色主按钮冲突），本单以 `bg-none` + twMerge 覆盖；建议上游把花火主按钮收敛成变体
4. 共享 `PasswordInput` 的 className 落在外层 wrapper div，无法给 input 本体上花火样式 → P008 页内重建字段组件；壳层就绪后建议改共享件
5. `StatusState` 组件根节点 min-h-screen + 内嵌卡片，在 auth 卡壳内会双层卡片 → P002 用同一值表语言落地，壳层迁移后可整体替换
6. P002 失效分支文案为中文常量：i18n 词条在 packages/lib-shared（本单禁改）；如需国际化须先在 lib-shared 增词条

### 未验（环境限制，非视觉缺陷）
- P003/P008 提交成功路径（邮件服务不可用；P003 不实发重置邮件）
- P004 错误凭据/服务端错误分支、P008 有效+过期 token 服务端分支
- P002 成功·已登录自动跳转倒计时（需真实 session）——逻辑逐行保留未动
