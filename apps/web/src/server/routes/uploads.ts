import { Readable } from "node:stream";
import { config } from "@community/config";
import type { Session } from "@community/lib-server/auth";
import { ensureImageSafe } from "@community/lib-server/content-moderation";
import { db } from "@community/lib-server/database/prisma";
import { createModuleLogger } from "@community/lib-server/logs";
import {
	deleteFileFromS3,
	getSignedUploadUrl,
	uploadFileToS3,
} from "@community/lib-server/storage";
import { isAdmin } from "@community/lib-shared/auth/permissions";
import { Hono } from "hono";
import { describeRoute } from "hono-openapi";
import { resolver, validator } from "hono-openapi/zod";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";
import { authMiddleware } from "../middleware/auth";
import { staticUploadRateLimit } from "../middleware/rate-limit";
import {
	deleteLocalUpload,
	guessLocalContentType,
	localUploadUrl,
	resolveUploadDriver,
	statLocalUpload,
	streamLocalUpload,
	writeLocalUpload,
	writeLocalUploadStream,
} from "../storage/local-storage";
import { storageReferenceMatches } from "../storage/object-cleanup";

const logger = createModuleLogger("uploads");

// Allowed buckets and alias mapping for different user types
const bucketAliasEntries: Array<[string, string]> = [];
for (const [bucketType, bucketName] of Object.entries(
	config.storage.bucketNames,
)) {
	const trimmedName = bucketName.trim();
	const trimmedType = bucketType.trim();

	if (trimmedName.length > 0) {
		bucketAliasEntries.push([trimmedName, trimmedName]);
		bucketAliasEntries.push([trimmedName.toLowerCase(), trimmedName]);
	}

	if (trimmedType.length > 0 && trimmedType !== trimmedName) {
		bucketAliasEntries.push([trimmedType, trimmedName]);
		bucketAliasEntries.push([trimmedType.toLowerCase(), trimmedName]);
	}
}

// DEF-SHELL-005（B3）：桶名错位历史数据兼容读取。存量对象/落库引用可能带
// 旧桶名（FINAL-REPORT §五 DEP-ACCT-CROSS-01 桶收口遗留），读取链按别名
// 归一到当前桶；对象实体迁移由 scripts/storage-bucket-mismatch-audit.ts
// 盘点并在测试环境演练，生产数据 MAIN 部署时处置
const LEGACY_BUCKET_ALIASES = ["community-dev-public"];
for (const legacyBucket of LEGACY_BUCKET_ALIASES) {
	const currentBucket = config.storage.bucketNames.public?.trim();
	if (!currentBucket || legacyBucket === currentBucket) {
		continue;
	}
	bucketAliasEntries.push([legacyBucket, currentBucket]);
	bucketAliasEntries.push([legacyBucket.toLowerCase(), currentBucket]);
}

const BUCKET_ALIAS_MAP = new Map(bucketAliasEntries);

const ALLOWED_BUCKETS = new Set(
	Object.values(config.storage.bucketNames).map((bucket) => bucket.trim()),
);

const resolveBucketName = (bucket: string): string => {
	const normalized = bucket.trim();
	return (
		BUCKET_ALIAS_MAP.get(normalized) ??
		BUCKET_ALIAS_MAP.get(normalized.toLowerCase()) ??
		normalized
	);
};

// Allowed file extensions and content types
const ALLOWED_CONTENT_TYPES = new Map([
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

// Maximum file path length
const MAX_PATH_LENGTH = 512;

// DEF-SHELL-004（B3）：直传文件大小上限。与提交附件（event-projects.ts
// MAX_FILE_SIZE）共用同一 env；未设置时取 config.storage.maxFileSizeBytes，
// 即客户端附件上限。网关 nginx client_max_body_size 需不小于该值
export const DEFAULT_MAX_UPLOAD_FILE_SIZE = config.storage.maxFileSizeBytes;

// MAX_FILE_SIZE 非法（如 "abc" → NaN）会让比较恒假、上限静默失效，回退默认值
export const parseMaxUploadFileSize = (raw: string | undefined): number => {
	const parsed = Number((raw ?? "").trim());
	return Number.isFinite(parsed) && parsed > 0
		? Math.floor(parsed)
		: DEFAULT_MAX_UPLOAD_FILE_SIZE;
};

const MAX_UPLOAD_FILE_SIZE = parseMaxUploadFileSize(process.env.MAX_FILE_SIZE);

// S3 存储必需的环境变量
const S3_REQUIRED_ENV_KEYS = [
	"S3_ENDPOINT",
	"S3_ACCESS_KEY_ID",
	"S3_SECRET_ACCESS_KEY",
] as const;

// S3 配置守卫：缺失时返回第一个缺失的键名（VFY-ACCOUNT-11/12）
const getMissingS3EnvKey = (): string | null => {
	for (const key of S3_REQUIRED_ENV_KEYS) {
		const value = process.env[key];
		if (!value || value.trim().length === 0) {
			return key;
		}
	}
	return null;
};

// Validate file path for security
function validateFilePath(path: string): boolean {
	// Check length
	if (path.length > MAX_PATH_LENGTH) return false;

	// Prevent path traversal attacks
	if (path.includes("..") || path.includes("//") || path.startsWith("/"))
		return false;

	// Ensure path contains only safe characters
	if (!/^[a-zA-Z0-9._\/-]+$/.test(path)) return false;

	// Ensure path doesn't start with sensitive directories
	const sensitivePatterns = [".env", "config", "secret", "key", "password"];
	const lowerPath = path.toLowerCase();
	if (sensitivePatterns.some((pattern) => lowerPath.includes(pattern)))
		return false;

	return true;
}

// Normalize MIME type for consistency (matching client-side logic)
function normalizeMimeType(type: string | undefined): string | undefined {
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

// Validate content type
function validateContentType(
	contentType: string | undefined,
	filePath: string,
): boolean {
	if (!contentType) return true; // Allow undefined content type

	const normalizedType = normalizeMimeType(contentType);
	if (!normalizedType) return false;

	// Check if normalized content type is allowed
	if (!ALLOWED_CONTENT_TYPES.has(normalizedType)) {
		console.warn(
			`Content type not allowed: ${normalizedType} for file: ${filePath}`,
		);
		return false;
	}

	// Check if file extension matches content type
	const allowedExtensions = ALLOWED_CONTENT_TYPES.get(normalizedType);
	if (allowedExtensions) {
		const hasValidExtension = allowedExtensions.some((ext) =>
			filePath.toLowerCase().endsWith(ext),
		);
		if (!hasValidExtension) {
			console.warn(
				`File extension mismatch: ${filePath} for content type: ${normalizedType}`,
			);
			return false;
		}
	}

	return true;
}

// 构建可公开访问的 URL，优先使用配置端点，兜底用签名链接的域名
const buildPublicUrl = (path: string, signedUrl?: string): string => {
	const normalizedPath = path.replace(/^\/+/, "");

	const candidates = [
		config.storage.endpoints.public,
		process.env.NEXT_PUBLIC_S3_ENDPOINT,
		process.env.S3_PUBLIC_ENDPOINT,
		process.env.S3_ENDPOINT,
	];

	if (signedUrl) {
		try {
			const origin = new URL(signedUrl).origin;
			candidates.push(origin);
		} catch {
			// ignore invalid URL
		}
	}

	const base = candidates
		.filter(Boolean)
		.map((b) => (b as string).trim().replace(/\/+$/, ""))
		.find((b) => b.length > 0);

	return base ? `${base}/${normalizedPath}` : `/${normalizedPath}`;
};

// Check user permission for bucket access
function hasAccessToBucket(bucket: string, user?: Session["user"]): boolean {
	// Public bucket access rules
	if (bucket === config.storage.bucketNames.public) {
		// All authenticated users can upload to public bucket
		return true;
	}

	// Add additional bucket permission logic here as needed
	// For example: private buckets, organization buckets, etc.

	return false;
}

// ---------------------------------------------------------------------------
// DEF-SHELL-002（B3）：删除链与属主校验
//
// uploads 域没有上传登记表，无法从 bucket/path 直接推导属主，因此 DELETE 端点
// 的属主校验走「引用证明」：待删对象必须被请求者可管理的业务记录引用（用户
// 自持字段 / 组织管理字段 / 作品附件与截图 / 本人活动照片），或请求者为平台
// 管理员（孤儿回收运维通道）。无任何引用证明一律 403，不泄露对象存在性。
// ---------------------------------------------------------------------------

async function hasStorageOwnershipProof(
	bucket: string,
	storagePath: string,
	userId: string,
): Promise<boolean> {
	const matches = (value: string | null | undefined) =>
		storageReferenceMatches(value, bucket, storagePath);

	// 1) 用户自持字段（头像 / 微信二维码）
	const user = await db.user.findUnique({
		where: { id: userId },
		select: { image: true, wechatQrCode: true },
	});
	if (!user) {
		return false;
	}
	if (matches(user.image) || matches(user.wechatQrCode)) {
		return true;
	}

	// 2) 组织管理字段（logo / 封面 / 群二维码，需 owner/admin 成员身份）
	const managedMemberships = await db.member.findMany({
		where: { userId, role: { in: ["owner", "admin"] } },
		select: { organizationId: true },
	});
	if (managedMemberships.length > 0) {
		const organizations = await db.organization.findMany({
			where: {
				id: { in: managedMemberships.map((m) => m.organizationId) },
			},
			select: {
				logo: true,
				coverImage: true,
				memberQrCode: true,
				audienceQrCode: true,
			},
		});
		if (
			organizations.some(
				(org) =>
					matches(org.logo) ||
					matches(org.coverImage) ||
					matches(org.memberQrCode) ||
					matches(org.audienceQrCode),
			)
		) {
			return true;
		}
	}

	// 3) 作品附件（项目属主或项目成员）；contains 预筛缩小集合后精确比对
	const attachments = await db.projectAttachment.findMany({
		where: {
			fileUrl: { contains: storagePath },
			project: { OR: [{ userId }, { members: { some: { userId } } }] },
		},
		select: { fileUrl: true },
		take: 20,
	});
	if (attachments.some((attachment) => matches(attachment.fileUrl))) {
		return true;
	}

	// 4) 作品截图（数组字段，属主或成员）
	const projectsWithScreenshots = await db.project.findMany({
		where: {
			OR: [{ userId }, { members: { some: { userId } } }],
			screenshots: { isEmpty: false },
		},
		select: { screenshots: true },
	});
	if (
		projectsWithScreenshots.some((project) =>
			project.screenshots.some((screenshot) => matches(screenshot)),
		)
	) {
		return true;
	}

	// 5) 本人上传的活动照片（原图 / 水印图）
	const photos = await db.eventPhoto.findMany({
		where: {
			userId,
			OR: [
				{ imageUrl: { contains: storagePath } },
				{ watermarkedUrl: { contains: storagePath } },
			],
		},
		select: { imageUrl: true, watermarkedUrl: true },
		take: 20,
	});
	if (
		photos.some(
			(photo) => matches(photo.imageUrl) || matches(photo.watermarkedUrl),
		)
	) {
		return true;
	}

	return false;
}

// PERF-MEDIA-01（2026-11-28 路演卡顿）：回读端点补齐静态文件语义。
// 此前实现 readLocalUpload 把整个文件读进内存一次性返回——响应无
// Content-Length、不支持 Range：浏览器无法拖动进度条；手机拍摄的 MP4 元信息
// （moov）在文件末尾，必须整包下完才能起播；每个并发播放占用约 3 倍文件大小
// 的内存（线上实测单个 63.5MB 视频使容器内存 +190MB）。
// 现按 stat + createReadStream 流式回读，并实现 RFC 9110 的单字节区间语义。

/** 单字节区间：end 含。`"unsatisfiable"` 表示不可满足（应 416），null 表示忽略 Range 回整包 */
type ByteRange = { start: number; end: number } | "unsatisfiable";

const SINGLE_RANGE_RE = /^bytes=(\d*)-(\d*)$/;

export const parseSingleByteRange = (
	rangeHeader: string,
	size: number,
): ByteRange | null => {
	const match = SINGLE_RANGE_RE.exec(rangeHeader.trim());
	// 多区间 / 非 bytes 单位 / 畸形：按 RFC 忽略 Range，回整包
	if (!match) {
		return null;
	}
	const [, rawStart, rawEnd] = match;
	if (rawStart === "" && rawEnd === "") {
		return null;
	}
	// 后缀区间 bytes=-N：取末尾 N 字节
	if (rawStart === "") {
		const suffix = Number(rawEnd);
		// 空表示没有可取的字节：RFC 9110 §14.1.2 后缀长度须小于表示长度
		if (suffix === 0 || size === 0) {
			return "unsatisfiable";
		}
		return { start: Math.max(0, size - suffix), end: size - 1 };
	}
	const start = Number(rawStart);
	if (!Number.isSafeInteger(start)) {
		return null;
	}
	if (start >= size) {
		return "unsatisfiable";
	}
	const end = rawEnd === "" ? size - 1 : Math.min(Number(rawEnd), size - 1);
	// 终点小于起点：畸形，忽略
	if (end < start) {
		return null;
	}
	return { start, end };
};

const immutableCacheHeaders = {
	"Cache-Control": "public, max-age=31536000, immutable",
} as const;

export const uploadsRouter = new Hono<{
	Variables: {
		session: Session["session"];
		user: Session["user"];
	};
}>()
	.basePath("/uploads")
	.post(
		"/signed-upload-url",
		authMiddleware,
		validator(
			"query",
			z
				.object({
					bucket: z
						.string()
						.min(1, "Bucket name is required")
						.max(63, "Bucket name too long")
						.regex(
							/^[a-z0-9][a-z0-9\-]*[a-z0-9]$/,
							"Invalid bucket name format",
						),
					path: z
						.string()
						.min(1, "Path is required")
						.max(
							MAX_PATH_LENGTH,
							`Path too long (max ${MAX_PATH_LENGTH} characters)`,
						)
						.regex(
							/^[a-zA-Z0-9._\/-]+$/,
							"Path contains invalid characters",
						)
						.refine(
							(path) => !path.includes(".."),
							"Path traversal not allowed",
						)
						.refine(
							(path) => !path.includes("//"),
							"Double slashes not allowed",
						)
						.refine(
							(path) => !path.startsWith("/"),
							"Absolute paths not allowed",
						),
					contentType: z
						.string()
						.optional()
						.refine((ct) => {
							if (!ct) return true;
							const normalized = normalizeMimeType(ct);
							return (
								normalized &&
								ALLOWED_CONTENT_TYPES.has(normalized)
							);
						}, "Content type not allowed"),
				})
				.refine(
					(data) => {
						// Cross-field validation: ensure content type matches file extension
						return validateContentType(data.contentType, data.path);
					},
					{
						message: "Content type does not match file extension",
					},
				),
		),
		describeRoute({
			tags: ["Uploads"],
			summary: "Get a signed upload url",
			description: "Get a signed upload url for a given bucket and path",
			responses: {
				200: {
					description: "Returns a signed upload url",
					content: {
						"application/json": {
							schema: resolver(
								z.object({
									signedUrl: z.string(),
									publicUrl: z.string().optional(),
								}),
							),
						},
					},
				},
				400: {
					description: "Bad request - invalid parameters",
				},
				401: {
					description: "Unauthorized - authentication required",
				},
				403: {
					description: "Forbidden - insufficient permissions",
				},
			},
		}),
		async (c) => {
			const { bucket, path, contentType } = c.req.valid("query");
			const user = c.get("user");
			const resolvedBucket = resolveBucketName(bucket);

			// Additional server-side validation
			if (!validateFilePath(path)) {
				throw new HTTPException(400, { message: "Invalid file path" });
			}

			if (!validateContentType(contentType, path)) {
				throw new HTTPException(400, {
					message: "Invalid content type for file extension",
				});
			}

			// Check if bucket is allowed
			if (!ALLOWED_BUCKETS.has(resolvedBucket)) {
				console.error("Bucket not allowed:", {
					requestedBucket: bucket,
					resolvedBucket,
				});
				throw new HTTPException(400, { message: "Bucket not allowed" });
			}

			// Check user permissions for the bucket
			if (!hasAccessToBucket(resolvedBucket, user)) {
				console.error("User lacks bucket access:", {
					requestedBucket: bucket,
					resolvedBucket,
					userId: user?.id,
				});
				throw new HTTPException(403, {
					message: "Insufficient permissions for this bucket",
				});
			}

			// local driver（UPLOAD_DRIVER=local 或 S3 env 缺失自动判定）：
			// signedUrl 指向本地直传路由，publicUrl 同路径回读，前端流程零改动
			if (resolveUploadDriver() === "local") {
				const localUrl = localUploadUrl(resolvedBucket, path);
				return c.json({ signedUrl: localUrl, publicUrl: localUrl });
			}

			// S3 未配置时明确返回 503 并指出缺失键名，而非 500（VFY-ACCOUNT-12）
			const missingS3EnvKey = getMissingS3EnvKey();
			if (missingS3EnvKey) {
				return c.json(
					{ error: `S3 storage not configured: ${missingS3EnvKey}` },
					503,
				);
			}

			try {
				const signedUrl = await getSignedUploadUrl(path, {
					bucket: resolvedBucket,
					contentType,
				});
				const publicUrl = buildPublicUrl(path, signedUrl);
				return c.json({ signedUrl, publicUrl });
			} catch (error) {
				console.error("Failed to generate signed upload URL:", error);
				throw new HTTPException(500, {
					message: "Failed to generate upload URL",
				});
			}
		},
	)
	.post(
		"/direct-upload",
		authMiddleware,
		validator(
			"form",
			z
				.object({
					// DEF-SHELL-004（B3）：formData 此前为手动 as 断言（W-2 弱校验组），
					// 文件/桶/路径/类型零 schema 约束直达 S3 签名层。补 zod：
					// file 必须是 File 且非空、不超过 MAX_FILE_SIZE（与提交附件上限
					// 同一 env，默认 500MB）；bucket/path/contentType 约束与
					// signed-upload-url 对齐；既有合法请求字段集合不变（100% 兼容）
					file: z
						.instanceof(File, { message: "File is required" })
						.refine((file) => file.size > 0, "File is empty")
						.refine(
							(file) => file.size <= MAX_UPLOAD_FILE_SIZE,
							`File too large (max ${MAX_UPLOAD_FILE_SIZE} bytes)`,
						),
					bucket: z
						.string()
						.min(1, "Bucket is required")
						.max(63, "Bucket name too long"),
					path: z
						.string()
						.min(1, "File path is required")
						.max(
							MAX_PATH_LENGTH,
							`Path too long (max ${MAX_PATH_LENGTH} characters)`,
						)
						.regex(
							/^[a-zA-Z0-9._\/-]+$/,
							"Path contains invalid characters",
						)
						.refine(
							(path) => !path.includes(".."),
							"Path traversal not allowed",
						)
						.refine(
							(path) => !path.includes("//"),
							"Double slashes not allowed",
						)
						.refine(
							(path) => !path.startsWith("/"),
							"Absolute paths not allowed",
						),
					contentType: z
						.string()
						.optional()
						.refine((ct) => {
							if (!ct) return true;
							const normalized = normalizeMimeType(ct);
							return (
								normalized &&
								ALLOWED_CONTENT_TYPES.has(normalized)
							);
						}, "Content type not allowed"),
				})
				.refine(
					(data) => validateContentType(data.contentType, data.path),
					{
						message: "Content type does not match file extension",
					},
				),
		),
		describeRoute({
			tags: ["Uploads"],
			summary: "Direct file upload",
			description:
				"Directly upload a file to S3 storage (fallback method)",
			responses: {
				200: {
					description: "Returns the uploaded file URL",
					content: {
						"application/json": {
							schema: resolver(
								z.object({
									fileUrl: z.string(),
									publicUrl: z.string().optional(),
								}),
							),
						},
					},
				},
				400: {
					description: "Bad request - invalid parameters",
				},
				401: {
					description: "Unauthorized - authentication required",
				},
				403: {
					description: "Forbidden - insufficient permissions",
				},
			},
		}),
		async (c) => {
			const { file, bucket, path, contentType } = c.req.valid("form");
			const user = c.get("user");

			const resolvedBucket = resolveBucketName(bucket);

			// 纵深防御：schema 已覆盖长度/字符集/穿越，这里保留敏感目录名黑名单
			//（.env/config/secret/key/password）等 schema 外规则
			if (!validateFilePath(path)) {
				throw new HTTPException(400, { message: "Invalid file path" });
			}

			// Validate content type
			if (!validateContentType(contentType || undefined, path)) {
				throw new HTTPException(400, {
					message: "Invalid content type for file extension",
				});
			}

			// Check if bucket is allowed
			if (!ALLOWED_BUCKETS.has(resolvedBucket)) {
				console.error("Bucket not allowed:", {
					requestedBucket: bucket,
					resolvedBucket,
				});
				throw new HTTPException(400, { message: "Bucket not allowed" });
			}

			// Check user permissions for the bucket
			if (!hasAccessToBucket(resolvedBucket, user)) {
				console.error("User lacks bucket access:", {
					requestedBucket: bucket,
					resolvedBucket,
					userId: user?.id,
				});
				throw new HTTPException(403, {
					message: "Insufficient permissions for this bucket",
				});
			}

			// local driver：写本地目录替代 uploadFileToS3，publicUrl 走本地回读路由
			if (resolveUploadDriver() === "local") {
				const buffer = Buffer.from(await file.arrayBuffer());
				const written = await writeLocalUpload(
					resolvedBucket,
					path,
					buffer,
				);
				if (!written) {
					throw new HTTPException(400, {
						message: "Invalid file path",
					});
				}
				const fileUrl = localUploadUrl(resolvedBucket, path);
				return c.json({ fileUrl, publicUrl: fileUrl });
			}

			// S3 未配置时明确返回 503 并指出缺失键名，而非 500（VFY-ACCOUNT-11）
			const missingS3EnvKey = getMissingS3EnvKey();
			if (missingS3EnvKey) {
				return c.json(
					{ error: `S3 storage not configured: ${missingS3EnvKey}` },
					503,
				);
			}

			try {
				// Read file content
				const arrayBuffer = await file.arrayBuffer();
				const buffer = Buffer.from(arrayBuffer);

				// Upload to S3
				await uploadFileToS3(path, {
					bucket: resolvedBucket,
					body: buffer,
					contentType: contentType || file.type || undefined,
				});

				// Build public URL
				const fileUrl = buildPublicUrl(path);

				return c.json({ fileUrl, publicUrl: fileUrl });
			} catch (error) {
				console.error("Failed to upload file directly:", error);
				throw new HTTPException(500, {
					message: "Failed to upload file",
				});
			}
		},
	)
	.post(
		"/moderate-image",
		authMiddleware,
		validator(
			"json",
			z.object({
				imageUrl: z.string().url("请提供有效的图片地址"),
				mode: z.enum(["avatar", "content"]).default("content"),
			}),
		),
		describeRoute({
			tags: ["Uploads"],
			summary: "Moderate an uploaded image",
			description: "检查图片是否符合安全要求",
		}),
		async (c) => {
			const { imageUrl, mode } = c.req.valid("json");
			const user = c.get("user");
			const requestId = crypto.randomUUID();

			// 版本标识日志 - 确认新版本代码生效
			logger.info(`[v1.1-fix] 图片审核请求 [${requestId}]:`, {
				imageUrl,
				mode,
				userId: user?.id,
				timestamp: new Date().toISOString(),
				env: process.env.NODE_ENV || "development",
			});

			try {
				const moderation = await ensureImageSafe(imageUrl, mode, {
					skipIfEmpty: false,
				});

				logger.info(`[v1.1-fix] 图片审核完成 [${requestId}]:`, {
					imageUrl,
					mode,
					isApproved: moderation.isApproved,
					reason: moderation.reason,
					suggestion: moderation.result?.suggestion,
					label: moderation.result?.label,
				});

				if (!moderation.isApproved) {
					// 检查是否为审核服务异常
					if (
						moderation.reason?.includes("审核服务异常") ||
						moderation.reason?.includes("审核失败") ||
						moderation.reason?.includes("允许通过")
					) {
						logger.info(
							`[v1.1-fix] 图片审核服务异常，但允许图片通过 [${requestId}]:`,
							{
								imageUrl,
								reason: moderation.reason,
							},
						);
						return c.json({
							success: true,
							result: {
								suggestion: "Pass",
								warning: "审核服务不可用，已自动通过",
								originalReason: moderation.reason,
							},
						});
					}

					// 真正的违规内容拒绝
					const violationMessage = "发布内容含违规信息，请修改后重试";
					logger.error(`[v1.1-fix] 图片审核未通过 [${requestId}]:`, {
						imageUrl,
						reason: moderation.reason,
						suggestion: moderation.result?.suggestion,
						label: moderation.result?.label,
						subLabel: moderation.result?.subLabel,
						score: moderation.result?.score,
					});
					return c.json(
						{
							success: false,
							message: moderation.reason ?? violationMessage,
							result: moderation.result,
						},
						400,
					);
				}

				logger.info(`[v1.1-fix] 图片审核通过 [${requestId}]:`, {
					imageUrl,
					suggestion: moderation.result?.suggestion,
				});
				return c.json({
					success: true,
					result: moderation.result,
				});
			} catch (error) {
				const errorMessage =
					error instanceof Error ? error.message : String(error);
				const stack = error instanceof Error ? error.stack : undefined;

				logger.error(
					`[v1.1-fix] 图片审核服务异常，允许图片通过 [${requestId}]:`,
					{
						error: errorMessage,
						imageUrl,
						mode,
						stack,
					},
				);

				// 审核服务异常时允许图片通过，而不是返回错误
				return c.json({
					success: true,
					result: {
						suggestion: "Pass",
						warning: "审核服务异常，已自动通过",
						error: errorMessage,
					},
				});
			}
		},
	)
	// local driver 直传端点：signed-upload-url 在 local 模式下把此地址作为
	// signedUrl 返回，前端照旧 xhr PUT 文件体；仅 local 模式可用
	.put(
		"/file/:bucket/:path{.+}",
		authMiddleware,
		describeRoute({
			tags: ["Uploads"],
			summary: "Local driver direct PUT upload",
			description:
				"Write the request body to the local upload directory (UPLOAD_DRIVER=local only)",
		}),
		async (c) => {
			if (resolveUploadDriver() !== "local") {
				throw new HTTPException(404, { message: "Not found" });
			}

			const bucket = c.req.param("bucket");
			const filePath = c.req.param("path");
			const resolvedBucket = resolveBucketName(bucket);

			if (!ALLOWED_BUCKETS.has(resolvedBucket)) {
				throw new HTTPException(400, { message: "Bucket not allowed" });
			}
			if (!validateFilePath(filePath)) {
				throw new HTTPException(400, { message: "Invalid file path" });
			}

			// PERF-MEDIA-01：请求体流式落盘（不再 arrayBuffer 整包进内存），并补
			// 此前缺失的大小上限——与 S3 直传 / 表单直传共用 MAX_FILE_SIZE
			const result = await writeLocalUploadStream(
				resolvedBucket,
				filePath,
				c.req.raw.body,
				MAX_UPLOAD_FILE_SIZE,
			);
			if (c.req.raw.body === null) {
				throw new HTTPException(400, {
					message: "Missing request body",
				});
			}
			if (result === null) {
				throw new HTTPException(400, { message: "Invalid file path" });
			}
			if (result === "tooLarge") {
				throw new HTTPException(413, {
					message: `File too large (max ${MAX_UPLOAD_FILE_SIZE} bytes)`,
				});
			}
			return c.json({
				fileUrl: localUploadUrl(resolvedBucket, filePath),
			});
		},
	)
	// DEF-SHELL-002（B3）：uploads 域补删除端点（带属主校验）。删除链此前只清
	// DB 行不触对象存储，本端点给前端/删除链提供对象回收通道；S3 与 local driver
	// 双分支语义一致（S3 DeleteObject 幂等，对象不存在同样返回成功）
	.delete(
		"/file/:bucket/:path{.+}",
		authMiddleware,
		describeRoute({
			tags: ["Uploads"],
			summary: "Delete an uploaded object",
			description:
				"Delete an uploaded object by bucket and path. Requires an ownership proof: the object must be referenced by a record the requester manages (own avatar/QR code, managed organization fields, own project attachments/screenshots, own event photos), or the requester must be a platform admin.",
			responses: {
				200: {
					description: "Object deleted (or already absent)",
				},
				400: {
					description: "Bad request - invalid bucket or path",
				},
				401: {
					description: "Unauthorized - authentication required",
				},
				403: {
					description:
						"Forbidden - no ownership proof for this object",
				},
				503: {
					description: "S3 storage not configured",
				},
			},
		}),
		async (c) => {
			const bucket = c.req.param("bucket");
			const filePath = c.req.param("path");
			const user = c.get("user");
			const resolvedBucket = resolveBucketName(bucket);

			if (!ALLOWED_BUCKETS.has(resolvedBucket)) {
				throw new HTTPException(400, { message: "Bucket not allowed" });
			}
			if (!validateFilePath(filePath)) {
				throw new HTTPException(400, { message: "Invalid file path" });
			}
			if (!hasAccessToBucket(resolvedBucket, user)) {
				throw new HTTPException(403, {
					message: "Insufficient permissions for this bucket",
				});
			}

			if (!user) {
				throw new HTTPException(401, {
					message: "Authentication required",
				});
			}

			const isPlatformAdmin = isAdmin(user);
			if (
				!isPlatformAdmin &&
				!(await hasStorageOwnershipProof(
					resolvedBucket,
					filePath,
					user.id,
				))
			) {
				throw new HTTPException(403, {
					message: "You don't have permission to delete this object",
				});
			}

			// local driver：删除本地落盘文件（路径非法 400 / 不存在 404）
			if (resolveUploadDriver() === "local") {
				const deleted = await deleteLocalUpload(
					resolvedBucket,
					filePath,
				);
				if (deleted === null) {
					throw new HTTPException(400, {
						message: "Invalid file path",
					});
				}
				if (deleted === false) {
					throw new HTTPException(404, { message: "Not found" });
				}
				return c.json({ success: true });
			}

			// S3 未配置时明确返回 503 并指出缺失键名（与直传端点守卫一致）
			const missingS3EnvKey = getMissingS3EnvKey();
			if (missingS3EnvKey) {
				return c.json(
					{ error: `S3 storage not configured: ${missingS3EnvKey}` },
					503,
				);
			}

			try {
				await deleteFileFromS3(filePath, { bucket: resolvedBucket });
			} catch (error) {
				console.error("Failed to delete object:", error);
				throw new HTTPException(500, {
					message: "Failed to delete object",
				});
			}

			return c.json({ success: true });
		},
	)
	// local driver 公开回读端点（对应 S3 的公开 endpoint），静态服务语义：
	// 按 bucket/path 回读本地文件，Content-Type 按扩展名推断
	.get(
		"/file/:bucket/:path{.+}",
		// 静态回读走独立的高额度（不计入业务额度，但不是无限制）
		staticUploadRateLimit,
		describeRoute({
			tags: ["Uploads"],
			summary: "Serve locally uploaded file",
			description:
				"Read a locally uploaded file by bucket and path (UPLOAD_DRIVER=local only)",
		}),
		async (c) => {
			if (resolveUploadDriver() !== "local") {
				throw new HTTPException(404, { message: "Not found" });
			}

			const bucket = c.req.param("bucket");
			const filePath = c.req.param("path");
			const resolvedBucket = resolveBucketName(bucket);

			// 公开端点：校验失败一律 404，不区分原因（不泄露路径信息）
			// 上传中的临时文件（*.part）不属于可回读对象
			if (
				!ALLOWED_BUCKETS.has(resolvedBucket) ||
				!validateFilePath(filePath) ||
				filePath.endsWith(".part")
			) {
				throw new HTTPException(404, { message: "Not found" });
			}

			const meta = await statLocalUpload(resolvedBucket, filePath);
			if (!meta) {
				throw new HTTPException(404, { message: "Not found" });
			}

			const etag = `"${meta.size.toString(16)}-${Math.floor(meta.mtimeMs).toString(16)}"`;
			const lastModified = new Date(meta.mtimeMs).toUTCString();
			const headers: Record<string, string> = {
				"Content-Type": guessLocalContentType(filePath),
				...immutableCacheHeaders,
				"Accept-Ranges": "bytes",
				ETag: etag,
				"Last-Modified": lastModified,
			};
			let start = 0;
			let end = meta.size - 1;
			let status: 200 | 206 = 200;

			const rangeHeader = c.req.header("Range");
			if (rangeHeader) {
				const range = parseSingleByteRange(rangeHeader, meta.size);
				// If-Range：校验器与当前表示不一致（资源已变）时必须忽略 Range 回整包，
				// 避免把新区间拼到旧的半截缓存上
				const ifRange = c.req.header("If-Range");
				const representationUnchanged =
					!ifRange || ifRange === etag || ifRange === lastModified;
				if (range === "unsatisfiable") {
					if (representationUnchanged) {
						return c.body(null, 416, {
							...immutableCacheHeaders,
							"Content-Range": `bytes */${meta.size}`,
						});
					}
				} else if (range && representationUnchanged) {
					start = range.start;
					end = range.end;
					status = 206;
					headers["Content-Range"] =
						`bytes ${start}-${end}/${meta.size}`;
				}
			}
			headers["Content-Length"] = String(end - start + 1);

			// HEAD：只回头部（Hono 会把 HEAD 派发给 GET handler，这里提前返回不触发读流）
			if (c.req.method === "HEAD" || meta.size === 0) {
				return c.body(null, status, headers);
			}

			return c.body(
				Readable.toWeb(
					streamLocalUpload(resolvedBucket, filePath, start, end),
				) as ReadableStream,
				status,
				headers,
			);
		},
	);
