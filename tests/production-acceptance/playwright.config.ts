import { defineConfig, devices } from "@playwright/test";

/**
 * 生产环境验收（部署门禁，MON-07）。
 *
 * 在部署 workflow 的「Poll build status DONE」之后运行：验证生产站点
 * 公开页面无客户端崩溃（含水合错误）、报名闸门链路正常渲染。
 * 失败 = 本次发布标红并推送飞书通知。
 *
 * 运行：cd tests/production-acceptance && npx playwright test
 * 目标站点可用 PROD_BASE_URL 覆盖（默认 https://h.z-h-ai.com）。
 */
export default defineConfig({
	testDir: ".",
	timeout: 60_000,
	retries: 1,
	use: {
		baseURL: process.env.PROD_BASE_URL || "https://h.z-h-ai.com",
		trace: "retain-on-failure",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
});
