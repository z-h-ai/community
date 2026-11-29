import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// Test environment
		environment: "node",

		// Global test setup
		globals: true,

		// Test file patterns
		include: [
			"src/**/__tests__/**/*.test.ts",
			"src/**/__tests__/**/*.test.tsx",
		],

		// Exclude patterns
		exclude: ["node_modules", "tests/e2e/**"],

		// Coverage configuration
		coverage: {
			provider: "v8",
			reporter: ["text", "json", "html", "lcov"],
			reportsDirectory: "./coverage",
			// Target 80%+ coverage for core routers
			thresholds: {
				lines: 80,
				functions: 80,
				branches: 70,
				statements: 80,
			},
			// Include core server routes
			include: [
				"src/server/routes/**/*.ts",
				"src/features/**/server/**/*.ts",
			],
			// Exclude test files and type definitions
			exclude: ["**/__tests__/**", "**/*.d.ts", "**/types.ts"],
		},

		// Test timeout
		testTimeout: 30000,
		hookTimeout: 30000,

		// Parallel execution (Vitest 4 style - poolOptions moved to top level)
		pool: "threads",
		minWorkers: 1,
		maxWorkers: 4,

		// Setup files
		setupFiles: ["./src/test/setup.ts"],

		// Path aliases (matching tsconfig)
		alias: {
			"@": path.resolve(__dirname, "./src"),
			// TEAM-QR-01 安全跟进：补齐 tsconfig paths 里的两个模块别名。jsdom 环境
			// 走 Vite web 转换（含 import analysis），组件里的 @account/* 与 @shared/*
			// 裸导入在转换期即报 Failed to resolve import，vi.mock factory 来不及拦截
			//（node 环境走 SSR 转换，此前一直靠裸说明符替身绕过）。
			"@account": path.resolve(__dirname, "./src/modules/account"),
			"@shared": path.resolve(__dirname, "./src/modules/shared"),
			"@community/config": path.resolve(
				__dirname,
				"../../packages/config/src",
			),
			"@community/lib-client": path.resolve(
				__dirname,
				"../../packages/lib-client/src",
			),
			"@community/lib-server": path.resolve(
				__dirname,
				"../../packages/lib-server/src",
			),
			"@community/lib-shared": path.resolve(
				__dirname,
				"../../packages/lib-shared/src",
			),
			"@community/ui": path.resolve(__dirname, "../../packages/ui/src"),
		},
	},
});
