/**
 * Tasks Router Schema Tests
 *
 * Tests for Zod schema validation in the tasks router.
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";

// Task status enum values
type TaskStatus =
	| "OPEN"
	| "CLAIMED"
	| "SUBMITTED"
	| "COMPLETED"
	| "REJECTED"
	| "CANCELLED";
type TaskCategory =
	| "DEVELOPMENT"
	| "DESIGN"
	| "CONTENT"
	| "MARKETING"
	| "COMMUNITY"
	| "OTHER";
type TaskPriority = "LOW" | "NORMAL" | "HIGH" | "URGENT";

// Create Task Schema (from router)
const createTaskSchema = z.object({
	title: z
		.string()
		.min(1, "任务标题不能为空")
		.max(100, "标题长度不能超过100字符"),
	description: z
		.string()
		.min(10, "任务描述至少10个字符")
		.max(2000, "描述长度不能超过2000字符"),
	category: z.enum([
		"DEVELOPMENT",
		"DESIGN",
		"CONTENT",
		"MARKETING",
		"COMMUNITY",
		"OTHER",
	]),
	cpReward: z
		.number()
		.min(1, "CP奖励必须大于0")
		.max(1000, "单个任务CP奖励不能超过1000"),
	organizationId: z.string().optional(),
	deadline: z
		.string()
		.transform((val) => new Date(val))
		.optional(),
	tags: z.array(z.string()).max(10, "标签数量不能超过10个").default([]),
	priority: z.enum(["LOW", "NORMAL", "HIGH", "URGENT"]).default("NORMAL"),
});

// Update Task Schema (partial)
const updateTaskSchema = createTaskSchema.partial();

// Submit Task Schema
const submitTaskSchema = z.object({
	submissionNote: z
		.string()
		.min(10, "提交说明至少10个字符")
		.max(1000, "提交说明不能超过1000字符"),
	evidenceUrls: z
		.array(z.string().url("请提供有效的URL链接"))
		.max(10, "证据链接不能超过10个")
		.default([]),
});

// Review Task Schema
const reviewTaskSchema = z.object({
	status: z.enum(["COMPLETED", "REJECTED"]),
	reviewNote: z.string().max(500, "审核备注不能超过500字符").optional(),
});

describe("createTaskSchema", () => {
	describe("valid input", () => {
		it("should accept valid task data with required fields only", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description:
					"This is a test task description with enough characters",
				category: "DEVELOPMENT",
				cpReward: 50,
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.title).toBe("Test Task");
				expect(result.data.category).toBe("DEVELOPMENT");
				expect(result.data.cpReward).toBe(50);
				expect(result.data.priority).toBe("NORMAL"); // default
				expect(result.data.tags).toEqual([]); // default
			}
		});

		it("should accept task data with all optional fields", () => {
			const result = createTaskSchema.safeParse({
				title: "Full Featured Task",
				description: "A".repeat(20),
				category: "DESIGN",
				cpReward: 100,
				organizationId: "org-1",
				deadline: "2026-05-01",
				tags: ["urgent", "design"],
				priority: "HIGH",
			});

			expect(result.success).toBe(true);
		});

		it("should accept minimum CP reward of 1", () => {
			const result = createTaskSchema.safeParse({
				title: "Low Reward Task",
				description: "A".repeat(20),
				category: "CONTENT",
				cpReward: 1,
			});

			expect(result.success).toBe(true);
		});

		it("should accept maximum CP reward of 1000", () => {
			const result = createTaskSchema.safeParse({
				title: "High Reward Task",
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 1000,
			});

			expect(result.success).toBe(true);
		});
	});

	describe("invalid input", () => {
		it("should reject empty title", () => {
			const result = createTaskSchema.safeParse({
				title: "",
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 10,
			});

			expect(result.success).toBe(false);
		});

		it("should reject title longer than 100 characters", () => {
			const result = createTaskSchema.safeParse({
				title: "a".repeat(101),
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 10,
			});

			expect(result.success).toBe(false);
		});

		it("should reject description shorter than 10 characters", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "too short",
				category: "DEVELOPMENT",
				cpReward: 10,
			});

			expect(result.success).toBe(false);
		});

		it("should reject description longer than 2000 characters", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "a".repeat(2001),
				category: "DEVELOPMENT",
				cpReward: 10,
			});

			expect(result.success).toBe(false);
		});

		it("should reject CP reward of 0", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 0,
			});

			expect(result.success).toBe(false);
		});

		it("should reject CP reward greater than 1000", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 1001,
			});

			expect(result.success).toBe(false);
		});

		it("should reject more than 10 tags", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 10,
				tags: Array(11).fill("tag"),
			});

			expect(result.success).toBe(false);
		});

		it("should reject invalid category", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "A".repeat(20),
				category: "INVALID_CATEGORY",
				cpReward: 10,
			});

			expect(result.success).toBe(false);
		});

		it("should reject invalid priority", () => {
			const result = createTaskSchema.safeParse({
				title: "Test Task",
				description: "A".repeat(20),
				category: "DEVELOPMENT",
				cpReward: 10,
				priority: "CRITICAL",
			});

			expect(result.success).toBe(false);
		});
	});
});

describe("updateTaskSchema", () => {
	describe("valid input", () => {
		it("should accept partial updates", () => {
			const result = updateTaskSchema.safeParse({
				title: "Updated Title",
			});

			expect(result.success).toBe(true);
		});

		it("should accept empty object", () => {
			const result = updateTaskSchema.safeParse({});

			expect(result.success).toBe(true);
		});

		it("should accept single field updates", () => {
			const titleOnly = updateTaskSchema.safeParse({
				title: "New Title",
			});
			const cpOnly = updateTaskSchema.safeParse({ cpReward: 500 });
			const statusOnly = updateTaskSchema.safeParse({
				priority: "URGENT",
			});

			expect(titleOnly.success).toBe(true);
			expect(cpOnly.success).toBe(true);
			expect(statusOnly.success).toBe(true);
		});
	});
});

describe("submitTaskSchema", () => {
	describe("valid input", () => {
		it("should accept valid submission with required fields", () => {
			const result = submitTaskSchema.safeParse({
				submissionNote:
					"Task completed successfully with all requirements met",
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.evidenceUrls).toEqual([]); // default
			}
		});

		it("should accept submission with evidence URLs", () => {
			const result = submitTaskSchema.safeParse({
				submissionNote: "A".repeat(20),
				evidenceUrls: [
					"https://example.com/evidence1",
					"https://example.com/evidence2",
				],
			});

			expect(result.success).toBe(true);
		});
	});

	describe("invalid input", () => {
		it("should reject submission note shorter than 10 characters", () => {
			const result = submitTaskSchema.safeParse({
				submissionNote: "too short",
			});

			expect(result.success).toBe(false);
		});

		it("should reject submission note longer than 1000 characters", () => {
			const result = submitTaskSchema.safeParse({
				submissionNote: "a".repeat(1001),
			});

			expect(result.success).toBe(false);
		});

		it("should reject more than 10 evidence URLs", () => {
			const result = submitTaskSchema.safeParse({
				submissionNote: "A".repeat(20),
				evidenceUrls: Array(11).fill("https://example.com"),
			});

			expect(result.success).toBe(false);
		});

		it("should reject invalid URL format", () => {
			const result = submitTaskSchema.safeParse({
				submissionNote: "A".repeat(20),
				evidenceUrls: ["not-a-valid-url"],
			});

			expect(result.success).toBe(false);
		});
	});
});

describe("reviewTaskSchema", () => {
	describe("valid input", () => {
		it("should accept COMPLETED status without review note", () => {
			const result = reviewTaskSchema.safeParse({
				status: "COMPLETED",
			});

			expect(result.success).toBe(true);
		});

		it("should accept REJECTED status with review note", () => {
			const result = reviewTaskSchema.safeParse({
				status: "REJECTED",
				reviewNote: "Does not meet requirements",
			});

			expect(result.success).toBe(true);
		});

		it("should accept review note up to 500 characters", () => {
			const result = reviewTaskSchema.safeParse({
				status: "COMPLETED",
				reviewNote: "a".repeat(500),
			});

			expect(result.success).toBe(true);
		});
	});

	describe("invalid input", () => {
		it("should reject invalid status", () => {
			const result = reviewTaskSchema.safeParse({
				status: "PENDING",
			});

			expect(result.success).toBe(false);
		});

		it("should reject review note longer than 500 characters", () => {
			const result = reviewTaskSchema.safeParse({
				status: "REJECTED",
				reviewNote: "a".repeat(501),
			});

			expect(result.success).toBe(false);
		});
	});
});
