# 工单 IMPL-S-04 · 角色 S：AuthWrapper 卡壳花火化

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳唯一写者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 背景 | QA-04/QA-05 登记依赖：auth 域 8 页卡壳未花火化（共享件 AuthWrapper）；P048 /onboarding（B05 施工中）也消费它 |
| 类型 | 共享组件聚焦改造（仅自身文件） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 对象
apps/web/src/modules/shared/components/AuthWrapper.tsx——会话检查期间渲染的卡壳（加载态/守卫墙）。

## 消费方（只读核对，不改动）
- apps/web/src/app/(app)/auth/layout.tsx
- apps/web/src/app/(app)/auth/email-verified/{page.tsx,email-verified-client.tsx}
- apps/web/src/app/(main)/(account)/orgs/(without-organization-slug)/layout.tsx
- apps/web/src/app/(main)/(account)/onboarding/page.tsx（B05 施工单并行持有该页文件，本单禁改）

## 施工范围
1. 卡壳视觉按值表（runs/audit/huahuo-derived-v1.md + rules/full-style.md）：paper/canvas 背景层次、加载指示用 ink/orange 语义（不用旧灰/旧蓝/红色）、文案 15px Manrope 常规层级、间距圆角按值表；无玻璃色残留。
2. **保持 props 接口与渲染条件零变化**（向后兼容）：消费方不改任何文件即自动受益；若发现必须改消费方才能完成视觉，登记而不是改。
3. 守卫/重定向逻辑零改动；AuthWrapper 的会话判定、children 渲染条件不动。

## 自验（真实运行，不以代码审查替代）
1. 卡壳加载态捕获：Playwright route 拦截延迟会话查询响应（如 /api/auth/session 或实际会话端点），真实渲染卡壳加载态，双视口（1440×900 / 390×844）截图；对照修复前后可选（修复前视觉已在 QA 报告登记为旧视觉，可引用 qa-04/qa-05 截图作 before）。
2. 消费方回归：auth/layout 子路由（如 /auth/login P005）真实渲染不回归（卡壳不挡内容、加载后正常进入内容）；P068 /templates/[id]/edit「请先登录」路径仍正常。
3. 正常路径（无延迟）不出现卡壳闪烁回归：P005 直开渲染正常。
4. type-check + lint 真实 exit 0。
5. 证据入 runs/qa/shots/impl-s-04/。

## 白名单（唯一写者）
- apps/web/src/modules/shared/components/AuthWrapper.tsx
- 仅当样式需要：AuthWrapper 同目录下其专属样式常量文件（先 grep 确认无其他消费方）

**禁止**：消费方五个文件；packages/ui；globals.css；TopBar/TabBar/StatusState；其他任何文件。

## 边界
- 无 DATABASE_URL：已登录会话态不可达，卡壳登录后的行为登记不验。
- 交付后随 B05/QA-06 统一独立验收，本单自测不构成签收。

## 资源收尾
dev server 用完即停，复查端口消失。

## 最终返回
纯文本：卡壳视觉改法说明、props 接口零变化确认、加载态双视口截图路径、消费方回归结论、type-check/lint 真实退出码、改动文件清单、资源收尾确认。
