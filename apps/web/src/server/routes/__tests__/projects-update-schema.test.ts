import { describe, it, expect } from "vitest";
import { updateProjectSchema } from "../projects-schemas";

describe("updateProjectSchema", () => {
	it("should not inject create defaults", () => {
		const result = updateProjectSchema.safeParse({ id: "project-1" });

		expect(result.success).toBe(true);
		if (result.success) {
			expect(
				Object.prototype.hasOwnProperty.call(result.data, "tags"),
			).toBe(false);
			expect(
				Object.prototype.hasOwnProperty.call(
					result.data,
					"screenshots",
				),
			).toBe(false);
			expect(
				Object.prototype.hasOwnProperty.call(
					result.data,
					"projectTags",
				),
			).toBe(false);
		}
	});
});
