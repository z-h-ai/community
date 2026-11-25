/**
 * 本地上传存储 driver（dev fallback，UPLOAD_DRIVER=local）。
 *
 * S3 env 未配置时（dev 常态，v3.1 的 503 守卫导致上传整体不可用），uploads
 * 路由把文件落到 apps/web/.data/uploads/<bucket>/<path>，经
 * PUT/GET /api/uploads/file/<bucket>/<path> 直传/回读，前端 signedUrl PUT +
 * publicUrl 展示流程零改动。packages/lib-server 的 storage 保持红线不动。
 */
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";

const S3_REQUIRED_ENV_KEYS = [
	"S3_ENDPOINT",
	"S3_ACCESS_KEY_ID",
	"S3_SECRET_ACCESS_KEY",
] as const;

export type UploadDriver = "local" | "s3";

// UPLOAD_DRIVER 显式优先（=s3 时 env 缺失仍走 S3 分支的 503 守卫，不静默降级）；
// 未设时按 S3 env 齐缺自动判定
export const resolveUploadDriver = (): UploadDriver => {
	const explicit = process.env.UPLOAD_DRIVER?.trim().toLowerCase();
	if (explicit === "local" || explicit === "s3") {
		return explicit;
	}
	for (const key of S3_REQUIRED_ENV_KEYS) {
		const value = process.env[key];
		if (!value || value.trim().length === 0) {
			return "local";
		}
	}
	return "s3";
};

// 本地存储根目录：next dev 的 cwd 即 apps/web
const LOCAL_UPLOAD_ROOT = path.join(process.cwd(), ".data", "uploads");

// local driver 的公开访问 URL（同源相对路径，经 /uploads/file 路由回读）
export const localUploadUrl = (bucket: string, filePath: string): string =>
	`/api/uploads/file/${bucket}/${filePath.replace(/^\/+/, "")}`;

// 解析并守住本地落盘路径：拒绝路径穿越，resolve 后必须仍在 bucket 根内
//（bucket 本身已由路由层 ALLOWED_BUCKETS 白名单保证）
const resolveLocalKey = (bucket: string, filePath: string): string | null => {
	if (
		filePath.includes("..") ||
		filePath.includes("\\") ||
		filePath.startsWith("/")
	) {
		return null;
	}
	const bucketRoot = path.resolve(LOCAL_UPLOAD_ROOT, bucket);
	const resolved = path.resolve(bucketRoot, filePath);
	if (!resolved.startsWith(`${bucketRoot}${path.sep}`)) {
		return null;
	}
	return resolved;
};

// 写盘成功返回绝对路径，路径非法返回 null（由调用方决定映射哪个 4xx）
export const writeLocalUpload = async (
	bucket: string,
	filePath: string,
	body: Buffer,
): Promise<string | null> => {
	const resolved = resolveLocalKey(bucket, filePath);
	if (!resolved) {
		return null;
	}
	await mkdir(path.dirname(resolved), { recursive: true });
	await writeFile(resolved, body);
	return resolved;
};

// 文件不存在或路径非法均返回 null
export const readLocalUpload = async (
	bucket: string,
	filePath: string,
): Promise<Buffer | null> => {
	const resolved = resolveLocalKey(bucket, filePath);
	if (!resolved) {
		return null;
	}
	try {
		return await readFile(resolved);
	} catch {
		return null;
	}
};

// DEF-SHELL-002（B3）：删除本地对象，补齐 local driver 的删除链。
// 路径非法返回 null；文件不存在返回 false；删除成功返回 true
export const deleteLocalUpload = async (
	bucket: string,
	filePath: string,
): Promise<boolean | null> => {
	const resolved = resolveLocalKey(bucket, filePath);
	if (!resolved) {
		return null;
	}
	try {
		await unlink(resolved);
		return true;
	} catch {
		return false;
	}
};

// 按扩展名推断回读 MIME（存盘不落 sidecar，未知类型 octet-stream）
const EXTENSION_MIME: Record<string, string> = {
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".webp": "image/webp",
	".gif": "image/gif",
	".pdf": "application/pdf",
	".txt": "text/plain",
	".zip": "application/zip",
	".ppt": "application/vnd.ms-powerpoint",
	".pptx":
		"application/vnd.openxmlformats-officedocument.presentationml.presentation",
	".doc": "application/msword",
	".docx":
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
	".xls": "application/vnd.ms-excel",
	".xlsx":
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
	".mp4": "video/mp4",
	".mov": "video/quicktime",
	".avi": "video/x-msvideo",
	".mp3": "audio/mpeg",
	".wav": "audio/wav",
};

export const guessLocalContentType = (filePath: string): string =>
	EXTENSION_MIME[path.extname(filePath).toLowerCase()] ??
	"application/octet-stream";

// local driver 消费侧还原：packages 红线内的 withOrganizationPublicUrls
//（lib-shared/storage/url）对相对路径一律拼 config.storage.endpoints.public，
// 而 local driver 生效时该端点必为 COS fallback 域名（S3 env 全空），mock 形态
// publicUrl（/api/uploads/file/...）被拼成「COS 域名 + 本站路由」死链。本 helper
// 在 apps/web 路由层把误拼 URL 还原为同源相对路径；非 http 值与非 local driver
// 下一律原样返回（S3 真实环境的绝对化语义不受影响）。
export const restoreLocalPublicUrl = (
	value: string | null | undefined,
): string | null | undefined => {
	if (!value || !value.startsWith("http")) {
		return value;
	}
	if (resolveUploadDriver() !== "local") {
		return value;
	}
	const marker = "/api/uploads/file/";
	const index = value.indexOf(marker);
	return index === -1 ? value : value.slice(index);
};
