# 工单生命周期与并发边界
主 Agent 管工单、文件所有权和验收状态。子 Agent 只能提交交接记录。每单一份 JSON 或 Markdown，建议置于 C 的 docs/design-system/runs/<run>/tickets/<id>/；预期和截图记录哈希或提交号。让工具支持的 agent 直接并行。若 GLM 宿主只支持单会话，按同一工单逐角色启动新会话，交接相同，QA 使用干净上下文。
 
工单必填：ID、角色、page IDs、工作路径/基线、依赖、已冻结契约和规则 ID、必读文件、允许写的确切路径、只读参照、场景/身份、待验证动作、证据清单、负责人、状态、下一步。一个文件不能分租到两个并发写单；全局 layout、token、共享控件、数据适配、测试基线分别由单一所有者维护。精确文件有交集时拆单或串行。只读 QA 可与不同切片并行，签收只认集成后的同一 commit。
 
状态：planned → ready → implementing → review → accepted。失败从 review 回 implementing，保留失败证据；环境未就绪登记 blocked、原因和解阻步骤。恢复时核对工单中的 commit/hash 和实际工作树；若基线/契约/规则变化，标 stale，回到 ready 重新核对。工作树跨分支时只在集成者合并之处给最终签收。不能靠暂停前的口头“好了”续跑。
 
**第一波调度实例**（先完成 architecture，再开以下单）：
 
| 岗位/工作单 | 页号与职责 | 分开写的对象 | 开始条件 |
|---|---|---|---|
| M-EVENT | P070/088/081/086/084 共用一套 event、project、submission、member 与 scenario | demo fixture、reader 及分配给本单的数据入口；page.tsx 混有视图时由 UI owner 调用已交付适配层 | 已核对 SSR/CSR/权限，作用域固定 |
| M-ORG | 下一波组织、成员与身份场景 | 组织、会话适配；跨域 user ID 复用冻结表 | 身份和角色契约就绪 |
| S-SHELL | 公共壳、主题、响应式导航、共享按钮 | layout、共享组件及样式白名单 | 作用域、旧 sidebar 例外获批 |
| R-DISCOVER | P070 / 与 P088 /events，重组首页/列表及近期活动入口 | 首页、活动列表模块的专属文件 | M-EVENT 和公共壳接口已冻结 |
| R-EVENT | P081 /events/[eventId] 与 P086 .../submissions，提供本场作品入口与列表 | 活动详情模块和 Gallery；不能改 M-EVENT 的数据契约 | 同上 |
| R-SUB | P084 .../submissions/[submissionId]，作品归属与返回场次 | 投稿详情模块与该入口 | 同上 |
| Q-FLOW | 独立验证上述五页、三个渲染单 | tests、报告和证据目录；不改实现或 fixture | 预期先冻结，集成提交后运行 |
 
人数固定按 team.md：1主+7子角色、分阶段调度；R-DISCOVER由R1承担，R-EVENT与R-SUB由R2顺序承担，M-ORG为M后续域工单。此前表中的单号是任务，不是额外常驻Agent。

交接最小格式：单号 | 基线/集成 SHA | 实际动过的文件 | 完成的动作/失败项 | 实测证据路径 | 下一步 | 新发现依赖。每次切换角色、开始新页面或测试失败时更新。

**可执行派单**：在 C 根运行以下命令生成单页计划。脚本默认仅由主 Agent 串行调用，防止已开工单对同一文件重复授权；新文件和带方括号的 Next.js 路径必须逐个加引号。脚本的检查不替代系统访问控制。主 Agent 通过 diff 审查实际写入，修改工单状态。角色只能在工单列出的适用规则与授权文件内工作。

    python3 docs/design-system/scripts/ticket.py issue M-FIRST --role mock --pages P081 P086 P084 --baseline "$(git rev-parse HEAD)" --write apps/web/src/features/community-demo/submissions-reader.ts --action "核对投稿详情 API DTO；实现 full/empty/错配 reader" --scenario full,empty,wrong-parent
    python3 docs/design-system/scripts/ticket.py resume M-FIRST
    python3 docs/design-system/scripts/ticket.py list

渲染和 QA 用同样命令，换 role、write、action，并用多个 --rule 传入对应规则文件中的精确 ID；--after 指向依赖的工单与已签契约。工单记录 required_reads 和 sha256。恢复时比较哈希，若已改变，确认受影响的期望和依赖。冻结后的 QA 预期、evidence 文件归 QA 管理。
