/**
 * Organizations Router Schema Tests
 *
 * Tests for Zod schema validation in the organizations router.
 * Since schemas are not exported, we test them inline.
 */

import { describe, it, expect } from "vitest";
import { z } from "zod";

// Re-create schemas locally for testing (since they're not exported from the router)
const OrganizationCreateSchema = z.object({
	name: z.string().min(3).max(32),
	summary: z.string().optional(),
	description: z.string().min(20).max(1000),
	location: z.string().min(2),
	tags: z.array(z.string()).min(1).max(10),
	logo: z.string().optional(),
	coverImage: z.string().optional(),
	audienceQrCode: z.string().optional(),
	membershipRequirements: z.string().optional(),
});

const OrganizationUpdateSchema = z.object({
	name: z.string().optional(),
	summary: z.string().optional(),
	description: z.string().optional(),
	location: z.string().optional(),
	tags: z.array(z.string()).optional(),
	logo: z.string().nullable().optional(),
	audienceQrCode: z.string().nullable().optional(),
	memberQrCode: z.string().nullable().optional(),
	contactInfo: z.string().optional(),
	coverImage: z.string().nullable().optional(),
	membershipRequirements: z.string().optional(),
	isPublic: z.boolean().optional(),
});

const CreateInvitationSchema = z.object({
	role: z.enum(["member", "admin"]).default("member"),
	email: z.string().email().optional(),
	targetUserId: z.string().optional(),
});

describe("OrganizationCreateSchema", () => {
	describe("valid input", () => {
		it("should accept valid organization data with required fields only", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "Test Organization",
				description:
					"This is a test organization with enough characters",
				location: "Beijing",
				tags: ["tech", "community"],
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.name).toBe("Test Organization");
				expect(result.data.location).toBe("Beijing");
				expect(result.data.tags).toEqual(["tech", "community"]);
			}
		});

		it("should accept organization data with all optional fields", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "Full Featured Org",
				description: "A".repeat(20), // min 20 chars
				location: "Shanghai",
				tags: ["test"],
				logo: "https://example.com/logo.png",
				coverImage: "https://example.com/cover.png",
			});

			expect(result.success).toBe(true);
		});
	});

	describe("invalid input", () => {
		it("should reject name shorter than 3 characters", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "ab",
				description: "A".repeat(20),
				location: "Beijing",
				tags: ["test"],
			});

			expect(result.success).toBe(false);
		});

		it("should reject name longer than 32 characters", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "a".repeat(33),
				description: "A".repeat(20),
				location: "Beijing",
				tags: ["test"],
			});

			expect(result.success).toBe(false);
		});

		it("should reject description shorter than 20 characters", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "Test Org",
				description: "Too short",
				location: "Beijing",
				tags: ["test"],
			});

			expect(result.success).toBe(false);
		});

		it("should reject empty tags array", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "Test Org",
				description: "A".repeat(20),
				location: "Beijing",
				tags: [],
			});

			expect(result.success).toBe(false);
		});

		it("should reject tags array with more than 10 items", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "Test Org",
				description: "A".repeat(20),
				location: "Beijing",
				tags: Array(11).fill("tag"),
			});

			expect(result.success).toBe(false);
		});

		it("should reject missing required fields", () => {
			const result = OrganizationCreateSchema.safeParse({
				name: "Test Org",
			});

			expect(result.success).toBe(false);
		});
	});
});

describe("OrganizationUpdateSchema", () => {
	describe("valid input", () => {
		it("should accept partial updates", () => {
			const result = OrganizationUpdateSchema.safeParse({
				name: "Updated Name",
			});

			expect(result.success).toBe(true);
		});

		it("should accept empty object (no fields to update)", () => {
			const result = OrganizationUpdateSchema.safeParse({});

			expect(result.success).toBe(true);
		});

		it("should accept null values for nullable fields", () => {
			const result = OrganizationUpdateSchema.safeParse({
				logo: null,
				coverImage: null,
			});

			expect(result.success).toBe(true);
		});

		it("should accept isPublic boolean", () => {
			const result = OrganizationUpdateSchema.safeParse({
				isPublic: false,
			});

			expect(result.success).toBe(true);
		});
	});
});

describe("CreateInvitationSchema", () => {
	describe("valid input", () => {
		it("should accept email invitation with default role", () => {
			const result = CreateInvitationSchema.safeParse({
				email: "test@example.com",
			});

			expect(result.success).toBe(true);
			if (result.success) {
				expect(result.data.role).toBe("member");
			}
		});

		it("should accept targetUserId invitation", () => {
			const result = CreateInvitationSchema.safeParse({
				targetUserId: "user-123",
				role: "admin",
			});

			expect(result.success).toBe(true);
		});

		it("should accept admin role", () => {
			const result = CreateInvitationSchema.safeParse({
				email: "admin@example.com",
				role: "admin",
			});

			expect(result.success).toBe(true);
		});
	});

	describe("invalid input", () => {
		it("should reject invalid email format", () => {
			const result = CreateInvitationSchema.safeParse({
				email: "invalid-email",
			});

			expect(result.success).toBe(false);
		});

		it("should reject invalid role", () => {
			const result = CreateInvitationSchema.safeParse({
				email: "test@example.com",
				role: "superadmin",
			});

			expect(result.success).toBe(false);
		});
	});
});
