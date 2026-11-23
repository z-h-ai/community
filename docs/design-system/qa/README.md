# 独立验收 · QA Agent 操作卡
仅当领取 QA 任务时加载本页和本批页卡。读入被测提交 SHA、页 ID、用户身份、数据场景、适用设计规则及其版本、允许的适配差异、C 与 HH_REF。输入缺失先补证。输出 PASS / FAIL / BLOCKED 和证据目录。渲染 Agent 可运行检查，不能签发独立验收结果。QA 不编辑实现、演示读取层或花火原型。

## 三种独立预期
| 检查对象 | 预期来源 | 发生差异时 |
|---|---|---|
| 页面职责、移动重排、内容主次 | 花火原型的实际渲染、固定设计规则 ID。按照 ../rules/README.md 选取 FND/RWD 与相应 HOME/BRW/CTL/SPC 项 | 同类组件比几何和层级；不同文字、导航项、内容条数来自 community，不做整页精确像素比较 |
| 业务内容、路由归属、权限 | community 路由、原有守卫和独立样本期望。启动批 oracle.json 单独维护，用 eventId/projectId/submissionId 分别核对 | 演示读取错误交 Mock Agent，路由/DOM 错误交对应实现 Agent；变化必须关联业务决定 |
| 视觉回归 | QA/负责人已评审的 community 截图 + 相同 fixture、字体和状态 | 原型图作为设计参考，community 通过后才建立 own golden；基线记录 SHA。不得以重新生成基线消除失败 |

## 启动批验收
本目录脚本针对 P070 首页 → P081 活动 → P086 本场作品 → P084 投稿详情。另实点项目详情和返回。脚本断言相同墙布局、community 精选顺序、完整集合、父子 ID、主要内容及错配路径。其他页面按页卡增加场景；脚本通过只覆盖上述编号对应条款。

**前置合同**（实现前发给 UI/Mock Agent）。full 匿名游客，时钟 2026-11-17 12:00 +08:00。使用 mock Agent 适配过的 community 样本；测试不得将服务端查询临时改成浏览器注入。以下标识只加在实际可见控件/区域，不创建专供测试的替身：

| data-testid | 语义 |
|---|---|
| community-recent-event | 首页可见且可用的近期活动入口；若轮播需先切换，则由 QA 在协商后给脚本增加真实的切换步骤 |
| community-featured-submissions | 首页作品墙容器，五个直接子卡给 data-submission-id |
| community-event-submissions | 活动页可见“本场作品”入口，指向真实列表页 |
| community-event-gallery | 作品列表的真实区域，每条只标一个 data-submission-id 卡；卡内投稿链接有可理解的可访问名称 |
| community-origin-project / community-origin-event | 投稿详情上的真实项目/活动返回链接 |
| community-not-found | 错配或缺失投稿时面向用户显示的未找到状态；同时检查页面中无该投稿标题，不单以 HTTP 状态判定 Next 流式响应 |

**命令**。在独立 C 和可信的本地演示模式执行。静态站和 C 的浏览器都使用同一个本机 Chromium、中文字体、相同视口与时区。启动参考站前先核对 origin；本包没有可自动启动目标演示模式的约定。使用该批交接的真实启动命令和全新端口，避免读到 A/B 的服务。若安装环境没有 Chromium，记录缺失后在具备系统依赖的 CI runner 上复现。

    # 终端 1（HH_REF 必须含 index.html）
    python3 -m http.server 4173 --bind 127.0.0.1 --directory "$HH_REF"

    # 终端 2 启动部署自 C 的本地 community，并明确指定 fixture=full
    # 终端 3，使用 C 的项目依赖解析 @playwright/test，测试副本放 apps/web 内临时目录
    src="$C_ROOT/docs/design-system/qa"
    qa_run="$(mktemp -d "$C_ROOT/apps/web/.migration-qa.XXXXXX")"
    cp "$src/"*.cjs "$src/oracle.json" "$qa_run/"
    export REFERENCE_URL=http://127.0.0.1:4173/ COMMUNITY_URL=http://127.0.0.1:8999
    export QA_OUT="$(mktemp -d /tmp/community-qa.XXXXXX)"
    cd "$C_ROOT/apps/web"
    export DEMO_JSON="$C_ROOT/docs/design-system/data/community-demo.json"
    node "$qa_run/verify-fixture.cjs" "$DEMO_JSON"
    pnpm exec playwright install chromium
    pnpm exec playwright test --config "$qa_run/playwright.config.cjs" --list
    pnpm exec playwright test --config "$qa_run/playwright.config.cjs"

DEMO_JSON 指定该次 full 样本 JSON 的绝对路径。verify-fixture 只读取它，在内存故意改坏场次、排序和成员；三个负控全部被拒才成功。任一命令失败记录错误并停止签发相应通过状态。将 QA_OUT 复制到本批证据目录；不要把临时 runner 提交入产品。网页需能打开且输出实际结果才能报告视觉/浏览器通过。无图形桌面可下载 html/ 和 results/；用相同 Playwright 版本查看 HTML 报告和失败 trace。

## 每批独立检查清单
1. 按页卡抽样来源页，实际点击进入。须覆盖父级壳、主体、页尾；检验每条必需按钮的可见条件、可达目标和反馈。表单类覆盖提交/错误/撤销，管理类覆盖权限，静态文档类覆盖返回和找不到。模拟写操作仅在获批的隔离场景验证，不调用真实短信、支付、邮件、审批。
2. 数据场景独立切换：full、完全空、实体存在但子项空、筛选空、读取失败、无权限。场景由目标应用的服务端/客户端共同读取，重新启动或使用真实的本地场景开关；不得在浏览器手删 DOM 冒充空态。渲染后再等待 1 次后台刷新验证无过期缓存或跨身份数据。
3. 投票权限单列。阅读投稿详情 page.tsx 和 SubmissionDetail 的显示分支，设置 showVotesOnGallery=false 与投票开放两个场景；按该页既有规则检查准确票数/最终排名及 HTML 中是否泄漏受限值，记录业务接口暴露差异。data.demoScore 是演示排序字段，不能直接变成公开票数。启动批脚本未实现这些额外场景，需为具体场景补检查。
4. 视觉对照用 1440/390，作品墙补 900/901。等待字体和首屏媒体加载，记录无法解码的资源并检查实际海报/回退，验证横向溢出、固定底栏遮挡、焦点。初版脚本包含首页双站截图和几何断言；其他对等页面要追加花火对应帧/分区截图。无参考等价页面（后台等）按设计规则和 community 行为验收。
5. 失败记录必须指明预期、实测、定位、负责角色；修复后重跑失败编号及被共享文件波及的页面。同一人兼任多角色时另起独立上下文读取已冻结预期签发验收，明确这是会话隔离而非权限隔离。目标变化走协调者批准并升版本，旧失败证据保留。
6. 一页一条结论，不能凭抽样通过给整个域记 PASS。110 页覆盖率与启动批 smoke 通过率分别计数。测试脚本自身的语法或 --list 检查仅属工具检查，不能计入页面通过。

## 报告样式
复制 [report-template.md](report-template.md)。角色交接仅发批次、页 ID、失败编号、证据相对路径、需修复文件线索及下一步。涉及确定性静态预期时记录 oracle.json SHA256；不接受口头“看起来通过”。
