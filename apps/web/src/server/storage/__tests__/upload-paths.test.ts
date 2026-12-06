import type { UploadPurpose } from "@community/lib-shared/uploads/purposes";
import { describe, expect, it } from "vitest";
import { SAFE_ID, UploadPathError, allocateUploadPath } from "../upload-paths";
import type { UploadPathInput } from "../upload-paths";

/**
 * COM-3：服务端按用途分配上传 key。
 *
 * 客户端自报 path 的入口已移除（知道已有对象的公开地址即可原地覆盖别人文件）。
 * 本文件锁定分配规则：key 模板（目录约定被对象回收链 / 照片端点依赖，不能改）、
 * id 字段安全字符集、扩展名优先级（contentType > filename 白名单扩展名 > 无扩
 * 展名）、以及 id 恰好含敏感词子串时不会被误伤。
 */

const UUID_PATTERN =
	"[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";

const USER_ID = "user-1";
const EVENT_ID = "evt-1";
const ORGANIZATION_ID = "org-1";

// 每个用途一条：input 覆盖必需 id 与 contentType/filename 两种扩展名来源
const PURPOSE_CASES: Array<{
	purpose: UploadPurpose;
	input: Partial<UploadPathInput>;
	expectedPattern: RegExp;
}> = [
	{
		purpose: "avatar",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(`^${USER_ID}-${UUID_PATTERN}\\.png$`),
	},
	{
		purpose: "organization-logo",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(
			`^${ORGANIZATION_ID}-${UUID_PATTERN}\\.png$`,
		),
	},
	{
		purpose: "organization-cover",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(
			`^cover-${ORGANIZATION_ID}-${UUID_PATTERN}\\.png$`,
		),
	},
	{
		purpose: "wechat-qr",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(
			`^wechat-qr/${USER_ID}-${UUID_PATTERN}\\.png$`,
		),
	},
	{
		purpose: "project-screenshot",
		input: { contentType: "image/jpeg" },
		expectedPattern: new RegExp(
			`^public/project-screenshots/${UUID_PATTERN}\\.jpg$`,
		),
	},
	{
		purpose: "image",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(`^public/${UUID_PATTERN}\\.png$`),
	},
	{
		purpose: "gallery-image",
		input: { contentType: "image/webp" },
		expectedPattern: new RegExp(
			`^public/event-photos/${UUID_PATTERN}\\.webp$`,
		),
	},
	{
		purpose: "rich-text",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(`^event-content/${UUID_PATTERN}\\.png$`),
	},
	{
		purpose: "submission-attachment",
		input: { contentType: "application/pdf" },
		expectedPattern: new RegExp(
			`^events/${EVENT_ID}/submissions/${UUID_PATTERN}\\.pdf$`,
		),
	},
	{
		purpose: "custom-field-file",
		input: { contentType: "application/pdf" },
		expectedPattern: new RegExp(
			`^events/${EVENT_ID}/custom-fields/${EVENT_ID}-${UUID_PATTERN}\\.pdf$`,
		),
	},
	{
		purpose: "page-snapshot",
		input: { contentType: "image/png" },
		expectedPattern: new RegExp(
			`^events/${EVENT_ID}/submissions/page-snapshot/${EVENT_ID}-${UUID_PATTERN}\\.png$`,
		),
	},
	{
		purpose: "event-photo",
		input: { contentType: "image/jpeg" },
		expectedPattern: new RegExp(
			`^events/${EVENT_ID}/photos/${UUID_PATTERN}\\.jpg$`,
		),
	},
];

const buildInput = (
	overrides: Partial<UploadPathInput> & { purpose: UploadPurpose },
): UploadPathInput => ({
	userId: USER_ID,
	contentType: undefined,
	filename: undefined,
	eventId: EVENT_ID,
	organizationId: ORGANIZATION_ID,
	...overrides,
});

// allocateUploadPath 应抛 UploadPathError 时返回捕获到的错误，否则让用例失败
const captureAllocationError = (input: UploadPathInput): UploadPathError => {
	try {
		allocateUploadPath(input);
	} catch (error) {
		return error as UploadPathError;
	}
	throw new Error(
		`expected allocateUploadPath to throw for purpose "${input.purpose}"`,
	);
};

describe("allocateUploadPath（COM-3 服务端分配上传 key）", () => {
	it.each(
		PURPOSE_CASES.map((testCase) => [testCase.purpose, testCase] as const),
	)("purpose=%s 按 key 模板分配", (_purpose, testCase) => {
		const key = allocateUploadPath(
			buildInput({ purpose: testCase.purpose, ...testCase.input }),
		);
		expect(key).toMatch(testCase.expectedPattern);
	});

	it("contentType 与 filename 同时给出时 contentType 决定扩展名（image/jpeg + x.webp → .jpg）", () => {
		const key = allocateUploadPath(
			buildInput({
				purpose: "image",
				contentType: "image/jpeg",
				filename: "x.webp",
			}),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}\\.jpg$`));
	});

	it("无 contentType 时用 filename 的白名单扩展名并小写（PHOTO.PNG → .png）", () => {
		const key = allocateUploadPath(
			buildInput({ purpose: "image", filename: "PHOTO.PNG" }),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}\\.png$`));
	});

	it("filename 无扩展名 → 无扩展名", () => {
		const key = allocateUploadPath(
			buildInput({ purpose: "image", filename: "no-extension" }),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}$`));
	});

	// 浏览器对部分类型不报 MIME（file.type === ""）：此前一律丢扩展名，下载后
	// 文件名失去后缀。现在无 contentType 时保留安全的短字母数字扩展名，仅拒绝
	// 活动内容扩展名（html/svg/js 等，可被直接执行或渲染）
	it("无 contentType 时保留文件名的安全扩展名（design.sketch → .sketch）", () => {
		const key = allocateUploadPath(
			buildInput({ purpose: "image", filename: "design.sketch" }),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}\\.sketch$`));
	});

	it("无 contentType 时扩展名小写化（PHOTO.JPG → .jpg）", () => {
		const key = allocateUploadPath(
			buildInput({ purpose: "image", filename: "PHOTO.JPG" }),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}\\.jpg$`));
	});

	it("无 contentType 时活动内容扩展名 → UploadPathError（x.html）", () => {
		const error = captureAllocationError(
			buildInput({ purpose: "image", filename: "x.html" }),
		);
		expect(error).toBeInstanceOf(UploadPathError);
		expect(error.status).toBe(400);
		expect(error.message).toContain(".html");
	});

	it("无 contentType 时超长扩展名（>10 字符）→ 无扩展名", () => {
		const key = allocateUploadPath(
			buildInput({ purpose: "image", filename: "x.abcdefghijklmnop" }),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}$`));
	});

	it("无 contentType 时非活动内容的扩展名照常保留（payload.exe → .exe，仅黑名单被拒）", () => {
		const key = allocateUploadPath(
			buildInput({ purpose: "image", filename: "payload.exe" }),
		);
		expect(key).toMatch(new RegExp(`^public/${UUID_PATTERN}\\.exe$`));
	});

	it("非法 contentType → UploadPathError（400，报出类型）", () => {
		const error = captureAllocationError(
			buildInput({
				purpose: "image",
				contentType: "application/x-unknown",
			}),
		);
		expect(error).toBeInstanceOf(UploadPathError);
		expect(error.status).toBe(400);
		expect(error.message).toContain("application/x-unknown");
	});

	it("活动用途缺 eventId → UploadPathError（400，报出字段名）", () => {
		const error = captureAllocationError(
			buildInput({ purpose: "event-photo", eventId: undefined }),
		);
		expect(error).toBeInstanceOf(UploadPathError);
		expect(error.status).toBe(400);
		expect(error.message).toContain("eventId");
	});

	it("组织用途缺 organizationId → UploadPathError（400，报出字段名）", () => {
		const error = captureAllocationError(
			buildInput({
				purpose: "organization-logo",
				organizationId: undefined,
			}),
		);
		expect(error).toBeInstanceOf(UploadPathError);
		expect(error.status).toBe(400);
		expect(error.message).toContain("organizationId");
	});

	it.each([
		["userId", "a/b"],
		["userId", ".."],
		["userId", ""],
		["userId", "a".repeat(65)],
		["eventId", "a/b"],
		["eventId", ".."],
		["eventId", ""],
		["eventId", "a".repeat(65)],
		["organizationId", "a/b"],
		["organizationId", ".."],
		["organizationId", ""],
		["organizationId", "a".repeat(65)],
	])(
		"%s 含 /、..、空串或超过 64 字符 → UploadPathError（报出字段名）",
		(field, value) => {
			const input = buildInput({
				purpose: "event-photo",
				eventId: EVENT_ID,
			});
			const withOverride = {
				...input,
				[field]: value,
			} as UploadPathInput;
			// organizationId 非活动用途不需要，但给非法值同样要报
			if (field === "organizationId") {
				withOverride.purpose = "organization-cover";
			}
			const error = captureAllocationError(withOverride);
			expect(error).toBeInstanceOf(UploadPathError);
			expect(error.status).toBe(400);
			expect(error.message).toContain(field);
		},
	);

	it("同一输入两次分配产生不同 key（uuid 保证不覆盖既有对象）", () => {
		const first = allocateUploadPath(buildInput({ purpose: "image" }));
		const second = allocateUploadPath(buildInput({ purpose: "image" }));
		expect(first).not.toBe(second);
	});

	// 敏感词黑名单随客户端自报路径一起移除了（回读/直传/删除链只用 isValidObjectKey
	// 做结构校验）；cuid 由随机小写字母数字组成，约千分之一的 id 会恰好含 "key"，
	// 这种 id 的上传不能因此 500
	it.each([
		["avatar", { userId: "user-key-1" }, /^user-key-1-[0-9a-f-]{36}\.png$/],
		[
			"event-photo",
			{ eventId: "evt-config-9" },
			/^events\/evt-config-9\/photos\/[0-9a-f-]{36}\.png$/,
		],
		[
			"organization-cover",
			{ organizationId: "org-secret-1" },
			/^cover-org-secret-1-[0-9a-f-]{36}\.png$/,
		],
	] as const)(
		"id 里恰好含黑名单子串时仍能分配：%s",
		(purpose, override, pattern) => {
			const key = allocateUploadPath(
				buildInput({ purpose, ...override, contentType: "image/png" }),
			);
			expect(key).toMatch(pattern);
		},
	);

	it("SAFE_ID 只接受 [A-Za-z0-9_-] 且长度 1-64", () => {
		expect(SAFE_ID.test(USER_ID)).toBe(true);
		expect(SAFE_ID.test("A_b-9")).toBe(true);
		expect(SAFE_ID.test("a".repeat(64))).toBe(true);
		expect(SAFE_ID.test("a".repeat(65))).toBe(false);
		expect(SAFE_ID.test("")).toBe(false);
		expect(SAFE_ID.test("a.b")).toBe(false);
		expect(SAFE_ID.test("a/b")).toBe(false);
	});
});
