# 工单 FIX-S-09 · 角色 S：D-4 错误页「重试」reset() 不恢复修复（P111/P112 error.tsx）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳与状态组件域负责人） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 缺陷来源 | QA-13（qa-13-report.md）新缺陷，报告原文编号 D-1，台账登记勘误为 **D-4**（与 QA-10 已闭环 D-1 撞号） |
| 级别 | P1（用户可见面：错误页重试按钮在故障解除后无效） |
| 基线指纹 | 4d873370ff8a2fde（QA-12 交付冻结点；QA-13 零施工改动，仍是当前态） |
| 状态 | DONE（2026-11-18，角色 S 施工 Agent，报告见 [FIX-S-09-report.md](./FIX-S-09-report.md)） |

## 结论摘要（DONE）
- **根因**：「重试/刷新」按钮实现在两个 error.tsx 页内（`StatusState actions` 的 `onClick` 传参），StatusState 本体**零改动**；Next 16 App Router `reset()` 只重渲染缓存 RSC 子树，且 `getDerivedStateFromProps` 仅在 pathname 变化时清错，`router.refresh()` 单独也不清边界错误态——**同步 `refresh()+reset()` 亦无效**（reset 撞缓存错误 payload 再抛，v1 实测失败）。
- **修复**：重试改 `useTransition` 包裹 `router.refresh()` 重拉当前路由 RSC payload，待 transition 归零（新 payload 提交）后经 `refreshArmedRef` 触发 `reset()` 复原边界；两文件同构，URL/文案/布局/`use client` 契约零变化。
- **自验**：P111 恢复链（demo readFail 热切换→解除→重试→墙 5 卡恢复、顺序==oracle.wall）dev+standalone 生产 × 1440+390 四链全通（各 8/8 PASS）；P112 演示开关仍不可达（O-16 复核，11 条子树路由全扫零命中），以 dev 无 DB 未捕获 throw 渲染断言（2/2）+ 生产构建产物条件注入全恢复链（精杀→无 fault 重启→同页重试→内容恢复）双视口（各 7/7）覆盖，注入随终轮 `pnpm build --force` 清除（grep=0）。
- **零回归**：404 四终态（P071→P113、P081 错 eventId→P113 不落 P112、P114 /u/admin）dev/prod × 双视口 4 轮全过；视觉零漂移（1440 dev/prod RMSE=0 逐像素一致；390 差异全部归因为 dev 浮标偏移/QA-13 视口高 900/fixed TabBar 整页截图绘制偏移，内容一致）；回归三项 `pnpm lint --force` / `pnpm type-check` / `pnpm build` 全 **exit 0**（另终轮 `build --force` exit 0）。
- **资源收尾**：dev server 与 standalone 探针进程精杀（9970/9971/9972 listeners=0）；fixture `readFail` 还原 sha256 逐字节一致；chromium 零残留；临时文件仅在 /tmp/fix-s-09/；**未 commit**。
- 边界：无 DB 探针环境 `/api/events/ev-lab/*` 500 为环境边界（基线直访同样存在）；重试无超时分支（transition pending 时停留错误态，本机口径恢复秒级）。

## 缺陷现象（QA-13 实测）
- P111 `(public)/error.tsx`、P112 `events/[eventId]/error.tsx`：「重试」按钮调 `reset()`——演示 readFail 故障开关解除后点重试，**内容不恢复**（URL 保持；dev + standalone 生产、1440+390 双视口四次实测一致）。
- 同页「刷新」按钮（reload）恢复正常；`SubmissionReadFail` 组件的 `router.refresh()` 重试可恢复。
- 根因方向：Next App Router `reset()` 只重渲染 error boundary 子树，不重新请求 RSC 数据；故障态数据仍从服务端来，须 `router.refresh()` 重新拉取 RSC payload。

## 修复范围
1. 先勘察：重试/刷新按钮实现在 error.tsx 页内还是 StatusState 组件本体（grep 两文件 + StatusState 消费方）。
2. 重试动作改 `router.refresh()`（与 SubmissionReadFail 同法；可保留 reset() 辅助但以 refresh 为准）。视觉/文案/布局零变化。
3. 若根因/修复点落在 StatusState 本体：允许改，但必须 grep 全部消费方、报告披露影响面，并在自验中抽 2 个非错误页消费方确认零回归。
4. `use client` 指令与 error boundary 契约保持（error.tsx 必须保留 error/reset props 接口）。

## 白名单（唯一写者）
- app/(main)/(public)/error.tsx
- app/(main)/(public)/events/[eventId]/error.tsx
- （仅勘察确认根因在共享件时）StatusState 组件本体，改动须披露消费方清单
**禁止**：其他任何文件；not-found 两页（P113/P114 与本缺陷无关）；server/demo/**（故障开关机制禁动）。

## 自验（真实运行，QA-13 同口径复现）
1. demo readFail 开关触发 P111（`/`）→ 关闭开关 → 点「重试」→ **内容恢复**（标题+正文卡渲染、非错误态）——dev 证一次。
2. standalone 生产构建同链路证一次（QA-13 用过 standalone 探针法，报告有记录）。
3. P112 经演示开关不可达（O-16 登记），以直接构造 error throw 的等价路径或说明覆盖方式复验（不造假：如不可达，登记复验方式）。
4. 1440 + 390 双视口；重试后零 console error（Next error boundary 复原）。
5. 零回归抽验：P113/P114/P071/P081 四个 404 终态各一次（本轮未动 not-found，快速形态断言即可）。
6. 视觉零漂移：错误态截图与修复前对齐（颜色/布局/文案逐项）。
7. 回归三项：pnpm lint / pnpm type-check（tsc --noEmit）/ pnpm build exit 0。
8. 证据入 runs/qa/shots/fix-s-09/（before/after 成对+恢复后整页）。

## 资源收尾
dev server 9970 段（QA-13 已清空，可直接用；用完精杀复查端口消失）；standalone 探针进程用完精杀；临时 .env 不留痕；chromium 零残留；不 commit；本轮无需 fixture 库（匿名游客即可触发）。

## 最终返回
纯文本：根因勘察结论（按钮实现位置/消费方影响面）、逐文件 diff 摘要、恢复链实测结果（dev+生产+双视口）、404 零回归结果、视觉零漂移核对、回归三项退出码、证据路径、资源收尾确认。
