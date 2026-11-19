# 工单 FIX-R2-03 · 角色 R2：修复 D1（P004/P003 错误态输入框视觉不生效）

| 字段 | 值 |
|---|---|
| 角色 | R2（QA-04 退回原域负责人） |
| 工作目录 | /Users/haizhao/project/haizhao/workCtree |
| 缺陷来源 | runs/qa/qa-04-report.md 缺陷 D1 节（证据 shots/qa-04/P004/P004-full-GUEST-1440-error-blur-state.png） |
| 类型 | 聚焦缺陷修复（共享件，本单授权唯一写者） |
| 状态 | PENDING → IN_PROGRESS → DONE |

## 根因（QA-04 已定位）
`aria-invalid` 经 Radix Slot 落在 `<FormControl>` 内的 `div.relative` 包装层上，`<Input>` 元素本体恒为 null，共享件 Input 的 `aria-invalid:*` Tailwind 变体永不激活；失焦后 P004（email+password）与 P003（email）输入框边/底色回退 line/hh-bg。对照组 P006/P008 实测正确（边 rgb(217,119,87)、底 rgb(251,239,233)）。

## 白名单（唯一写者授权）
- packages/ui/src/ui/form.tsx（仅当修复需要）
- packages/ui/src/ui/input.tsx
- apps/web/src/modules/account/auth/components/huahuo-form.tsx（仅当修复需要）
- P004：apps/web/src/app/(app)/auth/login/email/ 及其引用的页内表单组件
- P003：apps/web/src/app/(app)/auth/forgot-password/ 及其引用的页内表单组件
- 新增/修改的单测：相应 __tests__/

**禁止改动**：P006/P008 页面文件（QA-04 对照组已 PASS，只能经共享件修复间接受益，不许直接改）；auth 其他页文件；TopBar/TabBar/globals.css。

## 修复要求
1. 选最小改动方案使 invalid 态视觉真正落到 `<input>` 元素（候选：FormControl 剥离 aria-invalid 改经 field context 直传 Input；Input 内接 useFormField 读 invalid 加 data-invalid；或等效方案）——按仓库实际结构决定，交付时说明选择依据。
2. 改 packages/ui 前必须 grep 全仓 Input/FormControl 消费方（`grep -rn "from.*ui/form\|from.*ui/input" apps packages`），评估 aria-invalid 行为变化影响面，交付时报告消费方清单与结论。
3. 修复不得改变非 invalid 态的任何视觉（正常态边框/背景/尺寸零变化），不得引入红色（#ef4444 系）——错误态值仍按值表：边 #D97757、底 #FBEFE9、文案 orange-d。

## 自验（真实运行，不以代码审查替代）
1. dev server 真实起服：P004 直接点提交→失焦，错误态输入框边/底色与错误文案截图（1440×900 与 390×844 双视口）；P003 同样流程。
2. 对照组回归：P006、P008 错误态截图确认仍正确（无回归）。
3. 正常态对照截图：修复前后输入框正常态视觉一致（可只截修复后，说明与值表一致）。
4. pnpm type-check 与 lint 真实运行 exit 0。
5. 证据入 runs/qa/shots/fix-r2-03/。

## 边界
- 无 DATABASE_URL：服务端提交路径照旧登记，不验。
- 交付后由 QA-05 聚焦复验，本单自测不构成签收证据。

## 资源收尾
dev server 用完即停，复查端口消失，证据写进交付报告。

## 最终返回
纯文本：根因确认与修法选择依据、消费方影响面清单、P004/P003 错误态双视口截图路径、P006/P008 回归对照、type-check/lint 真实结果、改动文件清单（核对白名单）、资源收尾确认。
