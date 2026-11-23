# 工单 IMPL-S-05 · 角色 S：共享层红色/旧视觉清除专项

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳唯一写者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 背景 | R2-04 登记#8（共享基类 aria-invalid 红系）、S-04 登记②③（Footer minimal、ColorModeToggle/LocaleSwitch/Logo chip）；全站零红色是花火规范硬要求 |
| 类型 | 共享层专项（跨批次影响，主 Agent 裁决记录入 design.md D-7） |
| 状态 | DONE（2026-11-17，报告 runs/tickets/IMPL-S-05-report.md） |

## 决策依据（主 Agent 裁决，已获用户批准的规范内推论）
共享基类 `aria-invalid:*` 当前挂红系 destructive（#dc2626/#ef4444），直接违反「全站零红色」规范；各页页面侧逐一橙覆盖不可持续（115 消费方）。裁决：共享层统一换橙（aria-invalid:border-hh-orange / bg-hh-orange-soft 等价类），全站错误态（含未迁移页）统一为花火橙。未迁移页按钮仍是旧样式、错误框提前变橙——属可接受渐进收敛（红→橙是向规范靠拢）。此决策记 design.md D-7，主 Agent 负责。

## 施工范围（先 grep 实际分布，逐项报告）
1. **packages/ui 基类错误态红换橙**：grep packages/ui/src 内所有错误态红系类——`aria-invalid` + `destructive` 组合（input.tsx:13/textarea.tsx:10/checkbox.tsx:17 等已实证）**以及同族的 `data-[error=true]:text-destructive`（form.tsx:111 FormLabel，QA-06 D-NEW-3 实证 P009 协议 label 错误态红 rgb(220,38,38)）**，红系类替换为值表橙系（边 #D97757、底 #FBEFE9 语义、文字 orange-d、ring 橙 15%）。只换错误态类；正常态类零变化。
2. **Footer minimal**（apps/web/src/modules/shared/components/Footer.tsx）：`text-foreground/60 text-xs` 等旧语言按值表映射（正文 15px 语义下 footer 次要文案用 line/muted 等价花火映射，先对照已签收页 footer 用法，不自造色值）。
3. **壳层控件**（ColorModeToggle/LocaleSwitch ghost Button、Logo 白底 chip，先 grep 定位真实文件）：ghost 按钮与 chip 按值表控件语言（line 边框/hh-surface 底/ink 文字/hover 态）。
4. 每处改动前确认消费方清单；改动后逐处报告影响面。

## 白名单（唯一写者）
- packages/ui/src/ui/ 内含 aria-invalid 红系类与上述壳控件的基础组件文件（以 grep 实际结果为准，交付时列全）
- apps/web/src/modules/shared/components/Footer.tsx
- ColorModeToggle/LocaleSwitch/Logo 实际所在文件
**禁止**：页面文件（含已签收页）、globals.css、huahuo-form.tsx、huahuo-events.ts、AuthWrapper、modules/account|public 其他组件。

## 自验（真实运行）
1. 错误态统一橙验证：选 3 个不同消费方（一个已签收页如 P005、一个共享控件直用页、一个未迁移页）真实触发错误态，computed-style 全为橙系、零 #dc2626/#ef4444。
2. 已签收页回归：P005/P008 错误态逐值与 QA-04/05 基线一致（页面侧覆盖与共享层同值不冲突）；B01 首页 P070 + P072 /about 壳层（Footer/TopBar 控件）双视口截图零位移零色偏。
3. Footer/壳控件：P070 与 P072 页脚+TopBar 右侧控件双视口截图对照值表。
4. 全仓 grep 残留：packages/ui + modules/shared 内 `border-destructive|bg-destructive|text-destructive` 在 aria-invalid 上下文 0 命中（非 aria-invalid 上下文的 destructive 语义类逐处列出并说明为何保留——如未迁移页面自身引用）。
5. type-check + lint 真实 exit 0。
6. 证据入 runs/qa/shots/impl-s-05/。

## 边界
- 未迁移页（B07–B25）错误态提前变橙：预期行为，登记即可。
- 改动后由 QA-07 统一独立验收（连同 B07/B08），自测不构成签收。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：grep 实际分布与逐项改法、消费方影响面清单、三消费方错误态橙验证结果、已签收页回归结论、type-check/lint 退出码、改动文件清单、资源收尾确认。
