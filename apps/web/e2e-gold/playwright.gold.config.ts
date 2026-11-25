import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * P0 黄金主链专用：外挂已起 dev 服务（8999），本配置不接管 webServer。
 * 运行：
 *   E2E_BASE_URL=http://127.0.0.1:8999 pnpm exec playwright test e2e-gold/gold.spec.ts \
 *     --config=e2e-gold/playwright.gold.config.ts --workers=1
 */
export default defineConfig({
	testDir: path.dirname(__filename),
	retries: 0,
	workers: 1,
	timeout: 300000,
	use: {
		baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8999",
		navigationTimeout: 120000,
		actionTimeout: 20000,
		screenshot: "off",
		trace: "off",
	},
	projects: [
		{
			name: "gold-chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
});
