import { defineConfig } from "vitest/config";
import path from "node:path";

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
