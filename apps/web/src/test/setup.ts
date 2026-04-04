/**
 * Vitest Global Setup
 *
 * This file runs before all tests and sets up:
 * - Test environment variables
 * - Global mocks
 * - Database connection (if needed)
 */

import { beforeAll, afterAll, afterEach, vi } from "vitest";

// Set test environment
(process.env as { NODE_ENV: string }).NODE_ENV = "test";

// Mock console in tests (optional, uncomment if needed)
// global.console = {
//   ...console,
//   log: vi.fn(),
//   debug: vi.fn(),
//   info: vi.fn(),
//   warn: vi.fn(),
//   error: vi.fn(),
// };

// Global beforeAll hook
beforeAll(async () => {
	// Setup tasks that run once before all tests
	// e.g., database connection, seed data
});

// Global afterAll hook
afterAll(async () => {
	// Cleanup tasks that run once after all tests
	// e.g., database disconnection
});

// Global afterEach hook - cleanup after each test
afterEach(async () => {
	// Reset all mocks after each test
	vi.clearAllMocks();
});

// Export utilities for use in tests
export { vi };
