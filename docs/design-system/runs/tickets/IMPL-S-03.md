# 工单 IMPL-S-03 · 角色 S：根 layout 字体本地化（解锁离线 build）

| 字段 | 值 |
|---|---|
| 角色 | S（共享壳唯一所有者） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 起因 | QA-01：build FAIL 属环境限制——根 layout.tsx 引用 next/font/google，本环境 fonts.googleapis.com 不可达。基线既有依赖，阻塞后续每批 build 验证 |
| 类型 | 实现 + build 验证 |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 任务
1. 读 `apps/web/src/app/layout.tsx` 与 `packages/`（或 theme 所在处）的字体变量定义，识别：Inter、Space Grotesk（死负载——S-02 已核实仅 JetBrains Mono 被 `--font-mono` 活依赖）、JetBrains_Mono。
2. 移除 Inter/Space Grotesk 的 next/font/google 引用（死代码清理；先 rg 确认无其他消费方，有则登记不移除）。
3. JetBrains Mono 本地化：workspace 根已装 `@fontsource/jetbrains-mono`（woff/woff2 全量）。在合适入口 import 其 CSS（400/500/700 常规字重即可，按现有使用处字重确认），`--font-mono` 变量指向 `'JetBrains Mono'` 等价栈；移除 next/font/google 的 JetBrains_Mono 引用。
4. 验证：`pnpm build` 必须离线环境真实通过（这是本单的唯一存在目的）；`pnpm type-check` 通过；如 build 仍因其他网络资源失败，区分并逐项登记。
5. 不改 Manrope 相关（S-01 已本地化）；不动 qa/、页面、server。

## 文件白名单
- `apps/web/src/app/layout.tsx`（字体 import 部分）
- 字体变量定义所在文件（theme css/config，定位后仅字体相关行）
- 禁改：其他一切

## 交付
build 完整通过输出（首尾行）、type-check 结论、改动文件清单、移除的引用清单。最终返回纯文本摘要。
