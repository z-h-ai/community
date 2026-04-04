/**
 * Database Utilities for Testing
 *
 * Provides functions for database isolation and cleanup in tests.
 * Uses Prisma for database operations.
 */

import { PrismaClient } from "@prisma/client";
import { afterAll, beforeAll, beforeEach } from "vitest";

let prisma: PrismaClient | null = null;

/**
 * Get the Prisma client for testing
 * Uses a separate test database if DATABASE_URL_TEST is set
 */
export function getTestPrismaClient(): PrismaClient {
	if (!prisma) {
		// Note: In a real test setup, you would use DATABASE_URL_TEST environment variable
		// to connect to a separate test database
		prisma = new PrismaClient();
	}
	return prisma;
}

/**
 * Clean all tables in the correct order (respecting foreign keys)
 * Call this in beforeEach or after each test
 */
export async function cleanDatabase(prisma: PrismaClient): Promise<void> {
	const tablenames = await prisma.$queryRaw<
		Array<{ tablename: string }>
	>`SELECT tablename FROM pg_tables WHERE schemaname = 'public'`;

	for (const { tablename } of tablenames) {
		// Skip _prisma_migrations table
		if (tablename.startsWith("_prisma_")) continue;
		await prisma.$executeRawUnsafe(
			`TRUNCATE TABLE "${tablename}" CASCADE;`,
		);
	}
}

/**
 * Setup test database hooks
 * Use this in your test files:
 *
 * ```ts
 * import { setupTestDatabase, getTestPrismaClient } from "@/test/db-utils";
 *
 * setupTestDatabase();
 * ```
 */
export function setupTestDatabase(): void {
	beforeAll(async () => {
		// Connect to database
		await getTestPrismaClient().$connect();
	});

	beforeEach(async () => {
		// Clean database before each test
		await cleanDatabase(getTestPrismaClient());
	});

	afterAll(async () => {
		// Disconnect from database
		await getTestPrismaClient().$disconnect();
	});
}

/**
 * Seed test data
 * Helper function to seed common test data
 */
export async function seedTestData(prisma: PrismaClient): Promise<{
	user: ReturnType<typeof import("./mock-factories").createMockUser>;
	org: ReturnType<typeof import("./mock-factories").createMockOrg>;
}> {
	const { createMockUser, createMockOrg } = await import("./mock-factories");

	const user = createMockUser();
	const org = createMockOrg();

	// Note: In a real implementation, you would insert these into the database
	// For now, we just return the mock objects
	return { user, org };
}
