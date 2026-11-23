"use client";

/**
 * 上传相关 URL 的客户端统一口径（S3ACCT-1 / S3ACCT-2）。
 *
 * - toStorageDisplayUrl：展示 URL 解析。同源回读相对路径（local driver 的
 *   /api/uploads/file/<bucket>/<path>）与绝对 URL 原样，裸存储 path 才拼
 *   storage public 端点（S3 部署语义，与 packages getPublicStorageUrl 对齐）。
 * - toModerationUrl：审核预检 URL。签名接口回传的 publicUrl 在 local driver
 *   下是同源回读相对路径，补 origin 成绝对 URL（moderate-image 的 zod 校验
 *   要求绝对 URL）；S3 driver 下是 COS 绝对地址，原样返回。
 */
import { config } from "@community/config";

export const toStorageDisplayUrl = (
	value: string | null | undefined,
): string | null => {
	if (!value) {
		return null;
	}
	if (
		/^https?:\/\//i.test(value) ||
		value.startsWith("//") ||
		value.startsWith("data:")
	) {
		return value;
	}
	// 同源回读路径（local driver），站点绝对路径原样
	if (value.startsWith("/")) {
		return value;
	}
	return `${config.storage.endpoints.public}/${value}`;
};

export const toModerationUrl = (
	publicUrl: string | undefined,
	bucket: string,
	path: string,
): string => {
	// S3 driver：COS 绝对地址原样
	if (publicUrl && !publicUrl.startsWith("/")) {
		return publicUrl;
	}
	const relative = publicUrl ?? `/api/uploads/file/${bucket}/${path}`;
	if (typeof window === "undefined") {
		return relative;
	}
	return `${window.location.origin}${relative}`;
};
