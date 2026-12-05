/**
 * 存储对象引用解析与删除工具（DEF-SHELL-002 B3）。
 *
 * 删除链此前只清 DB 行不触对象存储（uploads 域也无 DELETE 端点），对象存储
 * 遗留孤儿文件只增不减（FINAL-REPORT §五 DEP-4）。本模块统一两件事：
 *
 * 1. 把 DB 里落库的引用值（S3 绝对 URL / local driver 同源相对路径 / 裸
 *    storage path）还原为 bucket 内 storage path，供删除与属主比对共用；
 * 2. 按 driver 分支删除对象（S3 → deleteFileFromS3，local → deleteLocalUpload），
 *    供 uploads DELETE 端点与删除链后置清理共用。
 *
 * 仅当引用值指向本站托管的存储对象（local 回读路由 / 已配置的存储 endpoint /
 * 裸 storage path）时才视为受管对象；外部链接（GitHub、飞书文档等）一律不删。
 */
import { config } from "@community/config";
import { deleteFileFromS3 } from "@community/lib-server/storage";
import { deleteLocalUpload, resolveUploadDriver } from "./local-storage";

// local driver 公开回读路由前缀（与 local-storage.ts localUploadUrl 对齐）
export const LOCAL_UPLOAD_PATH_MARKER = "/api/uploads/file/";

// 与 uploads.ts buildPublicUrl 同源的候选 endpoint，用于判定绝对 URL 是否
// 指向本站托管的对象存储
const managedUrlHosts = new Set<string>();
for (const candidate of [
	config.storage.endpoints.public,
	process.env.NEXT_PUBLIC_S3_ENDPOINT,
	process.env.S3_PUBLIC_ENDPOINT,
	process.env.S3_ENDPOINT,
]) {
	const trimmed = candidate?.trim();
	if (!trimmed) {
		continue;
	}
	try {
		managedUrlHosts.add(new URL(trimmed).host.toLowerCase());
	} catch {
		// 非法 endpoint 配置忽略（buildPublicUrl 同样容忍）
	}
}

const isManagedUrl = (value: string): boolean => {
	try {
		return managedUrlHosts.has(new URL(value).host.toLowerCase());
	} catch {
		return false;
	}
};

/**
 * 把 DB 落库的引用值还原为 bucket 内 storage path。
 *
 * - `https://endpoint/<bucket>/<path>` → `<path>`
 * - `/api/uploads/file/<bucket>/<path>` → `<path>`
 * - `<bucket>/<path>` / `<path>` → `<path>`
 *
 * 非受管对象（外部 URL、空值）返回 null。
 */
export const resolveStorageReference = (
	value: string | null | undefined,
	bucket: string,
): string | null => {
	const trimmed = value?.trim();
	if (!trimmed) {
		return null;
	}

	let candidate = trimmed;
	if (candidate.startsWith(LOCAL_UPLOAD_PATH_MARKER)) {
		candidate = candidate.slice(LOCAL_UPLOAD_PATH_MARKER.length);
	} else if (/^https?:\/\//i.test(candidate)) {
		if (!isManagedUrl(candidate)) {
			return null;
		}
		try {
			candidate = new URL(candidate).pathname;
		} catch {
			return null;
		}
	}

	const normalized = candidate.replace(/^\/+/, "");
	if (!normalized) {
		return null;
	}
	if (normalized.startsWith(`${bucket}/`)) {
		return normalized.slice(bucket.length + 1) || null;
	}
	return normalized;
};

/** DB 引用值是否指向 bucket 下的 storagePath */
export const storageReferenceMatches = (
	value: string | null | undefined,
	bucket: string,
	storagePath: string,
): boolean => resolveStorageReference(value, bucket) === storagePath;

/**
 * 引用值是否指向活动 <eventId> 目录下的受管对象（events/<eventId>/ 前缀）。
 *
 * 兼容三种引用形态：local 回读路径 `/api/uploads/file/<bucket>/<key>`、
 * 受管域名的绝对地址、裸 storage path。提交删除链用它过滤附件/截图清单——
 * 这些引用是客户端可传字段，历史上可能指向本站任意对象，直接删除会成为
 * 越权删除原语；合法上传都落在 `events/<eventId>/submissions|custom-fields/` 下。
 */
export const isEventObjectUrl = (
	value: string | null | undefined,
	eventId: string,
	bucket: string,
): boolean => {
	const storagePath = resolveStorageReference(value, bucket);
	if (!storagePath) {
		return false;
	}
	return storagePath.startsWith(`events/${eventId}/`);
};

/**
 * 按引用值删除存储对象。返回 false 表示引用非受管对象或 local 文件不存在；
 * S3 分支删除失败会抛错由调用方决定是否吞掉。
 */
export const deleteStoredObject = async (
	value: string | null | undefined,
	options: { bucket: string },
): Promise<boolean> => {
	const storagePath = resolveStorageReference(value, options.bucket);
	if (!storagePath) {
		return false;
	}

	if (resolveUploadDriver() === "local") {
		return (await deleteLocalUpload(options.bucket, storagePath)) === true;
	}

	await deleteFileFromS3(storagePath, { bucket: options.bucket });
	return true;
};

export interface BestEffortCleanupResult {
	deleted: number;
	failed: number;
	skipped: number;
}

/**
 * 删除链后置批量清理：DB 事务已提交后的对象回收，失败只记日志不回滚业务
 * （对象残留可由盘点脚本兜底，业务删除不能因存储抖动而失败）。
 */
export const deleteStoredObjectsBestEffort = async (
	values: Array<string | null | undefined>,
	options: { bucket: string },
	log: {
		warn: (message: string, details?: unknown) => void;
	},
): Promise<BestEffortCleanupResult> => {
	const result: BestEffortCleanupResult = {
		deleted: 0,
		failed: 0,
		skipped: 0,
	};

	for (const value of values) {
		if (!value) {
			continue;
		}
		try {
			if (await deleteStoredObject(value, { bucket: options.bucket })) {
				result.deleted += 1;
			} else {
				result.skipped += 1;
			}
		} catch (error) {
			result.failed += 1;
			log.warn("Failed to clean up storage object", { value, error });
		}
	}

	return result;
};
