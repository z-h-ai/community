/**
 * Typed failures for the demo layer.
 *
 * Demo errors are deterministic and machine-readable so pages can distinguish
 * "not found" (404 UI), "read failure" (error boundary + retry) and
 * "demo mode disabled" (404) — the five empty states from
 * docs/design-system/architecture/README.md.
 */

export const DEMO_ERROR_CODES = {
	/** `DEMO_JSON` is unset — demo layer is off, callers must use real adapters. */
	DISABLED: "DEMO_DISABLED",
	/** Scene file unreadable, invalid JSON, or structurally broken. */
	READ_FAIL: "DEMO_READ_FAIL",
	/** Scene declares `readFail: true` (or `DEMO_READ_FAIL=1` forces it). */
	FAULT_INJECTED: "DEMO_READ_FAIL",
	/** Entity referenced by an id that does not exist in the scene. */
	NOT_FOUND: "DEMO_NOT_FOUND",
	/** `DEMO_USER` does not match any fixture user. */
	IDENTITY_NOT_FOUND: "DEMO_IDENTITY_NOT_FOUND",
} as const;

export type DemoErrorCode =
	(typeof DEMO_ERROR_CODES)[keyof typeof DEMO_ERROR_CODES];

export class DemoSceneError extends Error {
	readonly code: DemoErrorCode;
	readonly path: string | null;

	constructor(code: DemoErrorCode, message: string, path?: string | null) {
		super(message);
		this.name = "DemoSceneError";
		this.code = code;
		this.path = path ?? null;
	}
}

export class DemoNotFoundError extends Error {
	readonly code: DemoErrorCode;
	readonly entityId: string;
	readonly entityType: "event" | "submission" | "project" | "series";

	constructor(
		entityType: "event" | "submission" | "project" | "series",
		entityId: string,
		reason: string,
	) {
		super(`${entityType} not found: ${entityId} (${reason})`);
		this.name = "DemoNotFoundError";
		this.code = DEMO_ERROR_CODES.NOT_FOUND;
		this.entityType = entityType;
		this.entityId = entityId;
	}
}
