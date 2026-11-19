# 唯一 Goal 与阶段状态
Goal：从已提交 community 基线建立 workCtree，以花火顶栏、版型及完整视觉规范迁移全站，使用 community 实体/路由/权限与可重复mock，按页获得独立证据。附件基线为110入口、12layout、2error、2not-found；开工重扫并记录差异，不把数字当作不可变事实。

证据依据：community 源码和运行行为确定“原来是什么”；用户最新需求确定“要改什么”；花火源码级联与 computedStyle 确定“怎样呈现”；冻结 DTO/fixture 与正反例确定“内容和权限是否正确”；QA 实际点击与截图确定“是否做成”。

状态由主 Agent 写入 runs/goal-status.md：阶段、基线SHA、change-id、提案批准证据、当前工单、被阻塞单、已签收页、下一动作、最新测试提交和证据。初始 PREPARING → AUDITING → PROPOSAL_READY → APPROVED → IMPLEMENTING ↔ VERIFYING → REVIEW_READY。READY 不表示部署完成。
 
- PREPARING：主Agent按PREPARE_WORKSPACE.md完成工作树准备与规范合并、工作目录校验、依赖和源文件指纹。
- AUDITING：派A审架构，派D抽象视觉，派Q独立形成验收合同，主Agent整合。
- PROPOSAL_READY：intend/spec/plan映射到OpenSpec并通过严格校验，附冲突和范围，等待真实批准。
- IMPLEMENTING：先M数据与S壳，再两个并行渲染单；每批2–6页。25批为规划分片，首轮可显式拆分，不重复派页。
- VERIFYING：Q在该批集成后版本独立重跑，失败退原施工者。共享文件变更使受影响签收失效。
- REVIEW_READY：逐页完成或明确未完成；全站未通过不能宣称完成。给用户URL、截图、测试和差异清单，后续合并/部署另按授权执行。
 
宿主若没有可用子Agent接口，输出已准备的独立会话任务给用户派发；阶段保持等待派单，不伪造并发/独立验收记录。能创建子Agent则必须实际创建。审批和代理能力缺失不阻碍已授权的只读分析。
