# 工单 FIX-R2-06 · 角色 R2：修复 P087 箭头显形（stage 容器缺 group 祖先）

| 字段 | 值 |
|---|---|
| 角色 | R2（B07 施工域负责人，QA-07 N-1 后续 + FIX-S-02 移交） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 缺陷来源 | runs/tickets/FIX-S-02-report.md 移交节：SubmissionsSlideDeck 箭头 wrapper `opacity-0 group-hover:opacity-100` 但全树无普通 `group` 祖先（仅 :685 `group/item`），箭头常驻 opacity-0 |
| 前置 | FIX-S-02 已完成（@theme 映射已补，箭头填充色 computed 0.9 白达标）；本单解决「显形」 |
| 类型 | 聚焦一行接线修复 |
| 状态 | DONE（2026-11-18：HH_STAGE 加 `group` 一行接线；双视口 hover 显形 opacity 0→1、非悬停 0、翻页/键盘零回归（像素 diff 非悬停 0px）；P070 回归 0px；type-check/lint exit 0。勘误：实际文件在 modules/public/events/submissions/，hero-carousel 无 group/悬停门控（常显口径），同构取 huahuo-home/wall-section 容器 group 模式；新发现 :600 group-hover/media 缺祖先已移交 QA-08。详见 runs/tickets/FIX-R2-06-report.md） |

## 白名单（唯一写者）
- apps/web/src/modules/account/events/components/submissions/SubmissionsSlideDeck.tsx（stage 容器类一行 + 如需 wrapper 类核对）
**禁止**：其他任何文件（globals.css 归 S；P070 hero-carousel 已签收不动）。

## 修复要求
1. stage 容器加 `group` 类（与 B01 hero-carousel 已签收的 group 用法同构——先读 P070 轮播组件核对既有模式，不自造交互语义）。
2. hover 显形语义保持与 hero-carousel 一致（悬停显箭头、非悬停隐藏）；键盘/点击翻页零改动。
3. 移动端：确认 hero-carousel 移动端口径（触屏无 hover——若样板是移动端常显或点击显形，照搬同口径）。

## 自验（真实运行）
1. P087（DEMO_JSON=full.json）双视口：悬停画布 → 两箭头显形（opacity 1、填充 rgba(255,255,255,0.9)）截图；非悬停 → 隐藏；键盘/点击翻页前后帧不回归。
2. P070 hero 轮播 hover 显形回归（样板口径一致确认）。
3. type-check + lint（scoped 本单文件）exit 0。
4. 证据入 runs/qa/shots/fix-r2-06/。

## 边界
- 修复后随 QA-08 复验签收 P087（连同 FIX-S-02 映射）。

## 资源收尾
dev server 用完即停复查端口消失（错峰避让并行单）。

## 最终返回
纯文本：修法与样板对照、双视口 hover 显形证据路径、P070 回归结论、type-check/lint 退出码、改动文件清单、资源收尾确认。
