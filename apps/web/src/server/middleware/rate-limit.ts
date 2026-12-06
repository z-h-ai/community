import { isIP } from "node:net";
import { createMiddleware } from "hono/factory";

interface RateLimitStore {
	[key: string]: {
		count: number;
		resetTime: number;
	};
}

interface RateLimitOptions {
	windowMs: number; // Time window in milliseconds
	maxRequests: number; // Max requests per window
	keyGenerator?: (c: any) => string; // Function to generate rate limit key
	// 命中则不计次、不限流（用于与业务配额无关的静态资源回读）
	skip?: (c: any) => boolean;
}

// PERF-MEDIA-02（2026-11-28 活动投票时段）：会场全员共用一个出口 IP，「每 IP 每
// 15 分钟 1000 次」被正常流量打满——该 IP 两小时内 5,579 次 API 请求，646 次被
// 429（作品列表 500 次，另有报名、投票、通知、个人资料），17:15 起的 15 分钟内
// 四成请求失败。限额服务于「防脚本失控」，不应拦住共用出口 IP 的真实人群：
// 1000 → 10000 / 15 分钟 / IP（≈ 11 次/秒持续），按现场人均用量可容纳约 150 人
// 同时活跃。额度与窗口集中在此，调参只改这一处。
export const API_RATE_LIMIT = {
	windowMs: 15 * 60 * 1000, // 15 minutes
	maxRequests: 10_000,
} as const;

// 来源 IP：优先取反代（nginx）用 $remote_addr 覆盖写入的 X-Real-IP——生产各站点块
// 均如此配置（2026-11-28 核对 /etc/nginx/sites-enabled/community-lons），客户端无法
// 伪造，限流桶不会被自带的 X-Forwarded-For 换掉。只在它是合法 IP 字面量时采信：
// 换成不经反代覆盖的部署（如某些 CDN 原样透传）时，任意字符串不得变成新桶；
// 重复头被底层拼接为 "a, b"，取第一个。否则退回 XFF / CF 头，保持既有口径。
export const rateLimitClientIp = (c: any): string => {
	const realIp = String(c.req.header("x-real-ip") ?? "")
		.split(",")[0]
		.trim();
	if (isIP(realIp)) {
		return realIp;
	}
	return (
		c.req.header("x-forwarded-for") ||
		c.req.header("cf-connecting-ip") ||
		"anonymous"
	);
};

// 静态回读的独立额度：不计入业务额度，但也不是无限制——该端点无鉴权，完全豁免
// 等于对匿名流量开放无上限的下载口（带宽 / 文件描述符）。6 万次 / 15 分钟 / IP
// ≈ 66 次/秒持续，远高于正常页面的图片 + 音视频分段请求量，只拦失控脚本。
// 注意这是请求数上限，不限制单个大文件的字节数。
export const STATIC_FILE_RATE_LIMIT = {
	windowMs: 15 * 60 * 1000, // 15 minutes
	maxRequests: 60_000,
} as const;

export const staticUploadRateLimit = rateLimit({
	...STATIC_FILE_RATE_LIMIT,
	keyGenerator: (c) => `static:${rateLimitClientIp(c)}`,
});

// 对象删除端点（DELETE /api/uploads/file/*）：每次请求都要扫一遍引用清单里的所有
// 表，且前端没有调用方。单独给一个小额度，避免被拿来高频消耗数据库。
export const STORAGE_DELETE_RATE_LIMIT = {
	windowMs: 15 * 60 * 1000, // 15 minutes
	maxRequests: 30,
} as const;

export const storageDeleteRateLimit = rateLimit({
	...STORAGE_DELETE_RATE_LIMIT,
	keyGenerator: (c) => `storage-delete:${rateLimitClientIp(c)}`,
});

// 活动照片上传（POST /api/events/:id/photos）：每张照片处理完都要扫一遍引用清单来
// 决定原图能否清理，比普通写接口重得多；且服务端会按客户端给的地址拉取原图。
export const PHOTO_UPLOAD_RATE_LIMIT = {
	windowMs: 15 * 60 * 1000, // 15 minutes
	maxRequests: 60,
} as const;

export const photoUploadRateLimit = rateLimit({
	...PHOTO_UPLOAD_RATE_LIMIT,
	keyGenerator: (c) => `photo-upload:${rateLimitClientIp(c)}`,
});

// 静态回读（GET/HEAD /api/uploads/file/*）：immutable 强缓存、流式直出，与业务
// 配额无关。音视频分段请求（Range）会成倍放大请求数，若计入会迅速挤占同 IP 的
// 业务额度；写请求（PUT/DELETE）仍正常计数
export const isStaticUploadRead = (c: any): boolean => {
	const method = c.req.method;
	if (method !== "GET" && method !== "HEAD") {
		return false;
	}
	return String(c.req.path).startsWith("/api/uploads/file/");
};

// In-memory store (consider using Redis in production)
const store: RateLimitStore = {};

// Clean up expired entries periodically
setInterval(() => {
	const now = Date.now();
	Object.keys(store).forEach((key) => {
		if (store[key].resetTime <= now) {
			delete store[key];
		}
	});
}, 60000); // Clean up every minute

export function rateLimit(options: RateLimitOptions) {
	return createMiddleware(async (c, next) => {
		// 开发环境或本地环境跳过 rate limit
		if (process.env.NODE_ENV === "development" || !process.env.NODE_ENV) {
			await next();
			return;
		}

		if (options.skip?.(c)) {
			await next();
			return;
		}

		const key = options.keyGenerator
			? options.keyGenerator(c)
			: rateLimitClientIp(c);

		const now = Date.now();
		const entry = store[key];

		if (!entry || entry.resetTime <= now) {
			// Reset or create new entry
			store[key] = {
				count: 1,
				resetTime: now + options.windowMs,
			};
		} else {
			// Increment counter
			entry.count++;

			if (entry.count > options.maxRequests) {
				const retryAfter = Math.ceil((entry.resetTime - now) / 1000);

				return c.json(
					{
						error: "Too Many Requests",
						message: "Rate limit exceeded. Please try again later.",
						retryAfter,
					},
					429,
					{
						"Retry-After": retryAfter.toString(),
						"X-RateLimit-Limit": options.maxRequests.toString(),
						"X-RateLimit-Remaining": "0",
						"X-RateLimit-Reset": Math.ceil(
							entry.resetTime / 1000,
						).toString(),
					},
				);
			}
		}

		// Add rate limit headers
		const remaining = Math.max(0, options.maxRequests - store[key].count);
		c.header("X-RateLimit-Limit", options.maxRequests.toString());
		c.header("X-RateLimit-Remaining", remaining.toString());
		c.header(
			"X-RateLimit-Reset",
			Math.ceil(store[key].resetTime / 1000).toString(),
		);

		await next();
	});
}

// Pre-configured rate limiters for common use cases
export const authRateLimit = rateLimit({
	windowMs: 15 * 60 * 1000, // 15 minutes
	maxRequests: 50, // Allow 50 authentication attempts per 15 minutes (increased from 10)
	keyGenerator: (c) => `auth:${rateLimitClientIp(c)}`,
});

export const apiRateLimit = rateLimit({
	...API_RATE_LIMIT,
	keyGenerator: (c) => `api:${rateLimitClientIp(c)}`,
	skip: isStaticUploadRead,
});
