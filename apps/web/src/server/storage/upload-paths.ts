/**
 * COM-3：服务端按用途分配上传对象 key。
 *
 * 此前 signed-upload-url / direct-upload 由客户端自报 bucket/path：对象的公开
 * 回读地址直接暴露 key，任何登录用户都能拿到指向同一 key 的上传地址，原地覆盖
 * 别人的文件。修复后客户端只声明用途（UploadPurpose），key 全部由本模块生成，
 * 目录约定保持不变——对象回收链（storage/object-cleanup）与活动照片等消费方
 * 按目录识别对象，不能改目录部分。
 */
import { randomUUID } from "node:crypto";
import {
	EVENT_UPLOAD_PURPOSES,
	ORGANIZATION_UPLOAD_PURPOSES,
	type UploadPurpose,
} from "@community/lib-shared/uploads/purposes";

// Allowed file extensions and content types（原 uploads.ts 私有表，迁来共用）
export const ALLOWED_CONTENT_TYPES = new Map([
	["image/jpeg", [".jpg", ".jpeg"]],
	["image/jpg", [".jpg", ".jpeg"]],
	["image/pjpeg", [".jpg", ".jpeg"]],
	["image/png", [".png"]],
	["image/x-png", [".png"]],
	["image/webp", [".webp"]],
	["image/gif", [".gif"]],
	["application/pdf", [".pdf"]],
	["text/plain", [".txt"]],
	// Add more common file types for submissions
	["application/zip", [".zip"]],
	["application/x-zip-compressed", [".zip"]],
	["application/vnd.ms-powerpoint", [".ppt"]],
	[
		"application/vnd.openxmlformats-officedocument.presentationml.presentation",
		[".pptx"],
	],
	["application/msword", [".doc"]],
	[
		"application/vnd.openxmlformats-officedocument.wordprocessingml.document",
		[".docx"],
	],
	["application/vnd.ms-excel", [".xls"]],
	[
		"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
		[".xlsx"],
	],
	["video/mp4", [".mp4"]],
	["video/quicktime", [".mov"]],
	["video/x-msvideo", [".avi"]],
	["audio/mpeg", [".mp3"]],
	["audio/wav", [".wav"]],
]);

// 浏览器会在存储域名下直接渲染或执行的扩展名：不能作为上传对象的扩展名。
// 只约束 filename 兜底链路（contentType 白名单里不存在这些类型的映射）。
// 不在此列的是由操作系统处理的类型（exe / ps1 等）：修复前就能上传，保持不变
const ACTIVE_CONTENT_EXTENSIONS = new Set([
	"html",
	"htm",
	"xhtml",
	"shtml",
	"svg",
	"svgz",
	"xml",
	"js",
	"mjs",
	"cjs",
	"css",
	"php",
	"phtml",
	"jsp",
	"asp",
	"aspx",
	"swf",
]);

// Maximum file path length（isValidObjectKey 结构校验专用）
const MAX_PATH_LENGTH = 512;

// Normalize MIME type for consistency (matching client-side logic)
export function normalizeMimeType(
	type: string | undefined,
): string | undefined {
	if (!type) return undefined;

	const lower = type.toLowerCase();
	switch (lower) {
		case "image/x-png":
			return "image/png";
		case "image/jpg":
		case "image/pjpeg":
			return "image/jpeg";
		default:
			return lower;
	}
}

// id 类字段（userId/eventId/organizationId）会被拼进对象 key：只接受这段安全
// 字符集，杜绝把路径分隔符、穿越序列或超长串带进 key
export const SAFE_ID = /^[A-Za-z0-9_-]{1,64}$/;

/** 分配失败（字段缺失/非法、contentType 不在白名单）：message 直接返回给客户端 */
export class UploadPathError extends Error {
	status = 400;

	constructor(message: string) {
		super(message);
		this.name = "UploadPathError";
	}
}

export interface UploadPathInput {
	purpose: UploadPurpose;
	userId: string;
	contentType?: string;
	filename?: string;
	eventId?: string;
	organizationId?: string;
}

// 扩展名优先级：contentType（白名单内）→ filename 的安全短扩展名 → 无扩展名。
// 无扩展名是有意保留的：此前的无扩展名文件一直可以上传
const resolveUploadExtension = (
	contentType?: string,
	filename?: string,
): string => {
	if (contentType) {
		const normalized = normalizeMimeType(contentType);
		const extensions = normalized
			? ALLOWED_CONTENT_TYPES.get(normalized)
			: undefined;
		if (!extensions) {
			throw new UploadPathError(
				`Content type not allowed: ${contentType}`,
			);
		}
		// 扩展名取该类型映射里的第一个（image/jpeg → .jpg）
		return extensions[0];
	}

	if (filename) {
		const dotIndex = filename.lastIndexOf(".");
		if (dotIndex !== -1 && dotIndex + 1 < filename.length) {
			const ext = filename.slice(dotIndex).toLowerCase();
			// 浏览器对部分类型不报 MIME（file.type === ""）：只接受短字母数字
			// 扩展名（≤10 字符），design.sketch 等文件不再下载后丢后缀；活动
			// 内容扩展名（html/svg/js 等，可被直接执行或渲染）仍拒绝
			if (/^\.[a-z0-9]{1,10}$/.test(ext)) {
				if (ACTIVE_CONTENT_EXTENSIONS.has(ext.slice(1))) {
					throw new UploadPathError(
						`Active content file extension not allowed: ${ext}`,
					);
				}
				return ext;
			}
		}
	}
	return "";
};

const assertSafeId = (
	field: string,
	value: string | undefined,
	purpose: UploadPurpose,
): string => {
	if (value === undefined || value.length === 0) {
		throw new UploadPathError(
			`${field} is required for upload purpose "${purpose}"`,
		);
	}
	if (!SAFE_ID.test(value)) {
		throw new UploadPathError(`${field} contains invalid characters`);
	}
	return value;
};

// key 目录约定与消费方耦合（对象回收链按目录找对象、活动照片按 photos/ 目录
// 回读），只允许改文件名部分，不允许改目录部分
const buildUploadKey = (
	purpose: UploadPurpose,
	ids: { userId: string; eventId: string; organizationId: string },
	uuid: string,
	ext: string,
): string => {
	switch (purpose) {
		case "avatar":
			return `${ids.userId}-${uuid}${ext}`;
		case "organization-logo":
			return `${ids.organizationId}-${uuid}${ext}`;
		case "organization-cover":
			return `cover-${ids.organizationId}-${uuid}${ext}`;
		case "wechat-qr":
			return `wechat-qr/${ids.userId}-${uuid}${ext}`;
		case "project-screenshot":
			return `public/project-screenshots/${uuid}${ext}`;
		case "image":
			return `public/${uuid}${ext}`;
		case "gallery-image":
			return `public/event-photos/${uuid}${ext}`;
		case "rich-text":
			return `event-content/${uuid}${ext}`;
		case "submission-attachment":
			return `events/${ids.eventId}/submissions/${uuid}${ext}`;
		case "custom-field-file":
			return `events/${ids.eventId}/custom-fields/${ids.eventId}-${uuid}${ext}`;
		case "page-snapshot":
			return `events/${ids.eventId}/submissions/page-snapshot/${ids.eventId}-${uuid}${ext}`;
		case "event-photo":
			return `events/${ids.eventId}/photos/${uuid}${ext}`;
		default: {
			// UploadPurpose 是封闭联合：走到 default 说明上游契约被破坏
			throw new Error(`Unknown upload purpose: ${purpose}`);
		}
	}
};

export const allocateUploadPath = (input: UploadPathInput): string => {
	const ext = resolveUploadExtension(input.contentType, input.filename);
	const uuid = randomUUID();

	const userId = assertSafeId("userId", input.userId, input.purpose);
	const eventId = EVENT_UPLOAD_PURPOSES.includes(input.purpose)
		? assertSafeId("eventId", input.eventId, input.purpose)
		: "";
	const organizationId = ORGANIZATION_UPLOAD_PURPOSES.includes(input.purpose)
		? assertSafeId("organizationId", input.organizationId, input.purpose)
		: "";

	const key = buildUploadKey(
		input.purpose,
		{ userId, eventId, organizationId },
		uuid,
		ext,
	);

	// 服务端分配的 key 只做结构校验。敏感词黑名单针对历史上的客户端自报路径；
	// 这里的目录部分是常量、id 已按 SAFE_ID 校验，再过黑名单只会误伤
	// 恰好含 "key" / "config" 子串的随机 id（cuid 约千分之一），让这些用户永远上传失败。
	// 到这里失败是分配逻辑本身被改坏的不变量问题，不是客户端可修复的 400
	if (!isValidObjectKey(key)) {
		throw new Error(
			`Invariant violated: allocated upload path failed validation: ${key}`,
		);
	}

	return key;
};

const OBJECT_KEY_PATTERN = /^[a-zA-Z0-9._/-]+$/;

/**
 * 对象 key 的结构校验（长度 ≤512、字符集、无穿越序列、不以 / 开头）。
 * 分配端点做不变量兜底，回读/直传/删除端点用它替代历史上的敏感词黑名单：
 * 黑名单会让 id 恰好含 "key"/"config" 等子串的用户分配成功却永远无法读写
 */
export const isValidObjectKey = (key: string): boolean =>
	key.length <= MAX_PATH_LENGTH &&
	OBJECT_KEY_PATTERN.test(key) &&
	!key.includes("..") &&
	!key.includes("//") &&
	!key.startsWith("/");
