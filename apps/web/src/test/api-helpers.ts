/**
 * API Testing Helpers
 *
 * Provides utilities for testing Hono API routes.
 */

import type { Context, HonoRequest } from "hono";

/**
 * Create a mock Hono context for testing
 */
export function createMockContext(
	overrides: Partial<Context> = {},
): Partial<Context> {
	const store = new Map<string, unknown>();

	return {
		req: {} as HonoRequest,
		res: {
			status: 200,
			headers: new Headers(),
			body: null,
		},
		env: {},
		var: {},
		header: () => undefined,
		set: (key: string, value: unknown) => {
			store.set(key, value);
		},
		get: (key: string) => store.get(key),
		json: (data: unknown, status = 200) => {
			return new Response(JSON.stringify(data), {
				status,
				headers: { "Content-Type": "application/json" },
			});
		},
		text: (data: string, status = 200) => {
			return new Response(data, { status });
		},
		...overrides,
	} as Partial<Context>;
}

/**
 * Create a mock authenticated context with session and user
 */
export function createMockAuthContext(
	user: { id: string; role?: string },
	overrides: Partial<Context> = {},
): Partial<Context> {
	return createMockContext({
		get: (key: string) => {
			if (key === "user") return user;
			if (key === "session") return { userId: user.id };
			return undefined;
		},
		...overrides,
	});
}

/**
 * Mock fetch function for testing API routes
 */
export function createMockFetch(
	baseUrl = "http://localhost:3000",
): (
	input: string | Request,
	init?: globalThis.RequestInit,
) => Promise<Response> {
	return async (input: string | Request, init?: globalThis.RequestInit) => {
		const url = typeof input === "string" ? input : input.url;
		const fullUrl = url.startsWith("http") ? url : `${baseUrl}${url}`;

		// Create a minimal mock response
		return new Response(JSON.stringify({ mock: true }), {
			status: 200,
			headers: { "Content-Type": "application/json" },
		});
	};
}

/**
 * Wait for condition to be true
 * Useful for testing async operations
 */
export async function waitFor(
	condition: () => boolean | Promise<boolean>,
	timeout = 5000,
	interval = 100,
): Promise<void> {
	const start = Date.now();

	while (Date.now() - start < timeout) {
		if (await condition()) {
			return;
		}
		await new Promise((resolve) => setTimeout(resolve, interval));
	}

	throw new Error(`Timeout waiting for condition after ${timeout}ms`);
}

/**
 * Assert that an error has a specific code
 */
export function assertErrorCode(error: unknown, code: string): void {
	if (!error || typeof error !== "object") {
		throw new Error(`Expected error object, got ${typeof error}`);
	}

	const errorObj = error as Record<string, unknown>;
	if (errorObj.code !== code) {
		throw new Error(
			`Expected error code "${code}", got "${String(errorObj.code)}"`,
		);
	}
}
