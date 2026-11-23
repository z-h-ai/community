import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

/**
 * T-SHELL-S3LIVE-01 · 双 driver 验收辅助配置：不对 webServer 接管。
 *
 * 根 playwright.config.ts 的 webServer 固定指向 :8999（pnpm run dev），用
 * 独立端口实例（如 :8985）跑本域 spec 时会再起一个 dev 进程，与外部实例
 * 争用 .next/dev 锁；本配置只复用外部已运行实例（E2E_BASE_URL 注入）。
 * 运行：
 *   E2E_BASE_URL=http://localhost:8985 pnpm exec playwright test \
 *     tests/s3-upload-public.e2e.spec.ts \
 *     --config=tests/playwright.standalone.config.ts --workers=1
 * driver 形态由实例进程 env 决定（UPLOAD_DRIVER + S3/NEXT_PUBLIC_* 注入）。
 */
export default defineConfig({
	testDir: path.dirname(__filename),
	retries: 0,
	use: {
		baseURL: process.env.E2E_BASE_URL ?? "http://localhost:8999",
	},
	projects: [
		{
			name: "chromium",
			use: { ...devices["Desktop Chrome"] },
		},
	],
});
