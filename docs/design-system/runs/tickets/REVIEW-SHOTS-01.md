# 工单 REVIEW-SHOTS-01 · §5.3 REVIEW_READY 前后对照素材采集（A 档证据）

| 字段 | 值 |
|---|---|
| 角色 | 采集 Agent（主 Agent 指派，只采集不施工不改码） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 基线 | commit 700a74e1（迁移前 community main） |
| 对比态 | 当前工作树（未 commit，feature/huahuo-full-ui 全量交付态） |
| 状态 | DONE（2026-11-19；36/36 按 capture 契约重拍 PASS，报告已渲染，见 runs/goal-status.md §5.3 记录） |

## 任务
为主链与代表页采集**真实运行渲染**的 before/after 截图（双视口 1440/390），供 HTML 前后对照报告使用。禁止修改任何源码；截图来自真实 dev server 渲染。

## 页面清单（每页 before+after × 1440+390，共 2 态 × 2 视口）
1. P070 `/`（首页：hero/作品墙/近期活动）
2. P088 `/events`（活动列表）
3. P081 `/events/ev-lab`（活动详情）
4. P086 `/events/ev-lab/submissions`（投稿画廊）
5. P084 `/events/ev-lab/submissions/sub-map`（投稿详情）
6. P103 `/projects`（作品库列表）
7. P099 `/orgs`（组织发现）
8. P113 `/no-such-page-qa`（404 终态）
9. P016 `/admin/dashboard`（admin 仪表盘，登录态；fixture 库两 server 共用同一 DATABASE_URL）

## 执行要点
1. 基线检出：`git worktree add /tmp/hh-baseline-700a 700a74e1`（worktree 不动主工作树；用后 remove）。基线目录 node_modules 可先试 symlink 主仓各 package 的 node_modules 与根 node_modules（pnpm store 全局 symlink 一般可用），失败再 `pnpm install --frozen-lockfile`。
2. dev server 错峰：基线 **9980 段**、当前树 **9970 段**（.next/dev/lock 单实例互斥，各自目录独立 lock 不冲突但保持错峰）；`DEMO_JSON` 用各自目录的 docs/design-system/data/community-demo.json（基线的原版样本/当前树的同一文件——两态内容一致）。
3. P016 登录态：临时 fixture 库 `community_vis_review`（prisma 直种 Session+better-auth HMAC 签名 cookie，先例 qa-11/qa-12-report.md），两 server 共用该 DATABASE_URL；其余页面匿名游客。
4. 截图落盘：
   - before → `/tmp/hh-review-shots/before/<page-id>-<viewport>.png`
   - after → `/tmp/hh-review-shots/after/<page-id>-<viewport>.png`
   命名固定：`p070-1440.png`、`p070-390.png` 等（P016 为 `p016-admin-1440.png` 形式亦可，保持两态一致）。
5. 每张截图记录：URL、等待策略（networkidle+字体 ready）、视口。整页截图（fullPage）。
6. 采集清单核对输出 `/tmp/hh-review-shots/manifest.json`：`[{page, url, viewport, before, after}]`（绝对路径）。
7. 资源收尾：两 dev server 精杀+端口复查消失；fixture 库 DROP WITH (FORCE) 复核 0；chromium 零残留；**基线 worktree 保留**（对照报告渲染期间需要，删除由主 Agent 决定）；不 commit、不改任何文件（/tmp 下除外）。

## 最终返回
纯文本：采集清单表（page × viewport × before/after 路径 + HTTP 状态 + 截图尺寸）、失败页及原因、worktree/依赖处理方式、资源收尾确认。
