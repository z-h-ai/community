/**
 * 本地上传存储 driver（dev fallback，UPLOAD_DRIVER=local）。
 *
 * S3 env 未配置时（dev 常态，v3.1 的 503 守卫导致上传整体不可用），uploads
 * 路由把文件落到 apps/web/.data/uploads/<bucket>/<path>，经
 * PUT/GET /api/uploads/file/<bucket>/<path> 直传/回读，前端 signedUrl PUT +
 * publicUrl 展示流程零改动。packages/lib-server 的 storage 保持红线不动。
 */
import { randomUUID } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import {
	mkdir,
	readFile,
	readdir,
	rename,
	stat,
	unlink,
	writeFile,
} from "node:fs/promises";
import path from "node:path";
import { Readable, Transform } from "node:stream";
import { pipeline as streamPipeline } from "node:stream/promises";
import type { ReadableStream as WebReadableStream } from "node:stream/web";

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

// 小文件整体读取（对象回收链的测试与校验用途）；媒体回读走下方流式接口。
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

export interface LocalUploadMeta {
	size: number;
	mtimeMs: number;
}

// PERF-MEDIA-01（2026-11-28 路演卡顿）：回读改为 stat + 流，不再把整个文件
// read 进内存。此前每个并发播放占用约 3 倍文件大小的内存（线上实测单个
// 63.5MB 视频使容器内存 +190MB），且响应无 Content-Length / Range 语义。
// 文件不存在或路径非法均返回 null
export const statLocalUpload = async (
	bucket: string,
	filePath: string,
): Promise<LocalUploadMeta | null> => {
	const resolved = resolveLocalKey(bucket, filePath);
	if (!resolved) {
		return null;
	}
	try {
		const info = await stat(resolved);
		if (!info.isFile()) {
			return null;
		}
		return { size: info.size, mtimeMs: info.mtimeMs };
	} catch {
		return null;
	}
};

// 按字节区间读取文件为流（start/end 均含）；区间由调用方按 stat 结果裁剪
export const streamLocalUpload = (
	bucket: string,
	filePath: string,
	start: number,
	end: number,
): Readable => {
	const resolved = resolveLocalKey(bucket, filePath);
	if (!resolved) {
		throw new Error("Invalid upload path");
	}
	return createReadStream(resolved, { start, end });
};

export type StreamWriteResult = "ok" | "tooLarge" | null;

class UploadTooLargeError extends Error {}

// 直传 PUT 流式落盘：请求体边到边写同目录临时文件，写满后再 rename 到目标，
// 避免 arrayBuffer 把整个上传（上限 500MB）一次性读进内存。超过 maxBytes 即
// 中止管道并清理临时文件；路径非法 / 无请求体返回 null，写失败同样清理并抛出
export const writeLocalUploadStream = async (
	bucket: string,
	filePath: string,
	body: ReadableStream<Uint8Array> | null,
	maxBytes: number,
): Promise<StreamWriteResult> => {
	const resolved = resolveLocalKey(bucket, filePath);
	if (!resolved || !body) {
		return null;
	}
	await mkdir(path.dirname(resolved), { recursive: true });
	// 临时文件带随机后缀：同毫秒并发写同一路径互不覆盖；公开回读端点对 *.part 一律 404
	const tempPath = `${resolved}.${process.pid}.${randomUUID()}.part`;
	let written = 0;
	const limiter = new Transform({
		transform(chunk: Buffer, _encoding, callback) {
			written += chunk.length;
			if (written > maxBytes) {
				callback(new UploadTooLargeError());
				return;
			}
			callback(null, chunk);
		},
	});
	try {
		await streamPipeline(
			Readable.fromWeb(body as unknown as WebReadableStream<Uint8Array>),
			limiter,
			createWriteStream(tempPath),
		);
	} catch (error) {
		await unlink(tempPath).catch(() => {});
		if (error instanceof UploadTooLargeError) {
			return "tooLarge";
		}
		throw error;
	}
	try {
		await rename(tempPath, resolved);
	} catch (error) {
		await unlink(tempPath).catch(() => {});
		throw error;
	}
	void sweepStaleTempFiles(path.dirname(resolved));
	return "ok";
};

// 进程被杀会残留 *.part 且无人回收：每次成功落盘后顺手清理同目录下超过 1 小时的
// 临时文件（尽力而为，失败不影响上传）
const STALE_TEMP_FILE_MS = 60 * 60 * 1000;
export const sweepStaleTempFiles = async (dir: string): Promise<void> => {
	try {
		const entries = await readdir(dir, { withFileTypes: true });
		const cutoff = Date.now() - STALE_TEMP_FILE_MS;
		await Promise.all(
			entries
				.filter(
					(entry) => entry.isFile() && entry.name.endsWith(".part"),
				)
				.map(async (entry) => {
					const fullPath = path.join(dir, entry.name);
					const info = await stat(fullPath).catch(() => null);
					if (info && info.mtimeMs < cutoff) {
						await unlink(fullPath).catch(() => {});
					}
				}),
		);
	} catch {
		// 清理是附带的，任何失败都吞掉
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
