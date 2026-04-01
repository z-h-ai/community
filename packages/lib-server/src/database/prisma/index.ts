/**
 * Prisma ORM exports for Zhihui
 * Provides database client, Zod schemas, and query functions
 */
export * from "./client";
export * from "./queries";

// Global namespace for Prisma JSON fields
declare global {
	namespace PrismaJson {}
}
