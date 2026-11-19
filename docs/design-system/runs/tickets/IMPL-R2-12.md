# 工单 IMPL-R2-12 · 角色 R2：B19 公开帖子、角色与榜单五页（P091/P092/P100/P101/P104）

| 字段 | 值 |
|---|---|
| 角色 | R2（施工） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 批次 | B19（docs/design-system/pages/batches/B19.md） |
| 页面 | P091 /insights、P092 /leaderboard、P100 /posts/[postId]、P101 /posts、P104 /roles |
| 类型 | 页面视觉迁移（花火设计系统）+ 行为零变化；旧玻璃族第二重灾区（PostDetail/PostCard/PostChannelFilter glass-panel 消费） |
| 状态 | DONE（R2 第五实例交付，报告见 IMPL-R2-12-report.md；证据 shots/impl-r2-12/ 66/66 断言全过，tsc/lint 白名单域 exit 0，写请求 0，demo 0） |

## 必读
- pages/batches/B19.md + pages/cards/P091/P092/P100/P101/P104.md
- rules/full-style.md + runs/audit/huahuo-derived-v1.md
- 已签收样板：B01 P088 卡族、HH_CARD、C-05 选中 ink、D-7 错误橙

## 勘察已确认（主 Agent 实证）
- P091 insights：682 行页内自足（ui 共享件消费）
- P092 leaderboard：LeaderboardPage（modules/public/leaderboard/，含 hooks/）
- P101 posts：PostFeed → modules/public/posts/components/（PostCard.tsx:51 glass-panel-hover+spotlight-panel、PostChannelFilter.tsx:20 glass-panel 实证）
- P100 posts/[postId]：PostDetail（:70/:127/:137/:159 glass-panel×4 实证）+ PostInteractions/PostCreateForm
- P104 roles：FunctionalRolesDirectory（modules/public/functional-roles/components/）
- **S-07 已交付**：styles/globals.css glass-panel 基类已花火重定义（防复活基线），且 styles/globals.css 实测不在 live 链——本单把页内消费点旧玻璃类替换为花火卡族（不依赖基类）

## 施工范围
1. P101/P100：PostCard/PostChannelFilter/PostDetail/PostInteractions/PostFeed 全套花火化（glass-panel 类替换 HH_CARD 族）；「点击进入对应详情，返回保留浏览状态」「核对作者/正文/交互权限」口径零变化；post-lab 未知 ID 404 形态；空列表态。
2. P092 leaderboard：LeaderboardPage 花火化（排名徽章对齐 B15 RANK_CLASS 四档先例/并列/无结果态）；「保留榜单类别、范围和社区规则」零变化。
3. P091 insights：682 行页内迁移（指标卡/进度/图区说明）；「非普通发现列表」语义零变化；聚合指标与零值态如实取证。
4. P104 roles：FunctionalRolesDirectory 花火化（目录展示/角色说明/空态）。
5. 全批零红、画布 #FAFAF8、主 CTA 橙；demo 缺口登记 M-03；demo-off 零 /api/demo/*。

## 白名单（唯一写者）
- app/(main)/(public)/{insights,leaderboard,posts,roles}/**
- modules/public/posts/**、modules/public/leaderboard/**、modules/public/functional-roles/**
**禁止**：packages/ui（ui 共享件只消费）、globals.css/styles/**（S-07 已交付禁碰）、server/demo/**、MobilePageHeader 本体、modules/public/{tasks,projects,events,blog,changelog}/**（他批域）、modules/account/**。

## 自验（真实运行）
1. 五页双视口真实渲染（P091/P092/P104/P101 匿名可达态；P100 未知 ID 404 + 可达态）；PostDetail glass-panel 替换点逐处取证。
2. 真实点击：P101 卡片→详情→返回保留状态；频道筛选切换。
3. 全批 computed 零红零靛蓝；type-check + lint exit 0。
4. 证据入 runs/qa/shots/impl-r2-12/。

## 边界
- 登录态发帖/互动写动作 BLOCKED 口径（写动作红线不新增能力）。
- 交付后随 QA-11 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9600+，锁被持有则错峰）；fixture 库（如有）用后 DROP 复核 0。

## 最终返回
纯文本：逐页改法与样板对照、glass-panel 替换清单、demo 缺口登记、type-check/lint 退出码、改动文件清单、资源收尾确认。
