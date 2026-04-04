/**
 * CP Rewards Tests
 *
 * Tests for CP (Contribution Points) reward calculation and distribution.
 */

import { describe, it, expect } from "vitest";

// CP reward constraints
const CP_REWARD_MIN = 1;
const CP_REWARD_MAX = 1000;

/**
 * Validate CP reward value
 */
function validateCPReward(cp: number): { valid: boolean; error?: string } {
	if (!Number.isInteger(cp)) {
		return { valid: false, error: "CP reward must be an integer" };
	}
	if (cp < CP_REWARD_MIN) {
		return {
			valid: false,
			error: `CP reward must be at least ${CP_REWARD_MIN}`,
		};
	}
	if (cp > CP_REWARD_MAX) {
		return {
			valid: false,
			error: `CP reward cannot exceed ${CP_REWARD_MAX}`,
		};
	}
	return { valid: true };
}

/**
 * Calculate CP reward after task completion
 */
function calculateCPReward(
	baseReward: number,
	completed: boolean,
	rejected: boolean,
): number {
	if (!completed || rejected) {
		return 0;
	}
	return baseReward;
}

/**
 * Calculate total CP for a user
 */
function calculateTotalCP(
	rewards: Array<{ amount: number; grantedAt: Date }>,
): number {
	return rewards.reduce((sum, r) => sum + r.amount, 0);
}

/**
 * Check if user can receive CP bonus
 */
function canReceiveBonus(completedTasks: number, bonusThreshold = 5): boolean {
	return completedTasks >= bonusThreshold;
}

/**
 * Calculate bonus CP
 */
function calculateBonusCP(baseCP: number, bonusMultiplier = 1.5): number {
	return Math.floor(baseCP * bonusMultiplier);
}

describe("CP Reward Validation", () => {
	describe("valid rewards", () => {
		it("should accept minimum CP reward of 1", () => {
			const result = validateCPReward(1);
			expect(result.valid).toBe(true);
		});

		it("should accept maximum CP reward of 1000", () => {
			const result = validateCPReward(1000);
			expect(result.valid).toBe(true);
		});

		it("should accept typical CP rewards", () => {
			expect(validateCPReward(10).valid).toBe(true);
			expect(validateCPReward(50).valid).toBe(true);
			expect(validateCPReward(100).valid).toBe(true);
			expect(validateCPReward(500).valid).toBe(true);
		});
	});

	describe("invalid rewards", () => {
		it("should reject CP reward of 0", () => {
			const result = validateCPReward(0);
			expect(result.valid).toBe(false);
			expect(result.error).toContain("at least");
		});

		it("should reject CP reward greater than 1000", () => {
			const result = validateCPReward(1001);
			expect(result.valid).toBe(false);
			expect(result.error).toContain("exceed");
		});

		it("should reject negative CP reward", () => {
			const result = validateCPReward(-10);
			expect(result.valid).toBe(false);
		});

		it("should reject non-integer CP reward", () => {
			const result = validateCPReward(10.5);
			expect(result.valid).toBe(false);
			expect(result.error).toContain("integer");
		});
	});
});

describe("CP Reward Calculation", () => {
	describe("completion scenarios", () => {
		it("should grant full CP when task is completed", () => {
			const cp = calculateCPReward(100, true, false);
			expect(cp).toBe(100);
		});

		it("should grant zero CP when task is not completed", () => {
			const cp = calculateCPReward(100, false, false);
			expect(cp).toBe(0);
		});

		it("should grant zero CP when task is rejected", () => {
			const cp = calculateCPReward(100, true, true);
			expect(cp).toBe(0);
		});

		it("should handle different CP values", () => {
			expect(calculateCPReward(1, true, false)).toBe(1);
			expect(calculateCPReward(500, true, false)).toBe(500);
			expect(calculateCPReward(1000, true, false)).toBe(1000);
		});
	});
});

describe("Total CP Calculation", () => {
	it("should calculate total CP from multiple rewards", () => {
		const rewards = [
			{ amount: 50, grantedAt: new Date("2024-01-01") },
			{ amount: 100, grantedAt: new Date("2024-01-02") },
			{ amount: 25, grantedAt: new Date("2024-01-03") },
		];
		expect(calculateTotalCP(rewards)).toBe(175);
	});

	it("should return 0 for empty rewards array", () => {
		expect(calculateTotalCP([])).toBe(0);
	});

	it("should handle single reward", () => {
		const rewards = [{ amount: 75, grantedAt: new Date() }];
		expect(calculateTotalCP(rewards)).toBe(75);
	});
});

describe("CP Bonus", () => {
	describe("bonus eligibility", () => {
		it("should be eligible for bonus with 5 completed tasks", () => {
			expect(canReceiveBonus(5)).toBe(true);
		});

		it("should be eligible for bonus with more than 5 completed tasks", () => {
			expect(canReceiveBonus(10)).toBe(true);
		});

		it("should not be eligible for bonus with less than 5 completed tasks", () => {
			expect(canReceiveBonus(4)).toBe(false);
		});

		it("should not be eligible for bonus with 0 completed tasks", () => {
			expect(canReceiveBonus(0)).toBe(false);
		});

		it("should respect custom bonus threshold", () => {
			expect(canReceiveBonus(3, 3)).toBe(true);
			expect(canReceiveBonus(2, 3)).toBe(false);
		});
	});

	describe("bonus calculation", () => {
		it("should calculate 1.5x bonus by default", () => {
			expect(calculateBonusCP(100)).toBe(150);
		});

		it("should handle custom bonus multiplier", () => {
			expect(calculateBonusCP(100, 2)).toBe(200);
			expect(calculateBonusCP(100, 1.2)).toBe(120);
		});

		it("should floor the bonus result", () => {
			expect(calculateBonusCP(99, 1.5)).toBe(148); // 148.5 floored to 148
		});

		it("should handle minimum CP with bonus", () => {
			expect(calculateBonusCP(1, 1.5)).toBe(1);
		});
	});
});

describe("CP Statistics", () => {
	/**
	 * Calculate CP statistics for a user
	 */
	function calculateCPStats(
		rewards: Array<{ amount: number; grantedAt: Date; taskId: string }>,
	) {
		const total = rewards.reduce((sum, r) => sum + r.amount, 0);
		const count = rewards.length;
		const average = count > 0 ? Math.round(total / count) : 0;
		const max = count > 0 ? Math.max(...rewards.map((r) => r.amount)) : 0;
		const min = count > 0 ? Math.min(...rewards.map((r) => r.amount)) : 0;

		return { total, count, average, max, min };
	}

	it("should calculate correct statistics", () => {
		const rewards = [
			{ amount: 50, grantedAt: new Date(), taskId: "task-1" },
			{ amount: 100, grantedAt: new Date(), taskId: "task-2" },
			{ amount: 150, grantedAt: new Date(), taskId: "task-3" },
		];

		const stats = calculateCPStats(rewards);
		expect(stats.total).toBe(300);
		expect(stats.count).toBe(3);
		expect(stats.average).toBe(100);
		expect(stats.max).toBe(150);
		expect(stats.min).toBe(50);
	});

	it("should handle empty rewards", () => {
		const stats = calculateCPStats([]);
		expect(stats.total).toBe(0);
		expect(stats.count).toBe(0);
		expect(stats.average).toBe(0);
		expect(stats.max).toBe(0);
		expect(stats.min).toBe(0);
	});

	it("should handle single reward", () => {
		const rewards = [
			{ amount: 75, grantedAt: new Date(), taskId: "task-1" },
		];
		const stats = calculateCPStats(rewards);
		expect(stats.total).toBe(75);
		expect(stats.average).toBe(75);
		expect(stats.max).toBe(75);
		expect(stats.min).toBe(75);
	});
});
