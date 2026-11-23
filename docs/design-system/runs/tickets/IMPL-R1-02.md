# 工单 IMPL-R1-02 · 角色 R1：B01 收尾 P072 + B03 auth 手机域四页

| 字段 | 值 |
|---|---|
| 角色 | R1 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree（分支 feature/huahuo-full-ui） |
| 页号 | P072（/about）、P005（/auth/login）、P006（/auth/login/phone）、P007（…/verify）、P001（/auth/bind-phone） |
| 基线 | 集成指纹 62afcd02f8707f80（B01 五页已签收 + FIX-M-03/FIX-R1-03 已落地） |
| 类型 | 实现 + 自测 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 必读
1. 页卡：P072.md、P005.md、P006.md、P007.md、P001.md
2. 规则：huahuo-derived-v1.md（§表单/输入框/按钮规范）+ full-style.md + rules/special.md（如有 auth 相关）
3. 前置交付物：modules/public/shared/components/{TopBar,TabBar,StatusState}.tsx、globals.css token、（可复用）modules/public/home/huahuo/ 组件族与 hh-style 常量模式
4. a-mapping-v1.md 相关章节 + d-conflicts-v1.md 相关条目
5. qa/oracle.json（是否有 auth 相关断言）

## 任务
**P072 /about**
1. 页卡口径：「与首页共享 LandingPageSections，用 home 版型组织关于页已有能力，记录是否保留同版」。两个可选方向：(a) /about 改用 P070 的 huahuo-home 组件族（同版复用）；(b) 花火化 LandingPageSections 本体。读页卡与现有代码后选择并在交付说明登记依据。R1-01 登记的旧组件退役问题在此单闭环：选定方向后旧组件的消费者只剩本页，花火化后旧实现如无消费方可删（先 rg 确认）。
2. 关于页的静态内容保留 community 品牌与文案语义，视觉走 token。

**B03 auth 四页（登录/验证码/绑定手机）**
3. 按 huahuo 表单规范迁移：输入框（聚焦/错误/禁用态）、主按钮 orange、验证码输入、倒计时、错误提示、手机号格式校验的视觉呈现。
4. **认证边界（ISOLATE）**：登录/验证码/绑定是真实认证流——demo 模式不伪造认证（fixtures 无 auth 场景）；页面迁移只动视觉与表单交互，认证逻辑、跳转守卫、回调参数零改动。真实短信/邮件服务在本环境不可用，相关提交路径登记「未验」边界。
5. 表单错误态（空提交/格式错/验证码错）在 UI 层自查（触发前端校验即可，不需要真实服务）。
6. auth/layout.tsx 已由 S-02 处理（SessionProvider+AuthWrapper 保留），本单不改 layout；若页内发现壳层问题登记依赖。
7. 双视口自查截图；type-check + lint 0 错误；新按钮/链接 CTRL 要素齐备。

## 文件白名单（唯一写者=本单）
- `apps/web/src/app/(main)/(public)/about/page.tsx` 与 about 专属组件（含选定方向后的 LandingPageSections 处置）
- `apps/web/src/app/(app)/auth/{login,login/phone,login/phone/verify,bind-phone}/page.tsx` 及各自专属表单组件（沿 import 树确认仅本页消费；auth 域共享组件如 AuthWrapper 归 S/共享，禁改，登记依赖）
- 禁改：auth/layout.tsx、R2 白名单文件（P002/P003/P004/P008）、server/**、packages/ui、qa/

## 交付
代码 + 双视口截图（runs/shots/r1-02/）+ P072 方向决策依据 + auth 四页错误态自查 + type-check/lint 结果 + 依赖登记。最终返回纯文本摘要。
