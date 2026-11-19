# 已配置路径
施工仓库 C_ROOT（文档中的 C）固定为 /Users/haizhao/project/haizhao/workCtree。
花火 HH_REF 固定为 /Users/haizhao/project/haizhao/huahuo-site。
执行包固定为 /Users/haizhao/project/haizhao/community-workCtree-v7。
执行器按根 PREPARE_WORKSPACE.md 检查现场，再执行适用的 Git 与文件操作建立或复用 workCtree。

# 项目意图及范围
以 community 源码为主重排 110 个 Next 页面入口，借用花火的版式与组件组合。保留 community 品牌名称、语义、路由、身份、数据可见性和操作。建立确定性的 community fixture；full、empty、partial、error、受限身份均可验证。首条垂直链覆盖 P070 首页、P088 活动列表、P081 场次、P086 本场投稿列表、P084 投稿详情。真实浏览，写动作另列。
 
C_ROOT 已配置为 /Users/haizhao/project/haizhao/workCtree，HH_REF 已配置为 /Users/haizhao/project/haizhao/huahuo-site。主 Agent 在该仓库读取基线、现场改动和提案状态。C 记录 SHA，花火记录 zip 哈希。所有施工和证据限定到 C 或以 C 基线派生的任务 worktree；A/B 保持现场。无头浏览器对照用两个本地服务。此包交付时为规划状态。


v5：全站顶栏和完整花火视觉；加入12个layout、2个error、2个not-found的责任与验收。品牌名称使用community，字体/色彩/组件规范以rules/full-style.md为准。七栏目仅示例，全部110入口包括详情与后台均迁移。


v6：SOURCE_ROOT=/Users/haizhao/project/haizhao/community；C_ROOT=/Users/haizhao/project/haizhao/workCtree。setup先记录源HEAD和未提交状态，再建立新工作树。规范与业务仅在workCtree安装/修改。执行顺序、人数与批准条件分别见goal.md、team.md、openspec-flow.md。
