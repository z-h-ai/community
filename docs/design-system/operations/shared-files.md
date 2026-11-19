# 全站共享壳及状态页专项工单

全局导航S-TOP负责共享顶栏和迁移原侧栏调用；主题S-TOKEN负责字体与语义变量。每个共享文件仅一个写者，页面Agent提交依赖请求。

- `apps/web/src/app/(app)/auth/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(app)/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(account)/admin/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(account)/events/[eventId]/submissions/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(account)/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(account)/orgs/(without-organization-slug)/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(account)/orgs/[slug]/settings/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(account)/settings/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(docs)/docs/[[...path]]/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(public)/error.tsx`：统一状态组件、错误反馈/重试或返回、键盘焦点；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(public)/events/[eventId]/error.tsx`：统一状态组件、错误反馈/重试或返回、键盘焦点；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(public)/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(public)/not-found.tsx`：统一状态组件、错误反馈/重试或返回、键盘焦点；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/(public)/u/[username]/not-found.tsx`：统一状态组件、错误反馈/重试或返回、键盘焦点；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/(main)/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。

- `apps/web/src/app/layout.tsx`：壳结构/权限上下文/原sidebar占位/导航重复检查；逐一报告改动或职责适配依据，保持该父级下所有子路由可达。