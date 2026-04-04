import { describe, it, expect } from "vitest";
import { postsFeedQuerySchema } from "../posts";

describe("postsFeedQuerySchema", () => {
	it("should reject invalid channel", () => {
		const result = postsFeedQuerySchema.safeParse({
			channel: "INVALID",
			sort: "new",
			limit: "20",
		});

		expect(result.success).toBe(false);
	});

	it("should reject invalid sort", () => {
		const result = postsFeedQuerySchema.safeParse({
			channel: "CHAT",
			sort: "oldest",
			limit: "20",
		});

		expect(result.success).toBe(false);
	});

	it("should reject out-of-range limit", () => {
		const result = postsFeedQuerySchema.safeParse({
			channel: "CHAT",
			sort: "new",
			limit: "0",
		});

		expect(result.success).toBe(false);
	});

	it("should accept valid query payload", () => {
		const result = postsFeedQuerySchema.safeParse({
			channel: "CHAT",
			sort: "hot",
			limit: "25",
			cursor: "post-1",
		});

		expect(result.success).toBe(true);
		if (result.success) {
			expect(result.data.channel).toBe("CHAT");
			expect(result.data.sort).toBe("hot");
			expect(result.data.limit).toBe(25);
			expect(result.data.cursor).toBe("post-1");
		}
	});
});
