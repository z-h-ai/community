# 工单 IMPL-R2-08 · 角色 R2：B12 个人账号设置五页（P063–P067）

| 字段 | 值 |
|---|---|
| 角色 | R2（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B12（docs/design-system/pages/batches/B12.md） |
| 页面 | P063 /settings/danger-zone、P064 /settings/general、P065 /settings/notifications、P066 /settings/privacy、P067 /settings/security |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化 |
| 状态 | DONE（2026-11-18 施工完成，交付报告见 IMPL-R2-08-report.md；登录态渲染 BLOCKED 待带 DB 环境回归） |

## 必读
- pages/batches/B12.md（业务断言）+ pages/cards/P063–P067.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）+ rules/r-contract-v1.md
- 已签收样板：AuthWrapper 卡壳、B10 profile 域交付（huahuo-profile.ts 常量族）、D-7 错误橙口径

## 施工范围（先勘察后施工，逐页报告实际文件路径）
1. 五页 page.tsx + 消费的 settings 模块组件（modules/account/settings/components/：ChangeEmailForm/UserLanguageForm/ActiveSessionsBlock/ChangePassword/ConnectedAccountsBlock/PasskeysBlock/EventsTokenBlock/PhoneNumberBindingBlock/SetPassword/PrivacySettingsForm/DeleteAccountForm/TwoFactorBlock 等按页消费实际范围）花火化：表单控件错误态橙（D-7，页内组件若消费共享 Input 已随 S-05 全局生效，页内自定义控件自行对齐）、分区卡、危险区（danger-zone：**禁止真实删除语义**，花火橙警示语言非红）。
2. 五页断言：语言/邮箱回显（P064）、通知分组互不覆盖（P065）、隐私可见边界预览（P066）、按绑定状态显隐区块+假凭据（P067）——**行为零变化**，仅视觉。
3. settings/layout.tsx（消费 MobilePageHeader）：layout 壳可改；MobilePageHeader 本体是 S-06 白名单（禁碰）。
4. 登录墙预期：五页全部 getSession redirect → 匿名不可达；按 P042/P048 先例以**登录墙终态验收 + 组件代码层迁移取证**（源码 diff + 可达的 redirect 终态截图）；登录态内容 BLOCKED 登记（无库）不造假数据。
5. SettingsList/SettingsItem（modules/shared/components/）是共享件且 B12 外有 3 消费方（orgs settings×2、me/edit）——**禁碰**；实测无硬编码旧色（布局中性容器），若发现需改处仅登记依赖不移交落地。

## 白名单（唯一写者）
- app/(main)/(account)/settings/**（五页 + layout + 页内私有组件；**不含** orgs/[slug]/settings/**）
- modules/account/settings/components/**
**禁止**：modules/shared/components/{SettingsList,SettingsItem}.tsx、modules/public/shared/components/MobilePageHeader.tsx（S-06）、packages/ui、globals.css、B11 施工域（modules/account/{ai,contributions}、chatbot/me/notifications 页）、modules/public/organizations/**、server/demo/**。

## 自验（真实运行）
1. 五页匿名 1440/390 双视口：登录墙 redirect 终态截图（P042 先例口径）+ settings/layout 壳可达形态取证。
2. 组件代码层取证：改动文件 diff 与花火 token 对照表（逐组件报告主色/边线/错误态映射）。
3. 全批零红；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r2-08/。

## 边界
- 登录态渲染与交互（改邮箱/改密码/会话列表）BLOCKED 待库。
- 交付后随 QA-09 统一验收（登录墙终态验收口径）。

## 资源收尾
dev server 用完即停复查端口消失（9400+，锁被持有则错峰串行）。

## 最终返回
纯文本：逐页/逐组件改法与样板对照、登录墙终态证据、代码层迁移对照、SettingsList 依赖核对结论、type-check/lint 退出码、改动文件清单、资源收尾确认。
