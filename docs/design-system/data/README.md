# 数据任务入口
用途：模拟社区的真实实体和访问状态，让不同页面读取同一条记录。此目录是施工输入，接入目标应用的代码由执行阶段的数据 Agent 提交。

| 任务 | 必读 | 交付 |
|---|---|---|
| 任意页面需要数据 | 本页 + [领域派单与准入](domains.md) 中本域一行 | 确定实体负责人、状态、API或服务器读取、页面工单 |
| 活动/投稿链 | [源代码契约](contracts.md) + [种子](community-demo.json) | 在服务器、客户端重取及元数据层复用一个场景和 DTO |
| 控件缺失/无内容 | [动作契约](actions.md) | 判定展示、禁用、跳转、404 和写操作 |
| 交给渲染 Agent | 执行 python3 verify.py（任意 cwd） | 报告使用的场景、样本版本和未接入的运行边界 |

公共 fixture 是中性关系模型。其中的 demoScore 是模拟排序值。没有后端响应、认证凭据、真实投票记录或可直接上传的生产数据。全量场景直接读 JSON，空场景与身份等组合由本地显式 demo reader 派生。认证/邮件/支付等不得透传至真实服务。实施时每个领域单独拥有自己的 fixture 模块与适配代码；修改共享注册表、跨域 ID 或根布局由协调者串行整合。没有公开权限时不要下发隐藏字段。

**离线查看具体输入**。在本目录运行 `python3 scenes.py full`、`python3 scenes.py empty`、`python3 scenes.py partial`、`python3 scenes.py votes-hidden`、`python3 scenes.py submissions-disabled`，以标准输出得到相应 JSON，不修改基线文件。empty 代表此前未登录的空社区；测试已有账号但无内容须单独注入会话，勿把用户身份从公开列表逆推。运行 `python3 scenes.py full --sample-detail-dto` 查看 sub-map 公共详情投影样例。生产、私有字段、投票策略及所有非演示样本仍须通过应用的真实适配层。

**演示模式已接线（应用侧）**。`DEMO_JSON` 环境变量指向场景 JSON 即开启：reader 在 `apps/web/src/server/demo/`，端点在 `/api/demo/*`（关闭时返回 404），场景文件与开启/切换/重置方法见 `apps/web/fixtures/demo/README.md`；未设置 `DEMO_JSON` 时全部读取走真实适配层，行为零差异。本目录的 6 个应用侧场景文件含 `read-fail`（scenes.py 不生成），身份字段（`users[].role`、`memberships[].role`）已可表达组织管理员/站点管理员。
