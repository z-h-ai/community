/**
 * Authentication Testing Helpers
 *
 * Provides utilities for mocking authentication in tests.
 */

import { vi } from "vitest";
import type { User, Session } from "@prisma/client";

/**
 * Mock session object
 */
export interface MockSession {
	userId: string;
	sessionToken: string;
	expiresAt: Date;
}

/**
 * Create a mock session
 */
export function createMockSession(
	userId: string,
	overrides: Partial<MockSession> = {},
): MockSession {
	return {
		userId,
		sessionToken: `mock-token-${Date.now()}`,
		expiresAt: new Date(Date.now() + 86400000), // 24 hours from now
		...overrides,
	};
}

/**
 * Mock auth middleware options
 */
export interface MockAuthOptions {
	user?: Partial<User> | null;
	session?: Partial<Session> | null;
	shouldFail?: boolean;
}

/**
 * Create a mock auth middleware function
 * Use this to simulate authentication in API route tests
 */
export function createMockAuth(options: MockAuthOptions = {}) {
	return vi.fn(async (c: any, next: () => Promise<void>) => {
		if (options.shouldFail) {
			return c.json({ error: "Unauthorized" }, 401);
		}

		if (options.user) {
			c.set("user", options.user);
		}
		if (options.session) {
			c.set("session", options.session);
		}

		await next();
	});
}

/**
 * Create a mock unauthenticated context
 * Simulates a request without authentication
 */
export function createUnauthenticatedMockAuth() {
	return createMockAuth({
		shouldFail: true,
	});
}

/**
 * Create a mock authenticated context
 * Simulates a request with a valid authenticated user
 */
export function createAuthenticatedMockAuth(user: Partial<User>) {
	return createMockAuth({
		user,
		session: createMockSession(user.id || "test-user"),
	});
}

/**
 * Create a mock admin context
 * Simulates a request with admin privileges
 */
export function createAdminMockAuth(adminUser?: Partial<User>) {
	const admin = {
		id: "admin-1",
		email: "admin@test.com",
		role: "ADMIN",
		...adminUser,
	};

	return createAuthenticatedMockAuth(admin as User);
}

/**
 * Create a mock super admin context
 * Simulates a request with super admin privileges
 */
export function createSuperAdminMockAuth(superAdminUser?: Partial<User>) {
	const superAdmin = {
		id: "super-admin-1",
		email: "superadmin@test.com",
		role: "SUPER_ADMIN",
		...superAdminUser,
	};

	return createAuthenticatedMockAuth(superAdmin as User);
}

/**
 * Test permission matrix helper
 * Use this to test role-based access control
 */
export async function testPermissionMatrix<T>(
	testFn: (role: string) => Promise<T>,
	roles: { role: string; shouldSucceed: boolean }[],
): Promise<{ role: string; result: T | Error; succeeded: boolean }[]> {
	const results: { role: string; result: T | Error; succeeded: boolean }[] =
		[];

	for (const { role, shouldSucceed } of roles) {
		try {
			const result = await testFn(role);
			results.push({ role, result, succeeded: true });
		} catch (error) {
			results.push({ role, result: error as Error, succeeded: false });
		}

		// Verify expected behavior
		const lastResult = results[results.length - 1];
		if (lastResult.succeeded !== shouldSucceed) {
			console.warn(
				`Role "${role}" ${lastResult.succeeded ? "succeeded" : "failed"}, expected ${shouldSucceed ? "success" : "failure"}`,
			);
		}
	}

	return results;
}
