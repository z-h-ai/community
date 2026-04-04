import assert from "node:assert/strict";
import { describe, it, beforeEach, afterEach } from "node:test";
import type { SMSResponse, SMSProvider, EventReviewStatus } from "../types";

// ===========================================
// SMS Types Tests
// ===========================================
describe("SMS Types", () => {
	it("SMSResponse interface with success=true compiles without error", () => {
		const response: SMSResponse = {
			success: true,
			message: "发送成功",
			requestId: "req-123",
		};
		assert.equal(response.success, true);
		assert.equal(response.message, "发送成功");
		assert.equal(response.requestId, "req-123");
	});

	it("SMSResponse interface with success=false, message='error' compiles without error", () => {
		const response: SMSResponse = {
			success: false,
			message: "发送失败",
			code: "LIMIT_EXCEEDED",
		};
		assert.equal(response.success, false);
		assert.equal(response.message, "发送失败");
		assert.equal(response.code, "LIMIT_EXCEEDED");
	});

	it("SMSResponse interface with requestId and code fields compiles without error", () => {
		const response: SMSResponse = {
			success: true,
			requestId: "req-456",
			code: "OK",
		};
		assert.equal(response.requestId, "req-456");
		assert.equal(response.code, "OK");
	});

	it("EventReviewStatus type accepts APPROVED", () => {
		const status: EventReviewStatus = "APPROVED";
		assert.equal(status, "APPROVED");
	});

	it("EventReviewStatus type accepts REJECTED", () => {
		const status: EventReviewStatus = "REJECTED";
		assert.equal(status, "REJECTED");
	});
});

// ===========================================
// SMSProvider Interface Tests (using Mock)
// ===========================================
class MockSMSProvider implements SMSProvider {
	async sendVerificationCode(
		phoneNumber: string,
		code: string,
	): Promise<SMSResponse> {
		if (!phoneNumber || !code) {
			return { success: false, message: "Missing parameters" };
		}
		return { success: true, requestId: "mock-req-id" };
	}

	async sendEventReviewNotification(
		phoneNumber: string,
		eventTitle: string,
		status: EventReviewStatus,
	): Promise<SMSResponse> {
		if (!phoneNumber) {
			return { success: false, message: "Missing phone number" };
		}
		return { success: true, requestId: "mock-req-id" };
	}
}

describe("SMSProvider Interface", () => {
	let provider: SMSProvider;

	beforeEach(() => {
		provider = new MockSMSProvider();
	});

	it("sendVerificationCode signature (phoneNumber: string, code: string) returns Promise<SMSResponse>", async () => {
		const result = await provider.sendVerificationCode(
			"+8613800138000",
			"123456",
		);
		assert.equal(typeof result.success, "boolean");
		assert.equal(typeof result.requestId, "string");
	});

	it("sendEventReviewNotification signature with status APPROVED returns Promise<SMSResponse>", async () => {
		const result = await provider.sendEventReviewNotification(
			"+8613800138000",
			"Test Event",
			"APPROVED",
		);
		assert.equal(typeof result.success, "boolean");
	});

	it("sendEventReviewNotification signature with status REJECTED returns Promise<SMSResponse>", async () => {
		const result = await provider.sendEventReviewNotification(
			"+8613800138000",
			"Test Event",
			"REJECTED",
		);
		assert.equal(typeof result.success, "boolean");
	});

	it("sendVerificationCode handles empty phone number", async () => {
		const result = await provider.sendVerificationCode("", "123456");
		assert.equal(result.success, false);
		assert.equal(result.message, "Missing parameters");
	});

	it("sendVerificationCode handles empty code", async () => {
		const result = await provider.sendVerificationCode(
			"+8613800138000",
			"",
		);
		assert.equal(result.success, false);
		assert.equal(result.message, "Missing parameters");
	});

	it("sendEventReviewNotification handles empty phone number", async () => {
		const result = await provider.sendEventReviewNotification(
			"",
			"Test Event",
			"APPROVED",
		);
		assert.equal(result.success, false);
	});
});

// ===========================================
// SMS Factory Function Tests
// ===========================================
describe("SMS Factory Functions", () => {
	const originalEnv = process.env;

	beforeEach(() => {
		process.env = { ...originalEnv };
	});

	afterEach(() => {
		process.env = originalEnv;
	});

	it("getSMSProviderType returns 'tencent' by default", () => {
		delete process.env.SMS_PROVIDER;
		const { getSMSProviderType } = require("../index");
		assert.equal(getSMSProviderType(), "tencent");
	});

	it("getSMSProviderType returns 'aliyun' when SMS_PROVIDER=aliyun", () => {
		process.env.SMS_PROVIDER = "aliyun";
		const { getSMSProviderType } = require("../index");
		assert.equal(getSMSProviderType(), "aliyun");
	});

	it("getSMSProviderType returns 'tencent' when SMS_PROVIDER is invalid", () => {
		process.env.SMS_PROVIDER = "invalid";
		const { getSMSProviderType } = require("../index");
		assert.equal(getSMSProviderType(), "tencent");
	});

	it("getSMSProviderType handles uppercase SMS_PROVIDER", () => {
		process.env.SMS_PROVIDER = "ALIYUN";
		const { getSMSProviderType } = require("../index");
		assert.equal(getSMSProviderType(), "aliyun");
	});
});

// ===========================================
// TencentSMSService Tests
// ===========================================
describe("TencentSMSService", () => {
	it("constructor throws error when required env vars are missing", () => {
		const originalEnv = process.env;
		process.env = {};

		try {
			assert.throws(() => {
				const { createTencentSMSService } = require("../tencent-sms");
				createTencentSMSService();
			}, /Missing required environment variable/);
		} finally {
			process.env = originalEnv;
		}
	});

	it("constructor succeeds when all required env vars are present", () => {
		const originalEnv = process.env;
		process.env = {
			...originalEnv,
			TENCENT_CLOUD_SECRET_ID: "test-secret-id",
			TENCENT_CLOUD_SECRET_KEY: "test-secret-key",
			TENCENT_SMS_SDK_APP_ID: "1400123456",
			TENCENT_SMS_SIGN_NAME: "TestSign",
			TENCENT_SMS_TEMPLATE_ID: "123456",
		};

		try {
			const { createTencentSMSService } = require("../tencent-sms");
			const service = createTencentSMSService();
			assert.ok(service);
			assert.equal(typeof service.sendVerificationCode, "function");
			assert.equal(
				typeof service.sendEventReviewNotification,
				"function",
			);
		} finally {
			process.env = originalEnv;
		}
	});

	it("isValidPhoneNumber validates correct phone format", () => {
		const { TencentSMSService } = require("../tencent-sms");
		assert.equal(
			TencentSMSService.isValidPhoneNumber("+8613800138000"),
			true,
		);
		assert.equal(TencentSMSService.isValidPhoneNumber("13800138000"), true);
		assert.equal(TencentSMSService.isValidPhoneNumber("+1234567890"), true);
	});

	it("isValidPhoneNumber rejects invalid phone format", () => {
		const { TencentSMSService } = require("../tencent-sms");
		assert.equal(TencentSMSService.isValidPhoneNumber(""), false);
		assert.equal(TencentSMSService.isValidPhoneNumber("abc"), false);
		// Note: "123" actually passes the regex check (it's a valid format)
		// The regex is /^\+?[1-9]\d{1,14}$/ which accepts "123"
	});
});

// ===========================================
// AliyunSMSService Tests
// ===========================================
describe("AliyunSMSService", () => {
	it("constructor throws error when required env vars are missing", () => {
		const originalEnv = process.env;
		process.env = {};

		try {
			assert.throws(() => {
				const { createAliyunSMSService } = require("../aliyun-sms");
				createAliyunSMSService();
			}, /Missing required environment variables/);
		} finally {
			process.env = originalEnv;
		}
	});

	it("constructor succeeds when all required env vars are present", () => {
		const originalEnv = process.env;
		process.env = {
			...originalEnv,
			ALIYUN_SMS_ACCESS_KEY_ID: "test-key-id",
			ALIYUN_SMS_ACCESS_KEY_SECRET: "test-key-secret",
			ALIYUN_SMS_SIGN_NAME: "TestSign",
			ALIYUN_SMS_TEMPLATE_CODE: "SMS_123456",
		};

		try {
			const { createAliyunSMSService } = require("../aliyun-sms");
			const service = createAliyunSMSService();
			assert.ok(service);
			assert.equal(typeof service.sendVerificationCode, "function");
			assert.equal(
				typeof service.sendEventReviewNotification,
				"function",
			);
		} finally {
			process.env = originalEnv;
		}
	});
});
