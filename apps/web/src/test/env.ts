/**
 * Test Environment Configuration
 *
 * This module provides test-specific environment configuration.
 * It supports a separate test database for isolation.
 */

declare global {
	namespace NodeJS {
		interface ProcessEnv {
			NODE_ENV: "test" | "development" | "production";
			DATABASE_URL: string;
			DATABASE_URL_TEST?: string;
		}
	}
}

/**
 * Get the test database URL
 * Falls back to DATABASE_URL if DATABASE_URL_TEST is not set
 */
export function getTestDatabaseUrl(): string {
	return process.env.DATABASE_URL_TEST || process.env.DATABASE_URL;
}

/**
 * Check if we're using a separate test database
 */
export function isUsingSeparateTestDatabase(): boolean {
	return Boolean(process.env.DATABASE_URL_TEST);
}
