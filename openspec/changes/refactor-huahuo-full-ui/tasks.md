# Tasks · refactor-huahuo-full-ui

> 编排：主 Agent 唯一调度；波次与角色见 docs/design-system/operations/team.md（1 主 + 7 角色，任意时刻 ≤6 子 Agent 并行）。25 批为规划分片，每批完成后在本文件登记批次小节并在页台账签收。批内独立文件工作并行，主 Agent 顺序集成。

## 1. 准备（已随提案前审计完成）
- [x] 1.1 工作树创建与规范安装（workspace-setup.md）
- [x] 1.2 基线复核 110/12/2/2 零差异；P111–P114 补充编号登记
- [x] 1.3 A/D/Q 三路只读审计（runs/audit/ 三份交付）
- [x] 1.4 提案批准（用户 2026-11-17 批准全部范围与 4 项裁决；openspec CLI 不可用，已按 openspec-flow.md 手工自检并在 proposal.md 声明受阻）

## 2. 波次一：数据层 + 共享壳（M 与 S 并行，文件白名单无交集）——DONE
- [x] 2.1 M：demo reader 接线 `DEMO_JSON`（apps/web/src/server/demo/ 六模块 + 6 场景 fixture + smoke 17/17；BLOCK-01/02/03 解除）
- [x] 2.2 M：oracle 场景断言补齐配合（FIX-R2-02 补 5 标识 + P081 sticky 入口 + P084 来源链接；oracle 10 passed/0 failed）
- [x] 2.3 S：token/字体落地（globals.css `:root` --hh-* + @theme lg=901px + Manrope @font-face + body 15px/1.6）
- [x] 2.4 S：桌面顶栏组件 TopBar（毛玻璃 68px + 「更多」Radix 点击展开）+ 移动 TabBar 花火化
- [x] 2.5 S：12 layout 壳适配 + StatusState 状态组件（P111–P114 终态迁移中 P114 待库 BLOCKED 登记）
- [x] 2.6 Q：qa-01 独立验收（壳/数据合同；发现字体 build 阻塞 → S-03 字体本地化闭环）

## 3. 波次二：首批垂直链（B01）——DONE（12/110 签收）
- [x] 3.1 R1：P070 首页（hero 轮播/作品墙/近期活动）+ P088 活动列表（含 demo 投影 initialData）
- [x] 3.2 R2：P081 活动详情 + P086 投稿画廊 + P084 投稿详情（独占 submissions 模块）
- [x] 3.3 M：B01 页面数据接入支持（demo-view 投影 ×6 场景矩阵）
- [x] 3.4 Q：qa-02/qa-03 独立验收（FLOW 全链真实点击双视口；FAIL-1/2 修复后复验全 PASS）
- [x] 3.5 主 Agent：B01 签收登记（P070/P088/P081/P086/P084）；FIX-R1-02、FIX-R2-02 闭环

### 3.A B01 收尾 + B03/B04（P072 + auth 八页）——7 签收 / 1 BLOCKED / 2 修复中
- [x] R1-02：P072 /about 复用 HuahuoHome 组件族（旧 LandingPageSections+9 组件退役）+ P005/P006/P007/P001
- [x] R2-02：P004/P003/P008/P002（StatusState 三分支；页内重建 ResetPasswordField）
- [x] Q：qa-04 独立验收——7 页 PASS 签收（P072/P005/P006/P007/P008/P002）；P001 BLOCKED（表单态需登录态待库）
- [x] FIX-M-03 复验 PASS（F-NEW-2 demo gate 收窄）；FIX-R1-03 复验 PASS（时区固定双 TZ 0 hydration error）
- [x] FIX-R2-03：D1 修复完成（packages/ui 零改动，P004/P003 页内 useFormField 接线，探针取证通过，P006/P008 零回归）
- [x] QA-05：P004/P003 复验签收（git 实证共享件零改动）+ B06 四页签收（P036/P032/P033/P068）+ P031 判据内 PASS 但 D-NEW-1 缺页壳退回；回归三项 exit 0
- [x] FIX-R1-04：P031 壳修复 → QA-06 复验 PASS 签收（B06 五页闭环）
- [x] IMPL-S-04：AuthWrapper 卡壳花火化 → QA-06 回归全过签收（五消费方零改动）
- [x] IMPL-R2-04：B05 三页 → QA-06 首验全 PASS 签收（P048 登录墙终态验收）

### 3.B 共享层红清专项 + B07/B08——DONE（28/110）
- [x] IMPL-S-05：共享层红清 13 文件（D-7 决策）→ QA-07 回归 8/8 闭环
- [x] IMPL-R2-05：B07 四页交付（P085 QA-07 签收；P087 N-1 视觉 FAIL 待 FIX-S-02 复验；P035/P034 BLOCKED 待库）
- [x] IMPL-R1-05：B08 五页交付 → QA-07 全成立签收（P090/P089 数据态待 M-02 投影复验）
- [x] QA-07：30 PASS + 1 FAIL（N-1）；回归三项 exit 0

### 3.C 修复 + M 投影 + B09/B10——DONE（QA-08 五部分全 PASS，40/110）
- [x] FIX-S-02：globals.css @theme 补 glass-arrow/on-ink-track 2 行映射（N-1）→ QA-08 复验 P087 PASS 签收
- [x] IMPL-M-02：series demo 投影（3 端点+fixture+smoke 30/30）→ QA-08 P090/P089 数据态 PASS（2 卡口径勘误成立）
- [x] IMPL-R1-06：B09 五页 → QA-08 首验 PASS 签收（P079/P077/P078/P082 全真实交互；P083 500 终态口径）
- [x] IMPL-R2-06：B10 六页 → QA-08 首验 PASS 签收（P042 307/P110 500 终态口径；UserRoleInput/UserAvatarUpload 多批共用退回依赖清单）
- [x] IMPL-R1-07：P090/P089 接线 series demo 投影 → QA-08 数据态补验 PASS（B08 五页全闭环）
- [x] FIX-R2-06：SubmissionsSlideDeck HH_STAGE 加 group 一行 → QA-08 P087 显形复验 PASS
- [x] QA-08：P087 复验 + P070 箭头复签（2534px 全落箭头圆内）+ 数据态补验 + B09/B10 首验 + 回归三项 exit 0（119 路由持平）→ 签收 40/110

## 4. 波次三：B02–B25 循环（每批重复 §3.1–3.5 模式，按 manifest depends_on 串行、批内并行）
- [ ] 4.1 B02–B05（**B05 完成：QA-06 签收**；B02 登录态组织直达待库）
- [ ] 4.2 B06–B10（**全部完成：QA-08 签收 40/110**）
- [ ] 4.3 B11–B15（**全部完成：QA-09 签收 B11/B12/B13 53/110 + QA-10 签收 B14/B15 → 62/110**；S-06 共享件收口不计页）
- [x] 4.4 B16–B20（**全部完成：QA-11 签收 23 页 382 PASS/0 FAIL → 85/110**；S-07 回归过、边界四对交集空、回归三项 exit 0、119 路由持平）
- [x] 4.5 B21–B25（**全部完成：S-08 D-8 切换+QA-12 签收 → 110/110 达成**（452/452 PASS/0 FAIL，含 P034/P035 补验+P001 边界签收）；基线指纹 3d80ad1859c5f5fc）
- 每小节完成时更新此处与 runs/goal-status.md 的「已签收页」计数（110/110 为完成线，另加 P111–P114）

## 5. 收尾
- [x] 5.1 全站回归：共享壳变更影响面复验（q-contract R1–R9 全清单过一遍）（**完成**：QA-13 指纹 19/19 复核一致（R1/R2/R3/R6 触发、R4/R5/R7/R8/R9 未触发），壳矩阵 1152/1152、FLOW 主链 51/51、断点两侧 50/50、抽样 12 页、回归三项 exit 0+119 路由 set 相等；新缺陷 D-4 修复（FIX-S-09）+独立增量复验 53/53 PASS 关闭 → 总账 1434 断言/1432 PASS/0 FAIL；收尾指纹 0172e4a2c5b8225a）
- [x] 5.2 页台账终审：110+4 页每页有结论（通过/明确未完成+阻塞原因）（**完成**：manifest page_ids 全集脚本核对 110/110 全覆盖 PASS+P111–P114 有结论；runs/page-ledger-final.md）
- [x] 5.3 REVIEW_READY 汇报：URL、截图、测试与差异清单；合并/部署另行授权（**完成**：HTML 前后对照报告 13 业务变化/16 处凭据截图挂载，浏览器检查通过；serve http://127.0.0.1:51585/ + 归档 ~/reports/2026-11-19-huahuo-full-ui/；采集工单 REVIEW-SHOTS-01 36/36 capture 契约 PASS）
- [ ] 5.4 openspec 归档（部署后按仓库要求另行 PR；不得提前归档）

## 验收口径（全任务适用）
- 独立 Q 报告 + 双视口截图 + 真实点击断言为签收最低证据组合
- 权限/主链（FLOW、GUARD）失败不可用「通过比例」覆盖
- 每批集成后先冻结 commit 或 diff 指纹再放行 Q
