# 工单 IMPL-S-08 · 角色 S：D-8 语义主色切换（--brand-main/--brand-gradient/--primary 靛蓝→花火橙 + Button 渐变收敛）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳与 token 域负责人，第五实例） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 裁决来源 | D-8（QA-10 登记+S-07 边界重申）：--brand-main #4f46e5 / --brand-gradient-* / --primary 语义链**全站切换**——影响 115+ shadcn bg-primary/text-primary 族消费方；既有依赖登记「共享 Button 渐变收敛」（R1-06 发现 HH_BTN_GHOST 漏靛蓝须 variant="outline"、R1-15 实证 default 档渐变底图盖 background-color）一并闭环 |
| 类型 | 全局 token 换肤（S-07 同模式：先 grep 消费面→换值→复验）；**几何/圆角/尺寸/行为零改动，只换色值层** |
| 状态 | DONE（2026-11-18，报告 `IMPL-S-08-report.md`；2 文件 7 token 改动，回归三项 exit 0 / 119 路由持平，未 commit 按工单要求） |

## 必读
- rules/full-style.md + runs/audit/huahuo-derived-v1.md（值表）
- runs/tickets/IMPL-S-07-report.md（token 换肤先例：消费面 grep→逐枚 before/after→编译产物复核）
- runs/tickets/IMPL-R1-15-report.md（Button 渐变盖 background-color 实证与 bg-none 先例）
- styles/theme.css + apps/web/src/app/globals.css（@theme 映射）+ tailwind.config.ts（镜像，S-07 登记不参与编译）

## 施工范围
1. **--brand-main**：#4f46e5 → 花火语义主色橙 #D97757（值表 §9）。先 grep 定义处（styles/theme.css / globals.css @theme / 其他 css）与全部 var() 消费点，逐枚报告 before/after。
2. **--brand-gradient-* 渐变链**：共享 Button default 档渐变底图收敛——按花火语言（主 CTA 纯色橙）改渐变定义为橙系纯色等效或收敛为 none（与已交付页 bg-none bg-hh-primary 视觉一致）；**packages/ui button.tsx 只动色值层不动几何/变体结构**。R1-15 发现的「渐变盖 background-color」根因随此收敛消除。
3. **--primary 语义链**：shadcn --primary/--primary-foreground/--primary-foreground-contrast 等（含 ring 已由 S-07 切橙的邻近族核对一致性）→ 花火橙值。115+ bg-primary/text-primary 消费方自动受益，**不改任何消费方文件**。
4. **S-07 登记残留收口**：--shadow-color / sidebar-accent / sidebar-ring 靛蓝族（编译产物残留 5 处口径）——逐枚换花火等效值或中性值。
5. **红线**：C-05 语义不混淆——bg-primary 上屏=主 CTA 橙，选中态语义仍 ink（本单不碰 selected 语义）；destructive 红语义链不在本单范围（D-7 已由各批页内处理）；--color-hh-* 映射与 @layer base 不动；text-on-primary 可读性核对（白字 on 橙达标）。

## 白名单（唯一写者）
- styles/theme.css、styles/globals.css、tailwind.config.ts（镜像同步，虽不参与编译但保持一致）
- packages/ui/src/**（仅 button.tsx 等渐变底图色值层；几何/结构零改动）
**禁止**：任何页面/模块 tsx 消费方文件（115+ 消费方零改动受益是本单验收点）、--color-hh-* 映射、content/**、server/demo/**、B21–B25 各单交付文件。

## 自验（真实运行）
1. 消费方上屏抽验：全站抽 12+ 页（覆盖 B01/B06/B09/B12/B16/B18/B19/B22/B23 已签收域 + admin 壳）bg-primary/text-primary 消费点 computed——主 CTA 橙 #D97757 系、零靛蓝；白字对比度达标。
2. 编译产物 grep：dev 主 CSS 靛蓝 rgba(79,70,229,*) 命中面——目标仅剩 shiki/披露值集与不加载死块，逐处解释；live 链零靛蓝。
3. packages/ui Button default 档 computed：纯橙底+background-image=none；outline 变体 hover 橙边维持（S-07 闭环不回归）。
4. 回归三项：pnpm lint / tsc --noEmit / pnpm build exit 0（119 路由持平）。
5. 证据入 runs/qa/shots/impl-s-08/。

## 边界
- 几何零改动；若发现某消费方因色值切换产生可读性/层次问题（如橙底橙字），登记观察项不擅自改消费方结构，交 QA-12 裁决。
- 交付后随 QA-12 全站兜底回归（D-8 回归为 QA-12 必检项）。

## 资源收尾
dev server 用完即停复查端口消失（9950 段，锁被持有则错峰）。

## 最终返回
纯文本：逐 token before/after 与消费面计数、Button 渐变收敛对照、12+ 页抽验 computed 结果、编译产物靛蓝收敛明细、回归三项退出码、改动文件清单、资源收尾确认。
