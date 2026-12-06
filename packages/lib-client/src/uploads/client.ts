"use client";

import { config } from "@community/config";
import type {
	UploadAllocation,
	UploadAllocationRequest,
} from "@community/lib-shared/uploads/purposes";

const SIGNED_UPLOAD_ENDPOINT = "/api/uploads/signed-upload-url";
const DIRECT_UPLOAD_ENDPOINT = "/api/uploads/direct-upload";

export const buildPublicUrl = (
	path: string,
	publicEndpoint?: string,
	signedUrl?: string,
) => {
	const normalizedPath = path.replace(/^\/+/, "");

	// Prefer explicit endpoint, then config, finally derive from signedUrl origin
	const candidates = [publicEndpoint, config.storage.endpoints.public];

	if (signedUrl) {
		try {
			candidates.push(new URL(signedUrl).origin);
		} catch {
			// ignore invalid URL
		}
	}

	const base = candidates
		.filter(Boolean)
		.map((b) => (b as string).trim().replace(/\/+$/, ""))
		.find((b) => b.length > 0);

	if (!base) {
		// Fail loudly in dev, degrade to relative path in prod to avoid crash
		if (process.env.NODE_ENV !== "production") {
			console.warn(
				"[uploads] public endpoint missing, returning relative URL",
			);
		}
		return `/${normalizedPath}`;
	}

	return `${base}/${normalizedPath}`;
};

const safeParseJson = async (response: Response) => {
	try {
		return await response.json();
	} catch {
		return null;
	}
};

/**
 * 服务端错误体有三种形态：{ error: { message, status } }（完整应用错误处理）、
 * { error: "text" }（裸子路由）、{ message }。只透出字符串字段，绝不把对象
 * stringify——此前 { error: { message } } 走到 `String(error)` 分支，用户看到
 * 的是 "[object Object]"
 */
const extractServerErrorMessage = (
	payload: unknown,
	defaultMessage: string,
): string => {
	if (typeof payload !== "object" || payload === null) {
		return defaultMessage;
	}
	const record = payload as { error?: unknown; message?: unknown };
	const nestedMessage =
		typeof record.error === "object" &&
		record.error !== null &&
		typeof (record.error as { message?: unknown }).message === "string" &&
		(record.error as { message: string }).message.length > 0
			? (record.error as { message: string }).message
			: undefined;
	const errorText =
		typeof record.error === "string" && record.error.length > 0
			? record.error
			: undefined;
	const topMessage =
		typeof record.message === "string" && record.message.length > 0
			? record.message
			: undefined;
	return nestedMessage ?? errorText ?? topMessage ?? defaultMessage;
};

// COM-3：客户端只声明用途，path/bucket 由服务端分配——自报 path 让任何登录用户
// 都能拿到指向已有对象的上传地址，原地覆盖别人的文件
const buildAllocationQuery = (request: UploadAllocationRequest): string => {
	const searchParams = new URLSearchParams();
	searchParams.set("purpose", request.purpose);

	if (request.contentType) {
		searchParams.set("contentType", request.contentType);
	}
	if (request.filename) {
		searchParams.set("filename", request.filename);
	}
	if (request.eventId) {
		searchParams.set("eventId", request.eventId);
	}
	if (request.organizationId) {
		searchParams.set("organizationId", request.organizationId);
	}

	return searchParams.toString();
};

export async function createUploadAllocation(
	request: UploadAllocationRequest,
): Promise<UploadAllocation> {
	const response = await fetch(
		`${SIGNED_UPLOAD_ENDPOINT}?${buildAllocationQuery(request)}`,
		{
			method: "POST",
			credentials: "include",
		},
	);

	if (!response.ok) {
		const payload = await safeParseJson(response);
		throw new Error(extractServerErrorMessage(payload, "获取上传链接失败"));
	}

	const payload = await safeParseJson(response);
	const signedUrl =
		typeof payload?.signedUrl === "string" ? payload.signedUrl : null;
	const path = typeof payload?.path === "string" ? payload.path : null;

	if (!signedUrl || !path) {
		throw new Error("获取上传链接失败");
	}

	const publicUrl =
		typeof payload?.publicUrl === "string" && payload.publicUrl.length > 0
			? payload.publicUrl
			: buildPublicUrl(path, undefined, signedUrl);

	return { signedUrl, publicUrl, path };
}

export async function uploadWithSignedUrlFallback({
	file,
	request,
	publicEndpoint,
}: {
	file: File;
	request: UploadAllocationRequest;
	publicEndpoint?: string;
}): Promise<string> {
	try {
		const allocation = await createUploadAllocation(request);

		const uploadResponse = await fetch(allocation.signedUrl, {
			method: "PUT",
			body: file,
			headers: request.contentType
				? { "Content-Type": request.contentType }
				: undefined,
		});

		if (!uploadResponse.ok) {
			throw new Error("文件上传失败");
		}

		return (
			allocation.publicUrl ??
			buildPublicUrl(
				allocation.path,
				publicEndpoint,
				allocation.signedUrl,
			)
		);
	} catch (error) {
		console.warn(
			"[uploads] Signed URL upload failed, attempting direct upload fallback",
			error,
		);

		try {
			const fallbackFormData = new FormData();
			fallbackFormData.append("file", file);
			fallbackFormData.append("purpose", request.purpose);
			if (request.contentType) {
				fallbackFormData.append("contentType", request.contentType);
			}
			if (request.filename) {
				fallbackFormData.append("filename", request.filename);
			}
			if (request.eventId) {
				fallbackFormData.append("eventId", request.eventId);
			}
			if (request.organizationId) {
				fallbackFormData.append(
					"organizationId",
					request.organizationId,
				);
			}

			const fallbackResponse = await fetch(DIRECT_UPLOAD_ENDPOINT, {
				method: "POST",
				body: fallbackFormData,
				credentials: "include",
			});

			if (!fallbackResponse.ok) {
				const payload = await safeParseJson(fallbackResponse);
				throw new Error(
					extractServerErrorMessage(payload, "文件上传失败"),
				);
			}

			const payload = await safeParseJson(fallbackResponse);
			const fallbackUrlFromResponse =
				(typeof payload?.publicUrl === "string" &&
					payload.publicUrl.length > 0 &&
					payload.publicUrl) ||
				(typeof payload?.fileUrl === "string" &&
					payload.fileUrl.length > 0 &&
					payload.fileUrl) ||
				null;

			return (
				fallbackUrlFromResponse ??
				buildPublicUrl(
					typeof payload?.path === "string" ? payload.path : "",
					publicEndpoint,
				)
			);
		} catch (fallbackError) {
			if (fallbackError instanceof Error) {
				throw fallbackError;
			}

			throw new Error("文件上传失败");
		}
	}
}
