# 极光毛玻璃 (Glassmorphism) UI/UX 设计与重构规范

本文档基于 `glass_playground.html` 提炼，旨在为 Hackathon Weekly 社区平台的 UI/UX 重构提供详尽的设计指导、Token 参数以及组件规范。

## 1. 设计理念 (Design Philosophy)

- **通透感与层次 (Translucency & Depth)**：通过多层级的磨砂玻璃材质 (`backdrop-filter: blur`) 与底层动态极光光斑的相互叠加，创造具有呼吸感和未来感的界面。
- **高对比边框与高光 (Highlights & Edges)**：使用半透明纯白边框以及内阴影 (Inner Shadow) 模拟真实的物理玻璃切面，增强立体材质感。
- **动态微交互 (Micro-interactions)**：所有的悬停 (Hover) 操作必须配有流畅的位移、阴影扩散与透明度变化，传达 "活着的界面" 的感知。
- **高阶排版 (Premium Typography)**：摒弃常规字体，使用科技感极强的无衬线体及渐变文字，打造现代前卫的阅读体验。

---

## 2. 设计令牌 (Design Tokens)

### 2.1 色彩系统 (Colors)

在 Glassmorphism 中，背景色不再是单纯的单色，而是由底层光斑叠加形成的。前景的卡片和组件统一基于“白色半透明”进行调色。

- **页面底层底色 (Base Background)**：`#EEF2FF` (极淡的靛蓝色)
- **文本色 (Text Colors)**：
  - **Main Text (主文本)**：`#1E1B4B` (Deep Indigo，用于大标题、正文标题)
  - **Muted Text (次级文本)**：`#4338CA` (Indigo 700，带有色彩倾向的深灰色，用于描述、元数据)
- **品牌渐变色 (Brand Gradient)**：用于主标题和高优先级按钮。
  - 起点：`#6366F1` (Indigo 500)
  - 终点：`#4F46E5` (Indigo 600)

### 2.2 玻璃材质透明度变量 (Glass Opacity)

```css
--glass-100: rgba(255, 255, 255, 0.1);
--glass-200: rgba(255, 255, 255, 0.2);
--glass-300: rgba(255, 255, 255, 0.3);
--glass-400: rgba(255, 255, 255, 0.4); /* 常规卡片背景 */
--glass-500: rgba(255, 255, 255, 0.5); /* 强调卡片背景 */
--glass-600: rgba(255, 255, 255, 0.6); /* 悬停卡片背景 */
--glass-border: rgba(255, 255, 255, 0.4);
```

### 2.3 字体排印 (Typography)

- **字体家族 (Font Family)**：
  - **主字体 (正文/通用)**：`Plus Jakarta Sans`，替代 Inter。字形更圆润流畅，极具几何美感。
  - **品牌/标题字体**：`Space Grotesk`，保留原网站的极客特性，用于 Header、大数字与特殊标签。
- **文字渐变效 (Text Gradient)**：
  - 经常用于 Hero Section 里的高光词汇：`background: linear-gradient(to right, #312E81, #6366F1)`

---

## 3. 核心基础样式架构 (Core Utilities)

在重构时，不要将复杂的 backdrop-filter 直接写零散的 Tailwind Class，建议在 `index.css` 或 Tailwind 的组件层抽象出极光玻璃专属 Class。

### 3.1 毛玻璃面板 (.glass-panel)

用于普通的数据卡片、Event 列表、Project 展示。

```css
.glass-panel {
    background-color: rgba(255, 255, 255, 0.4);
    backdrop-filter: blur(24px);
    -webkit-backdrop-filter: blur(24px);
    border: 1px solid rgba(255, 255, 255, 0.5);
    /* 强烈的融合阴影 + 顶部的纯白高光内阴影代表切面反射 */
    box-shadow: 0 8px 32px 0 rgba(31, 38, 135, 0.05), inset 0 1px 0 0 rgba(255, 255, 255, 0.8);
    border-radius: 1.5rem; /* 常用圆角 24px */
}
```

### 3.2 重度毛玻璃容器 (.glass-panel-heavy)

用于固定位置的重要容器，例如 Sidebar (侧边栏) 和 Top Header (顶部导航)，能完全将背后的滚动内容糊掉。

```css
.glass-panel-heavy {
    background-color: rgba(255, 255, 255, 0.55);
    backdrop-filter: blur(40px);
    border: 1px solid rgba(255, 255, 255, 0.6);
    box-shadow: 0 12px 40px 0 rgba(31, 38, 135, 0.08), inset 0 2px 0 0 rgba(255, 255, 255, 1);
}
```

### 3.3 交互悬停动效 (.glass-panel-hover)

当鼠标悬停于列表项、卡片时的变化准则：
1. 立体抬升（Y轴上移）
2. 增亮（白色背景透明度变高）
3. 高光增强（边框变得更亮）

```css
.glass-panel-hover:hover {
    background-color: rgba(255, 255, 255, 0.65);
    border-color: rgba(255, 255, 255, 0.8);
    box-shadow: 0 16px 48px 0 rgba(31, 38, 135, 0.12), inset 0 1px 1px 0 rgba(255, 255, 255, 0.9);
    transform: translateY(-4px);
    transition: all 0.3s ease;
}
```

---

## 4. 组件规范 (Component Specs)

### 4.1 按钮 (Buttons)

系统内只保留两种主要按钮风格。

**主动作按钮 (Primary CTA)**:
用于注册、创建活动等极重要操作。不再使用纯黑设，而是使用品牌色渐变，辅以色彩发光。
```css
.primary-btn {
    background: linear-gradient(135deg, #6366F1 0%, #4F46E5 100%);
    color: white;
    /* 彩色弥散阴影 */
    box-shadow: 0 10px 25px -5px rgba(99, 102, 241, 0.5); 
    border: 1px solid rgba(255, 255, 255, 0.2);
}
.primary-btn:hover {
    transform: translateY(-2px);
    box-shadow: 0 15px 35px -5px rgba(99, 102, 241, 0.6);
    background: linear-gradient(135deg, #818cf8 0%, #4F46E5 100%);
}
```

**玻璃次级按钮 (Glass Button)**:
用于侧边栏导航、Tab 切换、取消等次要操作。
```css
.glass-btn {
    background: linear-gradient(135deg, rgba(255,255,255,0.6) 0%, rgba(255,255,255,0.2) 100%);
    backdrop-filter: blur(10px);
    border: 1px solid rgba(255,255,255,0.8);
    color: #3730A3;
}
.glass-btn:hover {
    background: linear-gradient(135deg, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0.4) 100%);
    color: #312E81;
}
```

### 4.2 图像与大图卡片 (Images & Covers)

*   在包含大图（如 Event Banner）的容器中，**绝不直角**。图片边角应该继承父容器的大圆角 (eg. `rounded-2xl`)。
*   悬停卡片时，图片自身应该包含极具张力的缓慢放大动画：
    `transform group-hover:scale-105 transition-transform duration-700`
*   悬浮在图片上方的标签 (Tags)，也应当使用一层厚重的磨砂玻璃包裹，以确保在任何背景图下都能清晰阅读（`bg-white/20 backdrop-blur-md`）。

---

## 5. 背景与环境流体动效 (Background Aurora Blobs)

背景是 Glassmorphism 设计的最核心地基。玻璃容器之所以漂亮，是因为底层有了交错变幻的色彩。

**实现机制：**
1. 设置一组位于最底层的 `absolute` 圆形 `div`，尺寸设定为极大的宽/高（例如 `w-[600px] h-[600px]`）。
2. 使用 `mix-blend-multiply` 和 `filter blur-[100px]` 使其边缘完全消融。
3. 应用 CSS `@keyframes` 制作非线性位移动画，使得色块互相交叉混合：

```css
@keyframes blob {
  0% { transform: translate(0px, 0px) scale(1); }
  33% { transform: translate(40px, -60px) scale(1.1); }
  66% { transform: translate(-30px, 30px) scale(0.95); }
  100% { transform: translate(0px, 0px) scale(1); }
}
```

- **推荐配色组合**：粉紫色 (`bg-purple-300`) + 亮粉色 (`bg-pink-300`) + 靛蓝色 (`bg-indigo-300`) + 天蓝色 (`bg-sky-300`)。
- **性能提示**：这些色块应用 `pointer-events-none` 放在一个单独拥有 `fixed inset-0 z-0` 的底层容器中，避免影响 DOM 中的真实交互事件。

---

## 6. 实施与重构步骤

### 步骤一：全局清理
将现有的单色变量 (如纯黑 `--primary`，深灰色文本) 替换为偏暖、偏蓝调的极光变量谱系。移除所有扁平、硬挺边框（`border-gray-200` 等），换为半透明纯白边框。

### 步骤二：引入新组件树
新建如 `.glass-panel` 等核心类，用于全局替换原有的 `<Card>` 组件样式。此配置可接入项目中已存在的 `shadcn/ui`（如有引入），只需将对应的 CSS Variable 重写：
```css
/* 修改原系统变量，使底层库能够兼容 */
:root {
  --background: #EEF2FF;
  --card: rgba(255, 255, 255, 0.4);
  --border: rgba(255, 255, 255, 0.4);
  --radius: 1.5rem;
}
```

### 步骤三：重构 Sidebar 与 Layout
将现存左侧 Sidebar 从原本硬生生粘在左侧（无间隙），改成一个**包裹形态的胶囊侧边栏 (Floating Glass Style)**。左右上下各留出空白 Padding（如 `p-6 sticky top-6`），突出整体的悬浮感。

### 步骤四：底层铺垫与细节抛光
在 Next.js 的全局 Layout 中，加入四个带有 `animate-blob` 效果的底色圆球。然后排查所有列表页、文章页的卡片层次感。补充各种鼠标悬停后的放大和内阴影增强互动。
