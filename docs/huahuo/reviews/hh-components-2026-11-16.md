# Review: 首批组件（M3）—— packages/ui/src/huahuo/

Date: 2026-11-16 · 审查人: agent（M6 自主授权） · 结果: **PASS（2 轮 fail→fix 后）**

## 实现清单（对照 L2 契约 design-system.json）

| 组件 | 文件 | 契约要点落实 |
|---|---|---|
| HhButton | `packages/ui/src/huahuo/button.tsx` | 40px 胶囊；primary 橙底 + 彩影 rgba(217,119,87,.28)、hover 加深至 .38；ghost 白底 hairline 影、hover shadow-lg；ink 墨底 hover ink-2；sm 32px；按压 scale(.97)；disabled opacity .4 + 无影 |
| HhPills/HhPill/HhPillSep | `pill.tsx` | 32px 胶囊；**选中 = 墨底白字（非橙，契约红线）**；hover fill；sep hairline |
| HhTag | `tag.tsx` | 24px 胶囊 4 态：default fill/muted、hot orange-soft/orange-d、ink 墨底白字 Manrope .02em、warn #FFF4D6/#8A6400（D-005 唯一例外色相） |
| HhCard | `card.tsx` | 白底 + 1px hairline + 24px 圆角 + p-6；soft = fill 无边框；dashed 居中 p-10 |
| HhField/HhInput/HhTextarea | `input.tsx` | 44px 高 14px 圆角；focus 橙边 + 3px rgba(217,119,87,.15) 环 + 白底；error（aria-invalid）橙边 + orange-soft 底；label 13px/700 + 橙 * + 12px muted hint |
| HhModal 系列 | `modal.tsx`（Radix Dialog 底座） | backdrop rgba(20,20,19,.35) + blur(4px)；桌面居中 24px 圆角卡片；**移动（<lg）底部抽屉 24px 顶圆角** |
| HhToast | `toast.tsx` | 墨底胶囊底部居中；z-70 高于 Radix overlay（登录引导语义） |
| HhProgress/HhRank/HhStagebar | `progress.tsx` | 6px 圆角轨道 fill 底 + 橙条；rank top-3 橙号其余灰；stagebar N 段（done=墨、active=橙、todo=fill）13px 标签 |
| HhAvatar/HhAvatarStack | `avatar.tsx` | 橙底白字圆头像 3 尺寸（26/36/72）；stack -8px 重叠 + 2px surface 白边 |

导出：`packages/ui/src/huahuo/index.ts`，消费路径 `@community/ui/huahuo`（exports `./*` 映射）。
样张夹具：`/dev/huahuo`（9 组件全状态）+ `/dev/huahuo-overlay`（modal 打开态 + toast）。

## 截图证据（双视口，真实运行）

- `docs/huahuo/reviews/assets/components-desktop.png` / `components-mobile.png`（Avatar 修复后重采）
- `docs/huahuo/reviews/assets/overlay-desktop.png` / `overlay-mobile.png`（toast z 修复后重采）
- 采集：`node scripts/shot-url.mjs http://localhost:8999/dev/huahuo docs/huahuo/reviews/assets/components`

## 清单对照（6 维，逐组件核）

- **色值 PASS**：品牌橙仅出现在 primary CTA/rank top3/stagebar active/hot tag 软橙；**Pill 选中态为墨底白字**（契约红线项，截图确认）；无红绿蓝语义色；warn 黄仅 tag.warn。
- **形状 PASS**：全部胶囊/圆角落在阶梯（pill 999、modal/card 24px、input 14px）；无双档混用。
- **字体 PASS**：按钮/标签/rank 数字走 font-hh-display（Manrope 800/600）；tag.ink 带 .02em tracking。
- **交互 PASS**：disabled 无影半透明、error 橙染、focus 橙环（运行时 tab 聚焦抽查）；hover 抬升/加深按契约。
- **布局 PASS**：mobile 折行正常（Button wrap、Card 单列、Stagebar 5 列保持）；overlay 移动端贴底抽屉。
- **品牌 PASS**：single-accent 纪律成立；kicker 橙大写仅在样张标题处。

## Fail→Fix 记录

1. **HhAvatar 文字不渲染**（desktop 审查发现）：children 被解构后未输出到 JSX → 补 `{children}` → 重截图确认 花/SM/LG/阿/北/城/+9 全部渲染。
2. **HhToast 被 modal backdrop 遮挡**（overlay 审查发现）：z-50 与 Radix 同级且 portal 顺序靠前 → 提升 z-70 → 复验 toast 浮于抽屉之上。

## 边界说明（非 fail）

- `/dev/huahuo-overlay` 有 **fumadocs SearchDialog 的 hydration warning**（`data-aria-hidden` SSR 差异）——经 puppeteer console 比对：`/dev/huahuo` 与 `/` 均 clean，仅含 fumadocs SearchProvider 的页面在部分时机报 warning；`(main)/layout.tsx` 的 FumadocsRootProvider 为既有代码，本任务未触碰，不属 M3 组件缺陷，留待 fumadocs 升级/后续任务处理。
- 动效过程（fade-up/pop/pulse）为运行时行为，静态截图仅证明元素渲染；抽样运行观察通过。
