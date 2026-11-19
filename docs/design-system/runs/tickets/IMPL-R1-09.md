# 工单 IMPL-R1-09 · 角色 R1：B13 组织发现与成员导航四页（P094/P097/P098/P099）

| 字段 | 值 |
|---|---|
| 角色 | R1（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B13（docs/design-system/pages/batches/B13.md） |
| 页面 | P094 /members、P097 /orgs/[slug]/members（10 行纯 redirect）、P098 /orgs/[slug]、P099 /orgs |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；RWD 重点批（CLAUDE.md 移动组织导航规则） |
| 状态 | DONE（2026-11-18 施工完成，报告见 IMPL-R1-09-report.md，待 QA-09 验收） |

## 必读
- pages/batches/B13.md（业务断言）+ pages/cards/P094/P097/P098/P099.md
- 根 CLAUDE.md「UI」节：MobileCategoryNav 组织 Tab 行为、/orgs/[slug] 顶层 tabs（overview/events/members，?tab=）、发现入口回跳规则——**行为零变化红线**
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）+ rules/r-contract-v1.md
- 已签收样板：B01 P088 活动列表卡、B10 profile 常量族、P087 ink 舞台语言

## 施工范围（先勘察后施工，逐页报告实际文件路径）
1. **P099 /orgs**：page.tsx（unstable_cache + prisma queries）+ OrganizationDiscovery：组织目录卡花火化（卡/玻璃底/主 CTA 橙）；已加入 vs 可发现场景视觉区分按既有数据结构零变化。
2. **P098 /orgs/[slug]**：OrganizationTabbedPage + OrganizationTabs + organization-tabs-shared + Overview/Events/MembersTab 组件族：三 tab 花火化，?tab= URL 状态零变化；无成员/无活动空态 HH_CARD_DASHED；未知 slug 404 形态。
3. **P094 /members**：页内客户端组件（useSession+useQuery 偏好组织跳转）花火化；**跳转逻辑零改动**（已加入→偏好 slug；未加入→/orgs 发现）；游客/无组织/多组织三态如实取证。
4. **P097**：10 行 redirect 页零改动（无视觉；QA 断言 307 目标 `?tab=members` 即可）。
5. **RWD 重点**：orgs/[slug] 移动端 MobileCategoryNav 共存（CLAUDE.md 规则）、OrganizationMobileBottomToolbar 花火化；390 视口 tab 切换/刷新保留 URL 状态取证。
6. 全批零红、画布 #FAFAF8、主 CTA 橙；「orgs Alert 玻璃底」依赖登记项在本批页面消费处按花火玻璃语言落地（本批白名单内的组件）。
7. demo 投影缺口（orgs/members 域 prisma 直读）登记给 M（M-03 候选）；demo-on 无投影时落既有错误/空态终态如实取证，不造假数据。

## 白名单（唯一写者）
- modules/public/organizations/**（13 组件族）
- app/(main)/(public)/members/**、app/(main)/(public)/orgs/**（不含 orgs/[slug]/settings/** 归 B12 域外组织设置，本批禁碰）
**禁止**：packages/ui（UserCardList 消费方 me/followers 不在本批，零交集）、globals.css、server/demo/**、B11/B12 施工域、app/(main)/(account)/**。

## 自验（真实运行）
1. P098/P099 匿名 1440/390 双视口真实渲染（无库 500/demo 终态如实取证）；P094 游客态 + P097 重定向目标断言；P098 未知 slug 404 形态。
2. 真实点击：P098 三 tab 切换 + 390 刷新保留 ?tab=；P099 目录进详情；P094 游客→发现跳转。
3. demo-on/off 双态网络留痕（demo-off 0 次 /api/demo/*）。
4. 全批 computed 零红；type-check + lint exit 0。
5. 证据入 runs/qa/shots/impl-r1-09/。

## 边界
- 登录态成员管理/邀请/申请写动作（apply/invite-member 页不在本批范围）不在本单。
- orgs demo 投影缺口待 M-03，交付时只登记。
- 交付后随 QA-09 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9500+，锁被持有则错峰串行）。

## 最终返回
纯文本：逐页改法与样板对照、RWD 共存取证、demo 缺口登记、双态证据路径、真实点击结论、type-check/lint 退出码、改动文件清单、资源收尾确认。
