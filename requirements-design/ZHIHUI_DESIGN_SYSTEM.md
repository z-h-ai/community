# 智回 (Zhihui) 官方 UI/UX 设计规范 (Design System)

> 本规范确立了智回（面向 AI 创造者的社区与共创平台）的视觉标准与交互组件库准则。系统全面采用双主题模式：在 Light Mode（浅色模式）下呈现专业高效的「陶瓷白 (Porcelain)」，在 Dark Mode（深色模式）下呈现前卫神秘的「暗黑紫晶 (Midnight Amethyst)」。

> **[迁移适用说明 · feature/huahuo-full-ui]** 本次全站设计迁移（花火视觉）期间，新顶栏、字体、色彩、间距、圆角、组件与响应式规则一律以 `DESIGN_MIGRATION.md` → `docs/design-system/rules/full-style.md` 为准；本文件的陶瓷白/暗黑紫晶主题、紫外发光与弹簧交互在迁移工单范围内不再作为视觉来源，产品语义与权限仍以 community 实际模型为准。

## 1. 设计核心理念 (Design Philosophy)

1. **为创造与阅读让步**：避免多余的点缀。所有的边框、卡片背景应当呈现半透明材质，让页面焦点集中在用户产生的作品（Projects）、思考（Posts）和活动（Events）上。
2. **连接感与算力感**：在深色模式下，高对比度的紫外发光代表“AI正在运行”与“跨端连接”的状态；而在浅色下，清爽的靛蓝色象征着严谨的工具与行动力。
3. **物理弹性交互**：抛弃线性的 UI 动画，全面拥抱“Spring (弹簧)”与“磁性吸附”的微交互手感，使得整个前端更富有生命力。

---

## 2. 颜色系统与 Token 映射表 (Color Tokens)

在 `tailwind.config.js` 或者全局 `globals.css` 中，我们需要使用 CSS 变量来无缝支持两个主体方案的切换。

### 基础映射 (Base & Background)
| 用途 | Light Mode: 陶瓷白 (Porcelain) | Dark Mode: 暗黑紫晶 (Amethyst) |
| --- | --- | --- |
| **最底层背景 (`--bg-main`)** | `#FAFAF9` (最浅暖白色) | `#09090B` (极深的午夜黑) |
| **组件卡片背板 (`--bg-card`)** | `rgba(255, 255, 255, 0.85)` (乳白色半透明) | `rgba(24, 24, 27, 0.5)` (极暗灰色半透明) |
| **通用边框 (`--border-color`)** | `rgba(0, 0, 0, 0.06)` | `rgba(255, 255, 255, 0.08)` |
| **悬停激活边框 (`--border-hover`)**| `rgba(79, 70, 229, 0.3)` | `rgba(168, 85, 247, 0.3)` |

### 文本系统 (Typography Colors)
| 用途 | Light Mode | Dark Mode |
| --- | --- | --- |
| **主标题/正文 (`--text-primary`)** | `#18181B` (深灰黑) | `#FFFFFF` (纯白) |
| **描述/次级文本 (`--text-secondary`)**| `#52525B` (中灰色) | `#A1A1AA` (浅灰色) |

### 品牌色与渐变 (Brand Accents)
| 用途 | Light Mode (Indigo Base) | Dark Mode (Purple Base) |
| --- | --- | --- |
| **品牌主色 (`--brand-main`)** | `#4F46E5` (Indigo-600) | `#A855F7` (Purple-500) |
| **主按钮渐变 (`--brand-gradient`)** | `to-br: #6366F1 -> #4338CA` | `to-br: #A855F7 -> #7E22CE` |
| **柔和底色/Tag (`--brand-soft`)** | `rgba(79, 70, 229, 0.1)` | `rgba(168, 85, 247, 0.15)` |
| **高亮发光阴影 (`--shadow-color`)** | `rgba(79, 70, 229, 0.3)` | `rgba(168, 85, 247, 0.4)` |

---

## 3. 材质与玻璃 UI 规范 (Materials & Glassmorphism)

智回的大部分容器组件（如 `.glass-panel`）都具备“玻璃态”属性，但在明暗两种模式下模糊效果应当有所差异：

- **Light Mode 玻璃效**：模糊度适中 `blur(16px)`，阴影不发光，提供的是干净的毛玻璃磨砂纸感。
- **Dark Mode 玻璃效**：模糊度重度 `blur(24px)`，同时卡片的投影必须使用 `box-shadow` 挂载一层微弱的纯黑阴影与极细微的紫色发光 (`var(--shadow-color)`)，以脱离黑色的背景底色。

---

## 4. 字体排版 (Typography)

全局统一使用两套字体体系，严格区分“功能性”与“品牌装饰感”。

- **主标题/大数字 (Brand Font)**：`Space Grotesk`。自带一种微复古的太空漫游极客感，非常适合用于 Header 大标题、巨大的数字统计、以及智回 Logo 自身。
- **正文内容 (Text Font)**：`Inter`。目前最佳的 Web 正文无衬线体，阅读长篇（如帖子、项目描述）极致舒适。

*补充：当展示代码片段或开发者凭证时，可偶尔引用等宽字体 `JetBrains Mono`。

---

## 5. 跨端交互规范 (Interactive Micro-animations)

针对现代浏览器和移动设备，交互策略如下：

### 🖥 桌面端 (Desktop Web)
- **悬停态 (Hover)**：不再只变背景色。所有内容卡片在 Hover 时必须在 Y 轴抬升 `-2px`，同时显示出品牌色的透明边框 `border-[var(--brand-main)]/30`。
- **聚光灯效果 (Spotlight)**：类似 Bento Grid 等复杂的卡片网格，鼓励使用追随鼠标坐标的 CSS Mask 或 Radial-gradient，让用户的光标经过时像一团手电筒光晕照亮底层背景空间。

### 📱 移动端 (Mobile App/Web)
- **物理触按 (Spring Touch)**：在移动端去除 Hover 逻辑。所有的核心按钮、分类导航被按下(`:active` / `touchstart`)时，使用 `transform: scale(0.95)` 进行强制物理沉降微缩；松手时利用弹簧缓动 (`cubic-bezier(0.175, 0.885, 0.32, 1.275)`) 快速回弹。
- **滑动视差**：页面的顶部 Header 等容器，向下浏览时可以动态增强其毛玻璃模糊度的不透明层级 (`background: rgba(var, var, var, alpha++)`)。

---

## 6. Tailwind 开发落地指南 (Global CSS Example)

我们不需要将乱七八糟的 Tailwind Class 写满全身，最佳实践是在 `apps/web/src/styles/globals.css` 中注入 CSS 变量作为底层驱动：

```css
@layer base {
  :root {
    --bg-main: #fafaf9;
    --bg-card: rgba(255, 255, 255, 0.85);
    /* 所有的 Light Mode 瓷白属性映射到此... */
  }

  .dark {
    --bg-main: #09090b;
    --bg-card: rgba(24, 24, 27, 0.5);
    /* 所有的 Dark Mode 紫晶属性映射到此... */
  }
}

@layer components {
  /* 抽象通用的玻璃面板组合 */
  .glass-panel {
    @apply bg-[var(--bg-card)] border border-[var(--border-color)] transition-all duration-300;
    backdrop-filter: var(--glass-blur);
    -webkit-backdrop-filter: var(--glass-blur);
  }
  
  .glass-panel-hover:hover {
    @apply -translate-y-0.5 border-[var(--border-hover)];
    box-shadow: 0 10px 30px -10px var(--shadow-color);
  }
}
```

如此这般，开发者只需要在组件库中使用例如 `<div class="glass-panel glass-panel-hover rounded-3xl p-6">` 即可完成极其标准化、可复用且自动跟随双轨主题的重构。
