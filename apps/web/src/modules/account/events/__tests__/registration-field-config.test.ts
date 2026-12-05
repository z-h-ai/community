/**
 * Registration Field Config Tests
 *
 * 活动编辑页直接读取 registrationFieldConfig.fields[key]，
 * 历史活动存有不完整配置时必须先补齐，否则页面会在渲染时崩溃。
 */

import { resolveRegistrationFieldConfig } from "@community/lib-shared/events/registration-fields";
import { describe, expect, it } from "vitest";

const ALL_KEYS = [
	"name",
	"userRoleString",
	"currentWorkOn",
	"lifeStatus",
	"bio",
	"phoneNumber",
	"email",
	"wechatId",
	"shippingAddress",
];

describe("resolveRegistrationFieldConfig", () => {
	it("fills in every field key when the stored config only has some of them", () => {
		const resolved = resolveRegistrationFieldConfig({
			template: "MINIMAL",
			fields: { name: { enabled: true, required: true } },
		});

		for (const key of ALL_KEYS) {
			expect(resolved.fields[key]).toBeDefined();
			expect(typeof resolved.fields[key].enabled).toBe("boolean");
			expect(typeof resolved.fields[key].required).toBe("boolean");
		}
		expect(resolved.fields.name).toEqual({ enabled: true, required: true });
		// 缺失的字段沿用模板的默认值
		expect(resolved.fields.phoneNumber).toEqual({
			enabled: true,
			required: true,
		});
		expect(resolved.template).toBe("MINIMAL");
	});

	it("defaults to the FULL template when the config is missing", () => {
		const resolved = resolveRegistrationFieldConfig(null);

		expect(resolved.template).toBe("FULL");
		expect(resolved.fields.name.enabled).toBe(true);
	});

	it("defaults to the FULL template when fields is missing entirely", () => {
		const resolved = resolveRegistrationFieldConfig({ template: "FULL" });

		expect(Object.keys(resolved.fields)).toHaveLength(ALL_KEYS.length);
	});

	it("does not throw on values that are not objects", () => {
		// 接口返回的 JSON 理论上可能是任意形状，这里模拟一个字符串
		const malformed = "unexpected" as unknown as Parameters<
			typeof resolveRegistrationFieldConfig
		>[0];
		const resolved = resolveRegistrationFieldConfig(malformed);

		expect(Object.keys(resolved.fields)).toHaveLength(ALL_KEYS.length);
	});

	it("falls back to template values for malformed switches", () => {
		const resolved = resolveRegistrationFieldConfig({
			fields: {
				name: true,
				bio: { enabled: "yes" },
			} as unknown as Partial<
				Parameters<typeof resolveRegistrationFieldConfig>[0]
			>,
		});

		expect(resolved.fields.name).toEqual({ enabled: true, required: true });
		expect(resolved.fields.bio).toEqual({ enabled: true, required: true });
	});
});
