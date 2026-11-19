# 工单 IMPL-R2-06 · 角色 R2：B10 资料与关注六页花火化

| 字段 | 值 |
|---|---|
| 角色 | R2 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 页号 | P046 / P042 / P043 / P044 / P045 / P110（manifest batch B10，depends_on 无） |
| 基线 | QA-07 后现场 |
| 类型 | 页面施工（与 IMPL-M-02、IMPL-R1-06 并行；白名单零交集） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）
- 本批六页页卡 + data/contracts.md members 域契约
- 已签收样板：huahuo-form.tsx + useFormField 接线模式；B01 已签收卡片语言；S-04 已签收 AuthWrapper（P042–P046 若在其保护内正常消费）

## 六页清单
| 页号 | 路由 | 说明 |
|---|---|---|
| P046 | /me | 个人中心 |
| P042 | /me/edit | 编辑我的资料 |
| P043 | /me/followers | 我的粉丝 |
| P044 | /me/following | 我的关注 |
| P045 | /me/interactive-users | 互动用户 |
| P110 | /u/[username] | 公开用户资料 |

## 施工范围
1. 六页页面文件与本批私有组件花火化（动手前 grep 确认私有性）。
2. P042 编辑资料表单：useFormField 接线 + 值表错误态；**注意 R2-04 登记依赖 #1–#3：UserRoleInput.tsx:59 必填星号 text-destructive 红、:94 角色 Badge hover:bg-primary 旧靛蓝、:74,115 text-muted-foreground 断层——该文件属本批页内组件（P042 消费），本单一并值表化（这是登记项的正式归属落地）**。
3. P043/P044/P045 列表页：用户行卡/关注按钮/空态按值表（关注/取关按钮语义零改动；primary 选中 ink/orange 按 C-05 拆分口径：CTA 动作用 orange、选中态用 ink）。
4. P110 公开资料页：资料头/标签/作品或活动列表卡片按值表，对照 P089 已签收资料头语言。
5. R2-04 依赖 #4：UserAvatarUpload.tsx:105 上传遮罩 bg-card/90——P042 消费则一并值表化（同 #1–#3 归属落地）。
6. demo 投影：members 域若 fixtures 未覆盖，登记给 M，不自行改 server/demo/；无库登录墙终态 BLOCKED 登记（P110 匿名可达则以实际数据源终态验收）。
7. 认证/权限/取数/路由零改动。

## 白名单（唯一写者）
上述六页目录内文件 + 本批私有组件（modules/account/profile/、modules/account/me 或同名域中经 grep 证实仅本批消费的文件；允许新增）。
**禁止**：events/templates/submissions/series 域（其他单持有）、AuthWrapper、packages/ui、globals.css、server/demo/、shared/components、已签收页组件。

## 自验（真实运行）
1. dev server（9050+）六页逐页双视口截图：demo-on 匿名可达页（P110）真实渲染与点击；登录墙页守卫终态 BLOCKED；P042 表单错误态真实触发（含 UserRoleInput 星号/Badge 无红无靛蓝取证）。
2. 旧视觉 grep 0 命中 + 目检零红/旧靛蓝/旧灰；type-check + lint exit 0。
3. 证据入 runs/qa/shots/impl-r2-06/。

## 交付
代码（不 commit）+ 交付报告 runs/tickets/IMPL-R2-06-report.md（改动清单白名单核对、R2-04 登记项闭环情况、demo 依赖登记、自验结论、退出码、资源收尾）。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：六页完成状态、改动文件数与白名单核对、R2-04 登记项闭环清单、demo 投影依赖登记、自验截图路径、type-check/lint 退出码、资源收尾确认。
