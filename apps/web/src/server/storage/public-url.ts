/**
 * local driver 展示 URL 归一（S3ACCT-2）。
 *
 * packages 的 getPublicStorageUrl / withOrganizationPublicUrls（红线不动）
 * 统一把存储 path 拼 COS 公网域，local driver 下指向 COS 上不存在的文件，
 * 前端回显断链。本函数作为 apps/web 服务端出口的归一层，仅 local driver
 * 生效：把本 bucket 的 COS 域 URL（含 getPublicStorageUrl 拼出的
 * <cos>/<path> 与 <cos>/api/uploads/file/<bucket>/<path> 两种形态）或裸
 * 存储 path 归一为同源回读相对路径 /api/uploads/file/<bucket>/<path>；
 * S3 driver 原样透传，部署行为零变化。
 */
import { config } from "@community/config";
import { resolveUploadDriver } from "./local-storage";

const LOCAL_READ_PREFIX = "/api/uploads/file";

const endpointHost = (() => {
	try {
		const endpoint = config.storage.endpoints.public;
		return endpoint ? new URL(endpoint).hostname : null;
	} catch {
		return null;
	}
})();

const bucketName = () => config.storage.bucketNames.public;

export const toLocalDisplayUrl = (
	value: string | null | undefined,
): string | null | undefined => {
	if (!value) {
		return value;
	}
	if (resolveUploadDriver() !== "local") {
		return value;
	}
	// 已是同源相对路径（/api/uploads/file/...）原样返回
	if (value.startsWith("/")) {
		return value;
	}

	if (/^https?:\/\//i.test(value)) {
		if (!endpointHost) {
			return value;
		}
		try {
			const url = new URL(value);
			if (url.hostname !== endpointHost) {
				return value; // 外域 URL 原样
			}
			const path = url.pathname.replace(/^\/+/, "");
			const bucket = bucketName();
			// <cos>/<path>：getPublicStorageUrl 拼裸 path 的形态
			if (path.startsWith(`${bucket}/`)) {
				return `${LOCAL_READ_PREFIX}/${path}`;
			}
			// <cos>/api/uploads/file/<bucket>/<path>：拼已归一相对路径的形态
			if (path.startsWith(`api/uploads/file/${bucket}/`)) {
				return `/${path}`;
			}
			// <cos>/<存储 path>（无 bucket 前缀）：按存储 path 归一
			return `${LOCAL_READ_PREFIX}/${bucket}/${path}`;
		} catch {
			return value;
		}
	}

	// 裸存储 path（如 wechat-qr/xxx.png、<orgId>-<uuid>.png）
	return `${LOCAL_READ_PREFIX}/${bucketName()}/${value}`;
};
