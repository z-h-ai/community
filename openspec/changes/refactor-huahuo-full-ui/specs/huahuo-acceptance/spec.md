## ADDED Requirements

### Requirement: 双视口独立验收
每页签收 SHALL 基于独立验收者（Q）在无头 Chromium 中的真实运行检查：桌面 1440px 与手机 390px 必测，关键断点两侧（900/901/1023/1024）按验收矩阵执行；检查面 SHALL 覆盖顶栏、主体、页尾、弹层、横向溢出与固定遮挡；构建成功、截图存在或施工者自测通过 SHALL NOT 单独作为签收证据。

#### Scenario: 独立复验
- **WHEN** 施工者报告批次完成
- **THEN** Q 在冻结指纹的版本上独立运行断言并出具报告
- **AND** 失败项退回原负责人修复后由 Q 复验

### Requirement: 验收证据可追溯
验收 SHALL 保存被测版本指纹、测试结果、双视口截图与失败 trace；报告字段遵循 qa/report-template.md；oracle 断言按 q-contract-v1.md 补齐场景/身份/检查面维度后 MUST 覆盖 P111–P114。

#### Scenario: 失败可复现
- **WHEN** 任一断言失败
- **THEN** 报告含复现命令、视口、身份、场景与 trace 文件路径

### Requirement: 共享壳变更使签收失效
任何共享文件（token/字体/顶栏/layout/demo reader）变更 SHALL 按失效规则（q-contract R1–R9）标记受影响页面旧签收过期，并由 Q 重新验收受影响面。

#### Scenario: 顶栏改版触发回归
- **WHEN** 顶栏组件在多批签收后被修改
- **THEN** 受影响页面的签收标记失效并在新版本上复验
