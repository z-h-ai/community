# 工单 FIX-R1-03 · 角色 R1：修复 F-NEW-1 /events 日期水合不一致

| 字段 | 值 |
|---|---|
| 角色 | R1 |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 来源 | QA-03 新发现 F-NEW-1（中低）：`format-event-date.ts` 未固定时区，server(PST) vs client(+08:00) 对同一日期渲染差一天，SSR/CSR 水合不一致；FIX-R1-02 的 SSR 投影暴露了它（水合后显示正确，断言不受影响） |
| 级别 | 中低（水合一致性问题，DATA/ISOLATE 编号相关） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 任务
1. 定位 `format-event-date.ts`（HEAD 既有文件）及其全部调用方（rg 确认影响面，含 P070 load-home-data 的 SSR 投影是否消费）。
2. 修复：日期格式化固定时区策略（与 contracts/场景 now 口径一致——读 docs/design-system/data/contracts.md 与 demo fixture 的 now 字段约定后定方案），确保 server/client 同输入同输出；不改变面向用户的展示语义（同一时区下显示不变）。
3. 自验：模拟 server 时区（TZ=America/Los_Angeles）与 client 时区（TZ=Asia/Shanghai）下，同一 demo 数据的格式化输出字符串完全一致（node 脚本断言即可）；/events 与 P070 双态冒烟截图对比水合前后日期一致。
4. type-check + lint 0 错误。

## 白名单
`format-event-date.ts` 及其测试（如无测试可新增一个）；如 SSR 投影侧需要传 now/locale 参数，仅限 R1 白名单内的消费点（P070/P088 文件）；其他页面消费方只登记不代改。

## 交付
修复说明（时区策略）、双时区断言输出、影响面清单（其他调用方）、type-check/lint 结果。最终返回纯文本摘要。
