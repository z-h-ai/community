import { defineConfig, devices } from "@playwright/test";

// E2E_SKIP_WEB_SERVER=1：跳过托管 webServer，用外部自起实例（配合
// E2E_BASE_URL=<自起端口>）。多 worktree 并行时 8999 可能被其他域 agent
// 的 server 占用：reuseExistingServer 会静默复用他域代码的 server（测的
// 不是本域构建），探针异常时更是直接报启动失败——此时必须指向本
// worktree 自起实例（T-PUBLIC-E2E-S3-01）。
const E2E_BASE = process.env.E2E_BASE_URL ?? "http://localhost:8999";

export default defineConfig({
	testDir: "./tests",
	/* 自动重试 2 次 */
	retries: 2,
	use: {
		/* 核心设置：定义测试的基础 URL */
		baseURL: E2E_BASE,
		trace: "on-first-retry",
	},
	/* 运行测试前自动启动开发服务器 */
	webServer: process.env.E2E_SKIP_WEB_SERVER
		? undefined
		: {
				command: "pnpm run dev",
				url: E2E_BASE,
				reuseExistingServer: !process.env.CI,
				stdout: "ignore",
				stderr: "pipe",
			},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
});
