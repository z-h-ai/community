import { withContentCollections } from "@content-collections/next";
import path from "node:path";
import type { NextConfig } from "next";
import nextIntlPlugin from "next-intl/plugin";

process.env.BASELINE_BROWSER_MAPPING_IGNORE_OLD_DATA ??= "1";
process.env.BROWSERSLIST_IGNORE_OLD_DATA ??= "1";

const withNextIntl = nextIntlPlugin("./src/modules/i18n/request.ts");

/**
 * 测试 S3 公开端点 → Next Image 远端严格 allowlist。
 * NEXT_PUBLIC_S3_ENDPOINT 是桶根形态（path-style 需含桶路径，
 * 如 http://localhost:9000/huahuo-test-public），只取 protocol+hostname+port
 * 匹配全部对象 key；仅在该 env 非空时追加（生产构建不注入即不开放，
 * 避免任意主机/wildcard SSRF），非法 URL 安全跳过，不影响构建。
 */
const resolveS3ImageRemotePattern = (): {
	protocol: "http" | "https";
	hostname: string;
	port?: string;
} | null => {
	const raw = process.env.NEXT_PUBLIC_S3_ENDPOINT?.trim();
	if (!raw) {
		return null;
	}
	try {
		const url = new URL(raw);
		if (
			(url.protocol !== "https:" && url.protocol !== "http:") ||
			url.hostname.includes("*")
		) {
			return null;
		}
		const pattern: {
			protocol: "http" | "https";
			hostname: string;
			port?: string;
		} = {
			protocol: url.protocol === "https:" ? "https" : "http",
			hostname: url.hostname,
		};
		if (url.port) {
			pattern.port = url.port;
		}
		return pattern;
	} catch {
		return null;
	}
};

const s3ImageRemotePattern = resolveS3ImageRemotePattern();

const nextConfig: NextConfig = {
	output: "standalone", // 启用 standalone 模式
	// 生产浏览器端 sourcemap：供腾讯云 RUM 按发布上传还原压缩堆栈到源码行
	// （MON-03；构建产物体积增大属于预期，上传在部署 workflow 凭据门控执行）
	productionBrowserSourceMaps: true,
	// 构建产物目录可用 NEXT_DIST_DIR 分流（同目录多 dev 实例时避免 .next/dev/lock
	// 互斥锁冲突，如 e2e 独立端口实例）；未设置时保持默认 .next，行为不变
	distDir: process.env.NEXT_DIST_DIR || ".next",
	transpilePackages: [
		"@community/ui",
		"@community/lib-client",
		"@community/lib-server",
		"@community/lib-shared",
		"@community/config",
	],
	outputFileTracingRoot: path.join(__dirname, "../.."),
	experimental: {
		// Turbopack File System Caching (beta)
		turbopackFileSystemCacheForDev: true,
		optimizePackageImports: [
			"lucide-react",
			"@radix-ui/react-icons",
			"@heroicons/react",
			"date-fns",
			"recharts",
			"@react-email/components",
			"fumadocs-ui",
			"fumadocs-core",
			"@tanstack/react-query",
			"@tanstack/react-table",
			"@tiptap/react",
			"@tiptap/starter-kit",
			"react-hook-form",
			"zod",
			"ai",
			"better-auth",
			"hono",
		],
	},
	webpack: (config) => {
		// 忽略 Hono color.js 中的动态导入警告
		config.ignoreWarnings = [
			...(config.ignoreWarnings || []),
			{
				module: /node_modules\/hono\/dist\/utils\/color\.js/,
				message:
					/Critical dependency: the request of a dependency is an expression/,
			},
		];

		// 解决 formidable 等 Node.js 专用包在客户端的问题
		config.resolve = config.resolve || {};
		config.resolve.fallback = {
			...config.resolve.fallback,
			formidable: false,
			superagent: false,
		};
		config.resolve.alias = {
			...(config.resolve.alias || {}),
			"@img/sharp-libvips-dev/include": false,
			"@img/sharp-libvips-dev/cplusplus": false,
			"@img/sharp-wasm32/versions": false,
		};

		return config;
	},
	images: {
		remotePatterns: [
			{
				// google profile images
				protocol: "https",
				hostname: "lh3.googleusercontent.com",
			},
			{
				// github profile images
				protocol: "https",
				hostname: "avatars.githubusercontent.com",
			},
			{
				// project screenshots and assets
				protocol: "https",
				hostname:
					"hackweek-public-1303088253.cos.ap-guangzhou.myqcloud.com",
			},
			{
				// wechat profile images
				protocol: "https",
				hostname: "thirdwx.qlogo.cn",
			},
			// 测试 S3 端点（NEXT_PUBLIC_S3_ENDPOINT 非空才追加；生产不注入即不开放）
			...(s3ImageRemotePattern ? [s3ImageRemotePattern] : []),
		],
		// Next 16 optimizer 对私有/回环 IP 的防护独立于 remotePatterns：
		// 本地 MinIO 测试端点（localhost 解析到 ::1/127.0.0.1）会被 optimizer
		// 以 "resolved to private ip" 拒载（400 url parameter is not allowed），
		// 该开关仅为此放行 optimizer 拉取；与测试端点注入同一条件门——仅
		// NEXT_PUBLIC_S3_ENDPOINT 注入时开启，生产构建不注入保持默认 false，
		// SSRF 防护不变。remotePatterns allowlist 仍严格限定单一 host。
		dangerouslyAllowLocalIP: s3ImageRemotePattern !== null,
	},
	async redirects() {
		return [
			// 应用内必要的重定向
			{
				source: "/settings",
				destination: "/settings/general",
				permanent: true,
			},
			{
				source: "/admin",
				destination: "/admin/users",
				permanent: true,
			},
			{
				source: "/orgs/:organizationSlug/settings",
				destination: "/orgs/:organizationSlug/manage/settings/general",
				permanent: true,
			},
			// 路径标准化重定向
			{
				source: "/organizations/:path*",
				destination: "/orgs/:path*",
				permanent: true,
			},
			// 旧登录路由兜底（历史代码里存在 /auth/signin 死链，真实路由是 /auth/login）
			{
				source: "/auth/signin",
				destination: "/auth/login",
				permanent: true,
			},
		];
	},
	typescript: {
		ignoreBuildErrors: !!process.env.SKIP_TYPE_CHECK,
	},
};

export default withContentCollections(withNextIntl(nextConfig));
