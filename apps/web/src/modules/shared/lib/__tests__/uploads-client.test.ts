import {
	createUploadAllocation,
	uploadWithSignedUrlFallback,
} from "@community/lib-client/uploads/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * COM-3：客户端上传助手（@community/lib-client/uploads/client）。
 *
 * 锁定两件事：服务端 400/4xx 错误体的三种形态
 * （{ error: { message, status } } / { error: "text" } / { message }）都要把
 * 人类可读的 message 透出给用户，绝不出现 "[object Object]"；
 * uploadWithSignedUrlFallback 把 purpose/eventId/organizationId/contentType/
 * filename 同时带进分配 query 与 direct-upload 兜底 FormData（服务端按用途分配
 * key，缺 purpose 会直接 400）。
 */

const fetchMock = vi.hoisted(() => vi.fn());

beforeEach(() => {
	vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
	vi.unstubAllGlobals();
	fetchMock.mockReset();
});

const jsonResponse = (body: unknown, ok = true) => ({
	ok,
	json: async () => body,
});

describe("createUploadAllocation 错误透出", () => {
	it.each([
		[
			"完整应用错误体 { error: { message, status } }",
			{
				error: {
					message: "Content type not allowed: image/svg+xml",
					status: 400,
				},
			},
			"Content type not allowed: image/svg+xml",
		],
		[
			'裸子路由错误体 { error: "text" }',
			{ error: "S3 storage not configured: S3_ENDPOINT" },
			"S3 storage not configured: S3_ENDPOINT",
		],
		[
			"顶层 message",
			{ message: "Authentication required" },
			"Authentication required",
		],
	] as const)("%s → 报出可读 message", async (_name, body, expected) => {
		fetchMock.mockResolvedValueOnce(jsonResponse(body, false));
		await expect(
			createUploadAllocation({ purpose: "image" }),
		).rejects.toThrow(expected);
	});

	it("错误体没有可用字段 → 默认文案，而不是 [object Object]", async () => {
		fetchMock.mockResolvedValueOnce(
			jsonResponse({ error: { status: 400 } }, false),
		);
		await expect(
			createUploadAllocation({ purpose: "image" }),
		).rejects.toThrow("获取上传链接失败");
	});

	it("分配 query 带 purpose/contentType/filename/eventId/organizationId（缺省项不出现）", async () => {
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				signedUrl: "https://s3.example.com/put",
				publicUrl: "https://cdn.example.com/public/x.png",
				path: "public/x.png",
			}),
		);
		await createUploadAllocation({
			purpose: "submission-attachment",
			contentType: "application/pdf",
			filename: "deck.pdf",
			eventId: "evt-9",
		});
		const url = new URL(
			fetchMock.mock.calls[0]?.[0] as string,
			"https://placeholder.local",
		);
		expect(url.pathname).toBe("/api/uploads/signed-upload-url");
		expect(url.searchParams.get("purpose")).toBe("submission-attachment");
		expect(url.searchParams.get("contentType")).toBe("application/pdf");
		expect(url.searchParams.get("filename")).toBe("deck.pdf");
		expect(url.searchParams.get("eventId")).toBe("evt-9");
		expect(url.searchParams.has("organizationId")).toBe(false);
	});
});

describe("uploadWithSignedUrlFallback 兜底链路", () => {
	it("PUT 失败后走 direct-upload：FormData 带 file 与用途字段，返回 publicUrl", async () => {
		const file = new File([Buffer.from("pdf-bytes")], "deck.pdf", {
			type: "application/pdf",
		});

		// 1) 分配成功（local driver 形态：同源 signedUrl 带 query token）
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				signedUrl:
					"/api/uploads/file/bucket/events/evt-9/submissions/x.pdf?t=token",
				publicUrl:
					"/api/uploads/file/bucket/events/evt-9/submissions/x.pdf",
				path: "events/evt-9/submissions/x.pdf",
			}),
		);
		// 2) PUT 直传失败 → 触发兜底
		fetchMock.mockResolvedValueOnce({ ok: false });
		// 3) direct-upload 兜底成功
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				fileUrl:
					"/api/uploads/file/bucket/events/evt-9/submissions/y.pdf",
				publicUrl:
					"/api/uploads/file/bucket/events/evt-9/submissions/y.pdf",
				path: "events/evt-9/submissions/y.pdf",
			}),
		);

		const url = await uploadWithSignedUrlFallback({
			file,
			request: {
				purpose: "submission-attachment",
				contentType: "application/pdf",
				filename: "deck.pdf",
				eventId: "evt-9",
				organizationId: "org-5",
			},
		});
		expect(url).toBe(
			"/api/uploads/file/bucket/events/evt-9/submissions/y.pdf",
		);

		// 分配请求：POST，query 带全部用途字段
		const [allocationUrl, allocationInit] = fetchMock.mock.calls[0] as [
			string,
			RequestInit,
		];
		expect(allocationInit.method).toBe("POST");
		const query = new URL(allocationUrl, "https://placeholder.local");
		expect(query.pathname).toBe("/api/uploads/signed-upload-url");
		expect(query.searchParams.get("purpose")).toBe("submission-attachment");
		expect(query.searchParams.get("contentType")).toBe("application/pdf");
		expect(query.searchParams.get("filename")).toBe("deck.pdf");
		expect(query.searchParams.get("eventId")).toBe("evt-9");
		expect(query.searchParams.get("organizationId")).toBe("org-5");

		// 直传请求：PUT 到 signedUrl
		const [putUrl, putInit] = fetchMock.mock.calls[1] as [
			string,
			RequestInit,
		];
		expect(putInit.method).toBe("PUT");
		expect(putUrl).toBe(
			"/api/uploads/file/bucket/events/evt-9/submissions/x.pdf?t=token",
		);

		// 兜底请求：POST direct-upload，FormData 带同样的用途字段 + file 本体
		const [fallbackUrl, fallbackInit] = fetchMock.mock.calls[2] as [
			string,
			RequestInit,
		];
		expect(fallbackUrl).toBe("/api/uploads/direct-upload");
		expect(fallbackInit.method).toBe("POST");
		const form = fallbackInit.body as FormData;
		expect(form.get("file")).toBe(file);
		expect(form.get("purpose")).toBe("submission-attachment");
		expect(form.get("contentType")).toBe("application/pdf");
		expect(form.get("filename")).toBe("deck.pdf");
		expect(form.get("eventId")).toBe("evt-9");
		expect(form.get("organizationId")).toBe("org-5");
	});

	it("兜底 400 也要透出服务端 message（不出现 [object Object]）", async () => {
		const file = new File([Buffer.from("x")], "a.png", {
			type: "image/png",
		});
		// 1) 分配成功
		fetchMock.mockResolvedValueOnce(
			jsonResponse({
				signedUrl: "/api/uploads/file/b/public/x.pdf?t=token",
				publicUrl: "/api/uploads/file/b/public/x.pdf",
				path: "public/x.pdf",
			}),
		);
		// 2) PUT 失败
		fetchMock.mockResolvedValueOnce({ ok: false });
		// 3) 兜底失败：完整应用错误体
		fetchMock.mockResolvedValueOnce(
			jsonResponse(
				{
					error: {
						message: "eventId is required for upload purpose",
						status: 400,
					},
				},
				false,
			),
		);

		await expect(
			uploadWithSignedUrlFallback({
				file,
				request: { purpose: "event-photo", eventId: "evt-1" },
			}),
		).rejects.toThrow("eventId is required for upload purpose");
	});
});
