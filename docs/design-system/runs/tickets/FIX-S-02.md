# 工单 FIX-S-02 · 角色 S：修复 N-1（@theme 缺 on-ink 色映射，P087 箭头/轨道透明）

| 字段 | 值 |
|---|---|
| 角色 | S（globals.css 唯一写者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 缺陷来源 | runs/qa/qa-07-report.md N-1 节（证据 shots/qa-07/P087/crop-p087-{left,right}-arrow.png、crop-p087-progress.png、evidence/theme-gap-check.txt） |
| 类型 | 主题层聚焦修复（2 行映射） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 根因（QA-07 已定位）
apps/web/src/app/globals.css:72/74 有裸变量 `--hh-glass-arrow`/`--hh-on-ink-track`，但 `@theme` 块缺 `--color-hh-glass-arrow`/`--color-hh-on-ink-track` 映射 → Tailwind v4 不生成对应工具类 → P087 轮播 40×40 箭头 `bg-hh-glass-arrow`、进度轨道 `bg-hh-on-ink-track`（含 stage 侧栏 `/60`）computed 全透明，ink 画布上箭头不可见。dev+prod 编译 CSS 两类规则 0 条。

## 白名单（唯一写者）
- apps/web/src/app/globals.css（仅 @theme 映射区 + 如需裸变量区核对）
**禁止**：任何页面/组件文件（P087 消费侧 huahuo-submissions.ts 类名不动）；其他任何文件。

## 修复要求
1. @theme 补两行映射（值取自裸变量/花火源，对照 hero-carousel 已签收玻璃箭头口径——P070 玻璃箭头渲染正常说明该色有既定值，映射值与其一致）。
2. 零其他改动：不动断点/色板/字体既有映射；新增行紧跟同类 on-ink/glass 映射分组，注释风格随既有。

## 自验（真实运行）
1. dev+prod 双口径：编译 CSS 中 `.bg-hh-glass-arrow` 与 `.bg-hh-on-ink-track`（含 `/60` 透明度变体）规则生成确认。
2. P087 真实渲染（DEMO_JSON=full.json）双视口：箭头可见（computed 非透明、与 P070 玻璃箭头同值）、进度轨道可见、stage 侧栏 /60 生效；翻页交互不回归（点击/键盘前后帧）。
3. P070 首页玻璃箭头区域回归：与 QA-03 基线一致零漂移。
4. type-check + lint exit 0。
5. 证据入 runs/qa/shots/fix-s-02/。

## 边界
- 修复后随 QA-08 复验签收 P087；本单自测不构成签收。

## 资源收尾
dev server 用完即停复查端口消失。

## 最终返回
纯文本：映射值与依据、编译 CSS 双口径确认、P087 双视口截图路径、P070 回归结论、type-check/lint 退出码、改动文件清单（应为 globals.css 单文件）、资源收尾确认。
