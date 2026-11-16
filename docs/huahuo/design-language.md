# 花火设计语言准则（community Design Language）

> 本文件是仓库内可索引的设计准则摘要。权威源为同目录 `style.css`（hash 绑定于
> `.agents/skills/community-design-system/references/design-system.json`）；
> 机器可读模型与裁决记录见 `ADOPTION-DECISION.md` 与 `intent.md`。
> 采用版本：`huahuo-2026-11-16-r1` · 裁决日期 2026-11-16（D-001：替换 Neo-Swiss）。

## 1. 一句话

**暖纸底 + 品牌橙的亲和型应用式设计**：纸感中性色承载内容，单一品牌橙承担全部
行动与强调语义，大圆角胶囊化控件 + 浮起式卡片交互传达「社区、手工感、轻松但认真」。

## 2. 核心令牌（速查）

### 颜色

| Token | 值 | 用途 |
|---|---|---|
| `--orange` | `#D97757` | CTA、激活态、强调、进度（唯一品牌强调色） |
| `--orange-d` | `#B95E40` | 橙底上的文字 |
| `--orange-soft` | `#FBEFE9` | 染底：热标签、图标盒、hover 染色 |
| `--ink` | `#141413` | 主文字、深色底、ink 按钮、选中态胶囊 |
| `--paper` | `#F0EEE6` | 暖纸色（轮播/大屏底） |
| `--bg` | `#FAFAF8` | 页面画布 |
| `--surface` | `#FFFFFF` | 卡片表面 |
| `--fill` | `#F4F3EF` | 次级填充（pill 默认、输入框、进度槽） |
| `--muted` | `#71706B` | 次级文字 |
| `--line` | `rgba(20,20,19,.08)` | 发丝线（边框/分隔） |

**用色纪律**：无红绿蓝语义色——错误态复用橙；`warn` 黄 `#FFF4D6/#8A6400` 是唯一例外色相；
深色面上的次级文字用 `rgba(255,255,255,.62)`。

### 字体

| 角色 | 栈 | 用法 |
|---|---|---|
| 拉丁/数字 `--en` | Manrope → PingFang SC | 数字、序号、kicker（800 字重） |
| 中文正文 `--cn` | PingFang SC → Noto Sans SC | 正文 |

标题签名：**800 极重字重 + 轻微负字距**（h1 30px −.01em，hero `clamp(32,4.2vw,48px)` −.02em）。
正文恒 15px/1.6。kicker：12px/700/`.14em`/大写/橙色。

### 圆角阶梯

`999px`（按钮/胶囊/tag/toast）· 28（轮播/深色头）· 24（卡片/modal/tabbar 岛）·
20（作品卡/banner）· 16（输入容器/poster）· 14（输入框）· 12（图标盒/小海报）。

### 阴影与动效

- `--shadow` = `0 1px 2px rgba(20,20,19,.04), 0 0 0 1px rgba(20,20,19,.05)`（细边框式微影）
- `--shadow-lg` = `0 12px 40px rgba(20,20,19,.07), 0 0 0 1px rgba(20,20,19,.05)`（浮起）
- primary 按钮彩影：`0 6px 16px rgba(217,119,87,.28)`，hover 加深至 `.38`
- 缓动统一 `cubic-bezier(.2,.8,.2,1)`；词汇：`fadeUp` 入场、卡片 hover 抬升 `translateY(-2~3px)`、
  封面 shape `scale+rotate`、投票 `pop`、骨架 `shimmer`、pulse 光环、按压 `scale(.97)`

## 3. 布局

- 页宽：topbar 1120px / 正文 1040px；topbar 高 68px（移动 56px）；页面留白 32px（移动 16px）
- 栅格 gap 16px；详情页两栏 `minmax(0,1fr)+320px sticky rail`
- **断点 900px**（原型事实）；实现映射到 Tailwind `lg`(1024px)（D-004），移动优先写法
- 移动端导航沉底：浮动 tabbar（24px 圆角岛 + safe-area）；modal 变底部抽屉

## 4. 组件与状态（要点）

- 按钮三型：`primary` 橙底白字+彩影 / `ghost` 白底+影 / `ink` 墨底白字；高 40px（sm 32px），全胶囊
- **选中态用墨色不是橙**：pill/segmented 激活 = ink 底白字；投票按钮激活才是橙底白字 + pop
- 卡片：白底 + 1px 发丝线 + 24px 圆角；可点卡片 hover 抬升，不可点不抬升
- 自动封面系统：16/10 底 + 四配色循环 `c0–c3`（ink/orange/paper/orange-soft）+ 大字标题 + 装饰圆
- 输入 focus = 橙边 + `0 0 0 3px rgba(217,119,87,.15)` 环 + 白底；错误 = 橙边 + 浅橙底
- 空态 = 虚线卡（dashed）居中；加载 = shimmer 骨架；轻提示 = toast（不打断）
- 品牌图形：spark 火花 SVG 作溢出式低透明水印（hero/卡片/深色头/个人页）

完整组件契约（21 项）见 `.agents/skills/community-design-system/references/design-system.json`。

## 5. 历史证据（不约束新 UI）

`STYLE_GUIDE.md`（High-Density Neo-Swiss）与 `apps/web/public/ui-design/` 为历史证据
（D-006）。存量页面渐进迁移：改到哪页，迁到哪页（D-002）。
