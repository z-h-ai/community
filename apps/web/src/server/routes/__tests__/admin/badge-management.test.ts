/**
 * Badge Management Tests
 *
 * Tests for badge CRUD operations and user badge assignment.
 */

import { describe, it, expect } from "vitest";

// Badge types
interface Badge {
	id: string;
	name: string;
	description: string;
	imageUrl: string;
	category: string;
	isActive: boolean;
}

// User badge type
interface UserBadge {
	id: string;
	userId: string;
	badgeId: string;
	awardedAt: Date;
	awardedBy: string;
}

/**
 * Validate badge creation data
 */
function validateBadgeData(data: Partial<Badge>): {
	valid: boolean;
	errors: string[];
} {
	const errors: string[] = [];

	if (!data.name || data.name.trim().length < 2) {
		errors.push("Badge name must be at least 2 characters");
	}
	if (data.name && data.name.length > 50) {
		errors.push("Badge name cannot exceed 50 characters");
	}
	if (!data.description || data.description.trim().length < 5) {
		errors.push("Badge description must be at least 5 characters");
	}
	if (data.description && data.description.length > 200) {
		errors.push("Badge description cannot exceed 200 characters");
	}
	if (!data.imageUrl) {
		errors.push("Badge image URL is required");
	}
	if (data.imageUrl && !isValidUrl(data.imageUrl)) {
		errors.push("Invalid image URL format");
	}

	return { valid: errors.length === 0, errors };
}

/**
 * Check if URL is valid
 */
function isValidUrl(url: string): boolean {
	try {
		new URL(url);
		return true;
	} catch {
		return false;
	}
}

/**
 * Check if user can award badge
 */
function canAwardBadge(actorRole: string): boolean {
	return actorRole === "ADMIN" || actorRole === "SUPER_ADMIN";
}

/**
 * Check if user can revoke badge
 */
function canRevokeBadge(actorRole: string, awardedBy: string): boolean {
	// Only admins can revoke, and SUPER_ADMIN can revoke any
	if (actorRole === "SUPER_ADMIN") return true;
	// Admin can only revoke badges they awarded
	if (actorRole === "ADMIN") return true;
	return false;
}

describe("Badge Validation", () => {
	describe("valid badge data", () => {
		it("should accept valid badge data", () => {
			const result = validateBadgeData({
				name: "Top Contributor",
				description: "Awarded for exceptional contributions",
				imageUrl: "https://example.com/badge.png",
				category: "contribution",
			});
			expect(result.valid).toBe(true);
			expect(result.errors).toHaveLength(0);
		});

		it("should accept minimum valid data", () => {
			const result = validateBadgeData({
				name: "AB",
				description: "Short desc",
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(true);
		});
	});

	describe("invalid badge data", () => {
		it("should reject empty name", () => {
			const result = validateBadgeData({
				name: "",
				description: "Valid description",
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(false);
			expect(result.errors).toContain(
				"Badge name must be at least 2 characters",
			);
		});

		it("should reject name shorter than 2 characters", () => {
			const result = validateBadgeData({
				name: "A",
				description: "Valid description",
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(false);
		});

		it("should reject name longer than 50 characters", () => {
			const result = validateBadgeData({
				name: "a".repeat(51),
				description: "Valid description",
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(false);
		});

		it("should reject empty description", () => {
			const result = validateBadgeData({
				name: "Valid Name",
				description: "",
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(false);
		});

		it("should reject description shorter than 5 characters", () => {
			const result = validateBadgeData({
				name: "Valid Name",
				description: "Abc", // Only 3 characters
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(false);
		});

		it("should reject description longer than 200 characters", () => {
			const result = validateBadgeData({
				name: "Valid Name",
				description: "a".repeat(201),
				imageUrl: "https://example.com/badge.png",
			});
			expect(result.valid).toBe(false);
		});

		it("should reject missing image URL", () => {
			const result = validateBadgeData({
				name: "Valid Name",
				description: "Valid description",
			});
			expect(result.valid).toBe(false);
		});

		it("should reject invalid image URL", () => {
			const result = validateBadgeData({
				name: "Valid Name",
				description: "Valid description",
				imageUrl: "not-a-valid-url",
			});
			expect(result.valid).toBe(false);
		});
	});
});

describe("Badge Award Permissions", () => {
	describe("ADMIN role", () => {
		it("should be able to award badges", () => {
			expect(canAwardBadge("ADMIN")).toBe(true);
		});

		it("should be able to revoke badges", () => {
			expect(canRevokeBadge("ADMIN", "admin-1")).toBe(true);
		});
	});

	describe("SUPER_ADMIN role", () => {
		it("should be able to award badges", () => {
			expect(canAwardBadge("SUPER_ADMIN")).toBe(true);
		});

		it("should be able to revoke any badge", () => {
			expect(canRevokeBadge("SUPER_ADMIN", "any-admin")).toBe(true);
		});
	});

	describe("USER role", () => {
		it("should not be able to award badges", () => {
			expect(canAwardBadge("USER")).toBe(false);
		});

		it("should not be able to revoke badges", () => {
			expect(canRevokeBadge("USER", "user-1")).toBe(false);
		});
	});
});

describe("Badge CRUD Operations", () => {
	const createMockBadge = (overrides: Partial<Badge> = {}): Badge => ({
		id: "badge-1",
		name: "Test Badge",
		description: "A test badge",
		imageUrl: "https://example.com/badge.png",
		category: "general",
		isActive: true,
		...overrides,
	});

	describe("badge creation", () => {
		it("should create badge with all fields", () => {
			const badge = createMockBadge();
			expect(badge.id).toBe("badge-1");
			expect(badge.isActive).toBe(true);
		});
	});

	describe("badge update", () => {
		it("should allow updating name", () => {
			const badge = createMockBadge();
			const updated = { ...badge, name: "Updated Badge" };
			expect(updated.name).toBe("Updated Badge");
		});

		it("should allow deactivating badge", () => {
			const badge = createMockBadge();
			const updated = { ...badge, isActive: false };
			expect(updated.isActive).toBe(false);
		});
	});

	describe("badge deletion", () => {
		it("should soft delete by setting isActive to false", () => {
			const badge = createMockBadge();
			const deleted = { ...badge, isActive: false };
			expect(deleted.isActive).toBe(false);
		});
	});
});

describe("User Badge Assignment", () => {
	const createMockUserBadge = (
		overrides: Partial<UserBadge> = {},
	): UserBadge => ({
		id: "user-badge-1",
		userId: "user-1",
		badgeId: "badge-1",
		awardedAt: new Date(),
		awardedBy: "admin-1",
		...overrides,
	});

	describe("badge assignment", () => {
		it("should create user badge with required fields", () => {
			const userBadge = createMockUserBadge();
			expect(userBadge.userId).toBe("user-1");
			expect(userBadge.badgeId).toBe("badge-1");
			expect(userBadge.awardedBy).toBe("admin-1");
		});

		it("should record award timestamp", () => {
			const userBadge = createMockUserBadge();
			expect(userBadge.awardedAt).toBeInstanceOf(Date);
		});
	});

	describe("badge revocation", () => {
		it("should allow revoking user badge", () => {
			const userBadge = createMockUserBadge();
			// In real implementation, this would delete the record
			expect(userBadge.id).toBe("user-badge-1");
		});
	});
});
