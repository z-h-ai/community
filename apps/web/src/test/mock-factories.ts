/**
 * Mock Factory Functions for Testing
 *
 * Provides type-safe factory functions for creating mock entities.
 * Use these for unit tests that don't need real database records.
 */

import { nanoid } from "nanoid";

// Base types for mock entities (simplified to avoid Prisma dependency issues)
interface MockUser {
	id: string;
	email: string;
	emailVerified: boolean;
	name: string;
	image: string | null;
	role: string;
	cp: number;
	banned: boolean;
	bannedAt: Date | null;
	banReason: string | null;
	createdAt: Date;
	updatedAt: Date;
	[key: string]: unknown;
}

interface MockOrganization {
	id: string;
	slug: string;
	name: string;
	summary: string;
	description: string;
	logo: string | null;
	coverImage: string | null;
	location: string;
	tags: string[];
	memberCount: number;
	isPublic: boolean;
	createdAt: Date;
	updatedAt: Date;
	[key: string]: unknown;
}

interface MockEvent {
	id: string;
	title: string;
	summary: string;
	description: string;
	eventType: string;
	status: string;
	startAt: Date;
	endAt: Date;
	location: string;
	tags: string[];
	capacity: number;
	isPublic: boolean;
	createdAt: Date;
	updatedAt: Date;
	[key: string]: unknown;
}

interface MockProject {
	id: string;
	title: string;
	summary: string;
	description: string;
	status: string;
	visibility: string;
	tags: string[];
	coverImage: string | null;
	createdAt: Date;
	updatedAt: Date;
	[key: string]: unknown;
}

interface MockPost {
	id: string;
	title: string;
	content: string;
	channel: string;
	visibility: string;
	tags: string[];
	authorId: string;
	likeCount: number;
	commentCount: number;
	publishedAt: Date;
	createdAt: Date;
	updatedAt: Date;
	[key: string]: unknown;
}

/**
 * Create a mock user object
 */
export function createMockUser(overrides: Partial<MockUser> = {}): MockUser {
	const id = overrides.id || `user-${nanoid(8)}`;
	const now = new Date();

	return {
		id,
		email: `${id}@test.com`,
		emailVerified: true,
		name: `Test User ${id}`,
		image: null,
		role: "USER",
		cp: 0,
		banned: false,
		bannedAt: null,
		banReason: null,
		createdAt: now,
		updatedAt: now,
		...overrides,
	};
}

/**
 * Create a mock organization object
 */
export function createMockOrg(
	overrides: Partial<MockOrganization> = {},
): MockOrganization {
	const id = overrides.id || `org-${nanoid(8)}`;
	const slug = overrides.slug || `org-slug-${nanoid(6)}`;
	const now = new Date();

	return {
		id,
		slug,
		name: `Test Organization ${id}`,
		summary: "A test organization",
		description: "This is a test organization for unit testing",
		logo: null,
		coverImage: null,
		location: "Beijing",
		tags: ["test", "demo"],
		memberCount: 1,
		isPublic: true,
		createdAt: now,
		updatedAt: now,
		...overrides,
	};
}

/**
 * Create a mock event object
 */
export function createMockEvent(overrides: Partial<MockEvent> = {}): MockEvent {
	const id = overrides.id || `event-${nanoid(8)}`;
	const now = new Date();

	return {
		id,
		title: `Test Event ${id}`,
		summary: "A test event",
		description: "This is a test event for unit testing",
		eventType: "MEETUP",
		status: "DRAFT",
		startAt: new Date(now.getTime() + 86400000), // Tomorrow
		endAt: new Date(now.getTime() + 172800000), // Day after tomorrow
		location: "Beijing",
		tags: ["test", "demo"],
		capacity: 100,
		isPublic: true,
		createdAt: now,
		updatedAt: now,
		...overrides,
	};
}

/**
 * Create a mock project object
 */
export function createMockProject(
	overrides: Partial<MockProject> = {},
): MockProject {
	const id = overrides.id || `project-${nanoid(8)}`;
	const now = new Date();

	return {
		id,
		title: `Test Project ${id}`,
		summary: "A test project",
		description: "This is a test project for unit testing",
		status: "DRAFT",
		visibility: "PUBLIC",
		tags: ["test", "demo"],
		coverImage: null,
		createdAt: now,
		updatedAt: now,
		...overrides,
	};
}

/**
 * Create a mock post object
 */
export function createMockPost(overrides: Partial<MockPost> = {}): MockPost {
	const id = overrides.id || `post-${nanoid(8)}`;
	const now = new Date();

	return {
		id,
		title: `Test Post ${id}`,
		content: "This is a test post for unit testing",
		channel: "CHAT",
		visibility: "PUBLIC",
		tags: ["test", "demo"],
		authorId: "system",
		likeCount: 0,
		commentCount: 0,
		publishedAt: now,
		createdAt: now,
		updatedAt: now,
		...overrides,
	};
}

/**
 * Factory type for creating mock entities
 */
export type MockFactory<T> = (overrides?: Partial<T>) => T;
