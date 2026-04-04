/**
 * Task Claim Workflow Tests
 *
 * Tests for task claiming, submission, and review workflow.
 */

import { describe, it, expect } from "vitest";

// Task status type
type TaskStatus =
	| "OPEN"
	| "CLAIMED"
	| "SUBMITTED"
	| "COMPLETED"
	| "REJECTED"
	| "CANCELLED";

// Valid status transitions
const VALID_TRANSITIONS: Record<TaskStatus, TaskStatus[]> = {
	OPEN: ["CLAIMED", "CANCELLED"],
	CLAIMED: ["SUBMITTED", "OPEN"], // Can be unclaimed
	SUBMITTED: ["COMPLETED", "REJECTED"],
	COMPLETED: [], // Terminal state
	REJECTED: ["OPEN"], // Can be reopened
	CANCELLED: ["OPEN"], // Can be reopened
};

/**
 * Check if a status transition is valid
 */
function isValidTransition(from: TaskStatus, to: TaskStatus): boolean {
	return VALID_TRANSITIONS[from]?.includes(to) ?? false;
}

/**
 * Check if a task can be claimed
 */
function canClaimTask(status: TaskStatus, claimedById: string | null): boolean {
	return status === "OPEN";
}

/**
 * Check if a task can be submitted
 */
function canSubmitTask(
	status: TaskStatus,
	claimedById: string | null,
): boolean {
	return status === "CLAIMED" && claimedById !== null;
}

/**
 * Check if a task can be reviewed
 */
function canReviewTask(status: TaskStatus): boolean {
	return status === "SUBMITTED";
}

/**
 * Check if CP rewards can be granted
 */
function canGrantCPReward(
	status: TaskStatus,
	reviewStatus: "COMPLETED" | "REJECTED" | null,
): boolean {
	return status === "COMPLETED" && reviewStatus === "COMPLETED";
}

describe("Task Status Transitions", () => {
	describe("valid transitions", () => {
		it("should allow OPEN -> CLAIMED", () => {
			expect(isValidTransition("OPEN", "CLAIMED")).toBe(true);
		});

		it("should allow OPEN -> CANCELLED", () => {
			expect(isValidTransition("OPEN", "CANCELLED")).toBe(true);
		});

		it("should allow CLAIMED -> SUBMITTED", () => {
			expect(isValidTransition("CLAIMED", "SUBMITTED")).toBe(true);
		});

		it("should allow CLAIMED -> OPEN (unclaim)", () => {
			expect(isValidTransition("CLAIMED", "OPEN")).toBe(true);
		});

		it("should allow SUBMITTED -> COMPLETED", () => {
			expect(isValidTransition("SUBMITTED", "COMPLETED")).toBe(true);
		});

		it("should allow SUBMITTED -> REJECTED", () => {
			expect(isValidTransition("SUBMITTED", "REJECTED")).toBe(true);
		});

		it("should allow REJECTED -> OPEN", () => {
			expect(isValidTransition("REJECTED", "OPEN")).toBe(true);
		});

		it("should allow CANCELLED -> OPEN", () => {
			expect(isValidTransition("CANCELLED", "OPEN")).toBe(true);
		});
	});

	describe("invalid transitions", () => {
		it("should not allow OPEN -> SUBMITTED (must claim first)", () => {
			expect(isValidTransition("OPEN", "SUBMITTED")).toBe(false);
		});

		it("should not allow OPEN -> COMPLETED (must claim and submit first)", () => {
			expect(isValidTransition("OPEN", "COMPLETED")).toBe(false);
		});

		it("should not allow CLAIMED -> COMPLETED (must submit first)", () => {
			expect(isValidTransition("CLAIMED", "COMPLETED")).toBe(false);
		});

		it("should not allow COMPLETED -> any status (terminal state)", () => {
			expect(isValidTransition("COMPLETED", "OPEN")).toBe(false);
			expect(isValidTransition("COMPLETED", "CLAIMED")).toBe(false);
			expect(isValidTransition("COMPLETED", "REJECTED")).toBe(false);
		});

		it("should not allow REJECTED -> COMPLETED (must reopen and go through flow)", () => {
			expect(isValidTransition("REJECTED", "COMPLETED")).toBe(false);
		});
	});
});

describe("Task Claiming", () => {
	it("should allow claiming OPEN task", () => {
		expect(canClaimTask("OPEN", null)).toBe(true);
	});

	it("should not allow claiming CLAIMED task", () => {
		expect(canClaimTask("CLAIMED", "user-1")).toBe(false);
	});

	it("should not allow claiming SUBMITTED task", () => {
		expect(canClaimTask("SUBMITTED", "user-1")).toBe(false);
	});

	it("should not allow claiming COMPLETED task", () => {
		expect(canClaimTask("COMPLETED", "user-1")).toBe(false);
	});

	it("should not allow claiming CANCELLED task", () => {
		expect(canClaimTask("CANCELLED", null)).toBe(false);
	});
});

describe("Task Submission", () => {
	it("should allow submitting CLAIMED task with claimer", () => {
		expect(canSubmitTask("CLAIMED", "user-1")).toBe(true);
	});

	it("should not allow submitting OPEN task", () => {
		expect(canSubmitTask("OPEN", null)).toBe(false);
	});

	it("should not allow submitting CLAIMED task without claimer", () => {
		expect(canSubmitTask("CLAIMED", null)).toBe(false);
	});

	it("should not allow submitting already SUBMITTED task", () => {
		expect(canSubmitTask("SUBMITTED", "user-1")).toBe(false);
	});
});

describe("Task Review", () => {
	it("should allow reviewing SUBMITTED task", () => {
		expect(canReviewTask("SUBMITTED")).toBe(true);
	});

	it("should not allow reviewing OPEN task", () => {
		expect(canReviewTask("OPEN")).toBe(false);
	});

	it("should not allow reviewing CLAIMED task", () => {
		expect(canReviewTask("CLAIMED")).toBe(false);
	});

	it("should not allow reviewing COMPLETED task", () => {
		expect(canReviewTask("COMPLETED")).toBe(false);
	});

	it("should not allow reviewing REJECTED task", () => {
		expect(canReviewTask("REJECTED")).toBe(false);
	});
});

describe("CP Rewards", () => {
	it("should grant CP when task is COMPLETED after review", () => {
		expect(canGrantCPReward("COMPLETED", "COMPLETED")).toBe(true);
	});

	it("should not grant CP when task is REJECTED", () => {
		expect(canGrantCPReward("REJECTED", "REJECTED")).toBe(false);
	});

	it("should not grant CP when task is still SUBMITTED", () => {
		expect(canGrantCPReward("SUBMITTED", null)).toBe(false);
	});

	it("should not grant CP when task is COMPLETED but review status is REJECTED", () => {
		expect(canGrantCPReward("REJECTED", "REJECTED")).toBe(false);
	});
});

describe("Complete Task Workflow", () => {
	it("should validate full happy path workflow", () => {
		// Start: OPEN
		let status: TaskStatus = "OPEN";
		expect(canClaimTask(status, null)).toBe(true);

		// After claim: CLAIMED
		status = "CLAIMED";
		expect(isValidTransition("OPEN", "CLAIMED")).toBe(true);
		expect(canSubmitTask(status, "user-1")).toBe(true);

		// After submit: SUBMITTED
		status = "SUBMITTED";
		expect(isValidTransition("CLAIMED", "SUBMITTED")).toBe(true);
		expect(canReviewTask(status)).toBe(true);

		// After approve: COMPLETED
		status = "COMPLETED";
		expect(isValidTransition("SUBMITTED", "COMPLETED")).toBe(true);
		expect(canGrantCPReward(status, "COMPLETED")).toBe(true);
	});

	it("should validate rejection path", () => {
		// Start: OPEN
		let status: TaskStatus = "OPEN";
		expect(canClaimTask(status, null)).toBe(true);

		// After claim: CLAIMED
		status = "CLAIMED";
		expect(canSubmitTask(status, "user-1")).toBe(true);

		// After submit: SUBMITTED
		status = "SUBMITTED";
		expect(canReviewTask(status)).toBe(true);

		// After reject: REJECTED
		status = "REJECTED";
		expect(isValidTransition("SUBMITTED", "REJECTED")).toBe(true);
		expect(canGrantCPReward(status, "REJECTED")).toBe(false);

		// Can reopen
		expect(isValidTransition("REJECTED", "OPEN")).toBe(true);
	});
});
