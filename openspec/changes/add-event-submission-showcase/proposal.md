# Change: 作品投屏模式与详情页 —— 作品链接入口、网页快照、大屏适配

## Why

线下路演和观众投票时，投屏模式会投到投影或大屏上给全场看，但现在有三个问题：

- **作品链接打不开。** 投屏模式和作品详情页都有「访问演示链接」按钮，但只在鼠标悬停媒体区时才出现。投影、触屏和全屏下等于没有，观众在手机上也点不出来。
- **看不到作品长什么样。** 页面只展示提交者手动上传的封面和附件，没有作品页面本身的画面。
- **大屏上版式不对。** 投屏页把 16:9 画面夹在上下两条控制栏之间，字号全是固定像素（标题 48px、亮点 18px，大量细体和 30%–50% 透明度的文字）。1080p 下画面只有 1600×900，2K/4K 屏上文字很小，远处观众看不清。

## What Changes

- **投屏页按 16:9 画布等比缩放**：以 1920×1080 为设计基准，16:9 屏幕铺满整屏，720p、2K、4K 版式完全一致；非 16:9 屏幕居中留边。
- **投屏页信息重排**：作品名、一句话介绍、队长/团队在最上方；媒体区固定 16:9；亮点最多 3 条、每条一行；二维码常驻放大到画面高度约三分之一。
- **主持人控件改为四角悬浮**并保持常显：活动标识、「仅展示已通过」、全屏、退出、进度、上一个/下一个。
- **翻页支持 PageUp/PageDown**（翻页笔），移除二维码折叠（Q 键）、二维码放大弹窗和复制链接按钮。
- **新增投屏页竖屏布局**：手机上媒体、标题、亮点在上，「为这个作品投票」和「打开作品页面」按钮在下。
- **作品链接入口常驻**：投屏页和详情页都在媒体区右上角常驻「打开作品页面」，点击封面/快照画面本身也可打开，视频不跳转；新标签页打开。
- **链接安全加固**：只放行 http/https，统一加 `rel="noreferrer noopener"`。
- **新增网页快照**：提交作品时可在浏览器里「一键截取页面快照」（调起浏览器的屏幕共享选择，只取一帧），不支持的环境用上传/拖拽/粘贴截图兜底；快照随提交保存，可重截或移除，组织者也可重截。
- **投屏页可切换媒体**：同时有封面、快照或视频时可一键切换，默认显示快照。详情页在没有视频、图片附件和封面时用快照兜底。
- **详情页大屏布局**：横向大屏铺满视口、媒体在左、信息在右可滚动，字号随屏幕宽度放大；手机上媒体移到最前，并提供「投屏模式」入口。

## Impact

- 受影响规格（均为新增，不改动现有需求）：
  - 新能力 `event-submission-showcase`：投屏模式大屏展示、链接入口、竖屏布局、翻页
  - 新能力 `event-submission-link-snapshot`：网页快照的截取、保存与展示
  - 现有能力 `event-submissions`：详情页链接入口、大屏布局与移动端顺序
  - 现有能力 `event-submission-media-preview`（投屏模式音频预览）不改需求，实现时须保留
- 受影响代码：
  - `apps/web/src/modules/public/events/submissions/SubmissionsSlideDeck.tsx`（重做布局）
  - `apps/web/src/modules/public/events/submissions/SubmissionDetail.tsx`、`types.ts`
  - `apps/web/src/app/(main)/(public)/events/[eventId]/submissions/slides/page.tsx`、`[submissionId]/page.tsx`
  - `apps/web/src/modules/account/events/components/submissions/EventSubmissionForm.tsx`、`EventSubmissionsManager.tsx`
  - `apps/web/src/server/routes/event-projects.ts`、`packages/lib-server/src/database/prisma/schema.prisma`（新增快照字段，需迁移）
  - `apps/web/src/features/event-submissions/types.ts`
- 数据库：`EventProjectSubmission` 新增快照字段，向后兼容，无需回填。
- 浏览器：依赖容器查询单位（Chrome 105、Safari 16、Firefox 110 起）和屏幕共享接口；不支持截取的环境自动降级为上传。
- 原型：`prototype/review.html`（评审台，可切换分辨率）与 `prototype/prototype.html`。
