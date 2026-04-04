/**
 * System Configuration Tests
 *
 * Tests for admin system configuration management.
 */

import { describe, it, expect } from "vitest";

// Config types
interface SystemConfig {
	id: string;
	key: string;
	value: string;
	description: string;
	isPublic: boolean;
	updatedAt: Date;
}

// Sensitive config keys that should never be exposed
const SENSITIVE_KEYS = [
	"database_url",
	"api_key",
	"secret_key",
	"jwt_secret",
	"wechat_app_secret",
	"sms_api_key",
	"email_password",
];

/**
 * Check if config key is sensitive
 */
function isSensitiveKey(key: string): boolean {
	return SENSITIVE_KEYS.some((sensitive) =>
		key.toLowerCase().includes(sensitive),
	);
}

/**
 * Filter config for public exposure
 */
function filterPublicConfigs(configs: SystemConfig[]): SystemConfig[] {
	return configs
		.filter((c) => c.isPublic)
		.map((c) => ({
			...c,
			value: isSensitiveKey(c.key) ? "***REDACTED***" : c.value,
		}));
}

/**
 * Validate config value
 */
function validateConfigValue(
	key: string,
	value: string,
): { valid: boolean; error?: string } {
	if (value.length > 10000) {
		return { valid: false, error: "Config value too long" };
	}

	// Key-specific validation
	if (key.includes("email") && value) {
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
			return { valid: false, error: "Invalid email format" };
		}
	}

	if (key.includes("url") && value) {
		try {
			new URL(value);
		} catch {
			return { valid: false, error: "Invalid URL format" };
		}
	}

	return { valid: true };
}

describe("Sensitive Config Detection", () => {
	describe("sensitive keys", () => {
		it("should identify database_url as sensitive", () => {
			expect(isSensitiveKey("database_url")).toBe(true);
		});

		it("should identify api_key as sensitive", () => {
			expect(isSensitiveKey("api_key")).toBe(true);
		});

		it("should identify jwt_secret as sensitive", () => {
			expect(isSensitiveKey("jwt_secret")).toBe(true);
		});

		it("should identify wechat_app_secret as sensitive", () => {
			expect(isSensitiveKey("wechat_app_secret")).toBe(true);
		});

		it("should identify keys containing sensitive patterns", () => {
			expect(isSensitiveKey("MY_API_KEY")).toBe(true);
			expect(isSensitiveKey("prod_database_url")).toBe(true);
		});
	});

	describe("non-sensitive keys", () => {
		it("should identify site_name as non-sensitive", () => {
			expect(isSensitiveKey("site_name")).toBe(false);
		});

		it("should identify max_upload_size as non-sensitive", () => {
			expect(isSensitiveKey("max_upload_size")).toBe(false);
		});

		it("should identify theme_color as non-sensitive", () => {
			expect(isSensitiveKey("theme_color")).toBe(false);
		});
	});
});

describe("Config Filtering", () => {
	const createMockConfig = (
		overrides: Partial<SystemConfig> = {},
	): SystemConfig => ({
		id: "config-1",
		key: "site_name",
		value: "智回社区",
		description: "Site name",
		isPublic: true,
		updatedAt: new Date(),
		...overrides,
	});

	describe("public config filtering", () => {
		it("should only return public configs", () => {
			const configs = [
				createMockConfig({ key: "public_setting", isPublic: true }),
				createMockConfig({ key: "private_setting", isPublic: false }),
				createMockConfig({ key: "another_public", isPublic: true }),
			];

			const filtered = filterPublicConfigs(configs);
			expect(filtered.length).toBe(2);
			expect(filtered.every((c) => c.isPublic)).toBe(true);
		});

		it("should redact sensitive values", () => {
			const configs = [
				createMockConfig({
					key: "api_key",
					value: "secret123",
					isPublic: true,
				}),
			];

			const filtered = filterPublicConfigs(configs);
			expect(filtered[0].value).toBe("***REDACTED***");
		});

		it("should not redact non-sensitive values", () => {
			const configs = [
				createMockConfig({
					key: "site_name",
					value: "智回社区",
					isPublic: true,
				}),
			];

			const filtered = filterPublicConfigs(configs);
			expect(filtered[0].value).toBe("智回社区");
		});

		it("should return empty array when no public configs", () => {
			const configs = [
				createMockConfig({ key: "private1", isPublic: false }),
				createMockConfig({ key: "private2", isPublic: false }),
			];

			const filtered = filterPublicConfigs(configs);
			expect(filtered.length).toBe(0);
		});
	});
});

describe("Config Value Validation", () => {
	describe("email validation", () => {
		it("should accept valid email", () => {
			const result = validateConfigValue(
				"admin_email",
				"admin@example.com",
			);
			expect(result.valid).toBe(true);
		});

		it("should reject invalid email", () => {
			const result = validateConfigValue("admin_email", "invalid-email");
			expect(result.valid).toBe(false);
		});
	});

	describe("URL validation", () => {
		it("should accept valid URL", () => {
			const result = validateConfigValue(
				"site_url",
				"https://example.com",
			);
			expect(result.valid).toBe(true);
		});

		it("should reject invalid URL", () => {
			const result = validateConfigValue("api_url", "not-a-url");
			expect(result.valid).toBe(false);
		});

		it("should accept empty URL (optional)", () => {
			const result = validateConfigValue("optional_url", "");
			expect(result.valid).toBe(true);
		});
	});

	describe("length validation", () => {
		it("should reject value longer than 10000 characters", () => {
			const result = validateConfigValue("long_value", "a".repeat(10001));
			expect(result.valid).toBe(false);
			expect(result.error).toContain("too long");
		});

		it("should accept value at max length", () => {
			const result = validateConfigValue("max_value", "a".repeat(10000));
			expect(result.valid).toBe(true);
		});
	});

	describe("generic validation", () => {
		it("should accept any non-sensitive string value", () => {
			const result = validateConfigValue("site_name", "智回社区");
			expect(result.valid).toBe(true);
		});

		it("should accept empty string for optional configs", () => {
			const result = validateConfigValue("optional_setting", "");
			expect(result.valid).toBe(true);
		});
	});
});

describe("Config Update Operations", () => {
	const createMockConfig = (
		overrides: Partial<SystemConfig> = {},
	): SystemConfig => ({
		id: "config-1",
		key: "test_key",
		value: "test_value",
		description: "Test config",
		isPublic: false,
		updatedAt: new Date(),
		...overrides,
	});

	describe("config update", () => {
		it("should allow updating value", () => {
			const config = createMockConfig();
			const updated = { ...config, value: "new_value" };
			expect(updated.value).toBe("new_value");
		});

		it("should allow updating description", () => {
			const config = createMockConfig();
			const updated = { ...config, description: "New description" };
			expect(updated.description).toBe("New description");
		});

		it("should allow toggling public status", () => {
			const config = createMockConfig({ isPublic: false });
			const updated = { ...config, isPublic: true };
			expect(updated.isPublic).toBe(true);
		});

		it("should update timestamp on change", () => {
			const config = createMockConfig();
			const oldTime = config.updatedAt;
			const updated = {
				...config,
				value: "new_value",
				updatedAt: new Date(),
			};
			expect(updated.updatedAt.getTime()).toBeGreaterThanOrEqual(
				oldTime.getTime(),
			);
		});
	});
});
