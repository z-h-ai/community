# 花火完整视觉输入与取值表
**唯一源码依据**：reference/huahuo 包含原 HTML、style.css、app.js、event.js、字体与图片。reference/manifest.json 锁定每个文件。用户给定 HH_REF 可替代内置目录，须比对版本。此目录只读，不直接注入 React 或连接其 localStorage 身份。
 
| 项 | 源选择器 | 基准值 |
|---|---|---|
| 画布/文字/强调 | :root | bg #FAFAF8；surface #FFF；ink #141413；paper #F0EEE6；orange #D97757；orange-d #B95E40；muted #71706B；fill #F4F3EF；line rgba(20,20,19,.08) |
| 字体 | @font-face、--en、--cn、body | 本地 Manrope 200–800；中文 PingFang SC/Noto Sans SC/Source Han Sans SC/Microsoft YaHei；正文15px、1.6行高 |
| 文字层级 | h1/h2/h3、hero-title、kicker | 30/800/1.2；22/800/1.3；16/700/1.4；hero clamp(32px,4.2vw,48px)/800/1.15；kicker12px/700/.14em |
| 页头区标题 | .page-head、.sec-title | 页头下24px，副文14px上6px；区块上52px/下18px、gap16px、标题20px；移动上36px |
| 顶部导航 | .topbar、.topbar .in、nav a | sticky、高68px、内宽1120px、左右32px；项高36px、左右14px、圆角10px、14px/600；≤900px高56px、左右16px |
| 正文 | .main、.page | 上36px、左右32px，max1040px居中；移动左右16px、正文上12px |
| 标准/作品卡 | .card、.work、.work .body | 1px line；标准24px圆角/内距；作品20px圆角、body内距14px16px16px、gap6px、说明13px两行；长文不截断主内容 |
| 网格/详情 | .grid、.cols、.wd | gap16px；详情 minmax(0,1fr)+320px、gap20px；≤900px单列 |
| 按钮 | .btn、btn-sm、disabled、active | 高40px、横18px、圆角999px、14px/600、gap6px；small32px/横14px/13px；disabled opacity .4；active scale .97 |
| 胶囊/标签/头像 | .pill、.tag、.avatar | pill32px/横14px/13px；tag24px/横10px/12px；avatar36px，小26、大72px |
| 输入/焦点 | .input/.select/.textarea、:focus | 高44px、左右14px、圆角14px、1px line；焦点orange边与0 0 0 3px rgba(217,119,87,.15)；textarea读独立高度规则 |
| 弹层 | .modal、.box | 遮罩rgba(20,20,19,.35)、blur4；box max440px/max90vh、圆角24px、padding30px；移动底部sheet、26px20px32px |
| 媒体 | .cover、.wd .cover | 默认16/10、object-fit cover；详情封面圆角24px；作品主卡适用独立规则 |
| 动效/阴影 | :root、.btn-primary、.work:hover | shadow与shadow-lg读取原变量；按钮orange色阴影；hover lift按组件而非全局统一 |
| 轮播 | .carousel、.slide、HTML内联 | 桌面圆角28px、slide最小440px、内距48px、gap40px；移动最终最小470px（后置覆盖），28px22px70px；逐帧查局部字号 |
 
**级联规则**：源 style.css 内同名选择器存在多次定义；首页/活动 HTML 各有内联 style。例如移动 .slide 的520px被末尾470px覆盖。取值必须结合当前 page、viewport、state 的 computedStyle，不能只读第一次声明。标题、按钮、卡片、输入、导航、空态、模态、页脚及下级详情均需要样本截图。

**全站适配**：管理表格、编辑器、长文、工具和投影在花火无一一等价页面时，以统一 token/控件和对应职责作派生版型；记录该版型及其测量基准，不复用旧视觉了事。主 Agent 针对各类代表页先冻结结构/组件设计，再批量应用。

**顶栏容量**：保留社区全部去向；活动/作品/动态/任务/排行榜为主要浏览项，组织/关于/文档可用“更多”收纳以适配宽度。具体分组由导航 Agent 出具1440/1024/901/900/390布局，必须有可访问展开与单一当前项。栏目不丢失，图中左栏只是原有功能线索。
