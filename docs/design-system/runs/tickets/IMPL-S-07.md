# 工单 IMPL-S-07 · 角色 S：全局样式残留收口（theme.css 靛蓝 token + glass-panel 基类花火重定义）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳与 token 域负责人） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 缺陷来源 | QA-10 D-1：`styles/theme.css:86 --border-hover` rgba(79,70,229,.28) 与 `:109 --ring` rgba(79,70,229,.42) 经 `styles/globals.css` @import 活加载，`.glass-panel-hover:hover` 在 P095 卡片开合态**上屏靛蓝**（实测 rgba(79,70,229,.28)） |
| 类型 | 全局样式层残留收口（S-04/S-06 同模式：基类重定义，消费方零改动受益） |
| 状态 | DONE（2026-11-18 施工完成，未 commit；交付报告见 [IMPL-S-07-report.md](./IMPL-S-07-report.md)，证据见 runs/qa/shots/impl-s-07/；D-1 复验：P095 hover/open 实测 rgb(217,119,87)，live 链靛蓝 7→5） |

## 必读
- runs/qa/qa-10-report.md（D-1 实证与消费链）
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）
- styles/theme.css 全文 + styles/globals.css 的 .glass-panel/.glass-panel-hover/.spotlight-panel/hero-glow 族

## 施工范围
1. **theme.css 活 token 靛蓝清零（QA-10 D-1 面）**：--border-hover → 花火橙 hover（#D97757 系或 line-hover 值，对照值表 §9/§10 交互态）；--ring → 花火橙 focus 环值（对照已签收共享件 focus 橙 15%/40% 口径）；--spotlight-color/--hero-glow-1/--hero-glow-2 → 花火 orange-soft/中性等效值。**先 grep 每枚 token 的消费点**（CSS 内 var() 引用 + tsx 类消费），逐枚报告 before/after 与消费面。
2. **.glass-panel 族基类花火重定义**（styles/globals.css）：border var(--border-color) → hh-line 值；background var(--bg-card) → hh-surface/玻璃等效；box-shadow var(--glass-shadow 靛蓝混合) → shadow-hh 等效；hover 边线 → 花火橙/中性。基类几何（圆角继承、backdrop-blur）保留，消费方类名零改动。消费方实证：TaskHall（B18 在途单会替换其页内消费点）、PostDetail/PostCard/PostChannelFilter（B19 域，本轮只受益基类重定义）、其他 grep 全列。
3. **红线（D-8 裁决登记，不动）**：--brand-main #4f46e5 / --brand-gradient-* / --primary 语义链**本轮禁改**——语义主色全站切换影响 115+ 消费方（shadcn bg-primary/text-primary 族），作为独立裁决项留收尾批次前 S 系单处理+QA 兜底。工单交付报告末尾重申此边界。
4. 390/1440 双视口抽 3 个 glass-panel 消费页 before/after（含 P095 apply 页 hover 开合态——D-1 复验点）。

## 白名单（唯一写者）
- styles/theme.css、styles/globals.css（仅 .glass-panel/.glass-panel-hover/.spotlight-panel/spotlight/hero-glow 相邻族；**@theme 块与 --color-hh-* 映射、@layer base 不动**）
**禁止**：apps/web/src/app/globals.css（花火主文件，B01 起已签收）、--brand-main/--primary 语义链、任何 tsx 消费方页面、packages/ui、B16/B17/B18 施工域文件。

## 自验（真实运行）
1. P095 hover 开合态 computed 复验：--border-hover/--ring 生效值零靛蓝（D-1 闭环）；3 消费页 before/after 双视口；编译 CSS 规则复核（dev 主表 grep 靛蓝 rgba(79,70,229) 命中面收敛到 --brand 系残留——登记而非清零）。
2. 全站零红核对（改动文件 0 红）；type-check + lint exit 0。
3. 证据入 runs/qa/shots/impl-s-07/。

## 边界
- B19 域页面（posts）本轮只受基类重定义渐进收敛，页内类名替换留 B19 单。
- --brand-main D-8 裁决另行登记。
- 交付后随 QA-11 统一验收。

## 资源收尾
dev server 用完即停复查端口消失（9200+，锁被持有则错峰串行）。

## 最终返回
纯文本：逐 token before/after 与消费面、基类重定义对照、D-1 闭环复验证据、type-check/lint 退出码、改动文件清单、D-8 边界重申、资源收尾确认。
