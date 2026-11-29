import { getAllPosts } from "@/modules/public/blog/utils/lib/posts";
import { config } from "@community/config";
import { db } from "@community/lib-server/database";
import { getBaseUrl } from "@community/lib-shared/utils";
import { allLegalPages } from "content-collections";
import type { MetadataRoute } from "next";
import { docsSource } from "./docs-source";

const baseUrl = getBaseUrl();
const localeKeys = Object.keys(config.i18n.locales);

const staticMarketingPages = ["", "/changelog"];

// SEOP-4（SEO-06）：内容页收录量级上限——社区 UGC 量增长后由分页/索引 sitemap 扩展
const MAX_COMMUNITY_ENTITIES = 200;

// Cache sitemap for 1 hour to avoid repeated compilation during build
const CACHE_DURATION = 60 * 60 * 1000;
let cachedSitemap: MetadataRoute.Sitemap | null = null;
let lastCacheTime = 0;

/**
 * SEOP-4（SEO-06）：从 DB 取社区内容页（帖子/项目/活动/公开名片）。
 * - 项目取 shortId 优先（与站内卡片链接 `/projects/${shortId || id}` 规范形态一致），
 *   且只收个人作品（活动作品不进公开作品面收录，其入口是活动投稿页）
 * - 名片只收 profilePublic 且 username 非空的用户（否则详情页 notFound，收了是死链）
 * - DB 故障时返回空数组，保底静态页仍可收录（sitemap 不因 DB 挂而 500）
 */
async function getCommunityEntityPages(): Promise<
	Array<{ path: string; lastModified: Date | null }>
> {
	try {
		const [posts, projects, events, users] = await Promise.all([
			db.post.findMany({
				select: { id: true, updatedAt: true },
				orderBy: { createdAt: "desc" },
				take: MAX_COMMUNITY_ENTITIES,
			}),
			db.project.findMany({
				// 作品隔离（F2）：与公开作品列表同口径，只收个人作品；活动作品
				// （isSubmission=true）的入口是活动投稿页，不在站内作品索引里收录
				where: { isSubmission: false },
				select: { id: true, shortId: true, updatedAt: true },
				orderBy: { createdAt: "desc" },
				take: MAX_COMMUNITY_ENTITIES,
			}),
			db.event.findMany({
				select: { id: true, updatedAt: true },
				orderBy: { createdAt: "desc" },
				take: MAX_COMMUNITY_ENTITIES,
			}),
			db.user.findMany({
				where: { profilePublic: true, username: { not: null } },
				select: { username: true, updatedAt: true },
				orderBy: { createdAt: "desc" },
				take: MAX_COMMUNITY_ENTITIES,
			}),
		]);

		return [
			...posts.map((row) => ({
				path: `/posts/${row.id}`,
				lastModified: row.updatedAt,
			})),
			...projects.map((row) => ({
				path: `/projects/${row.shortId || row.id}`,
				lastModified: row.updatedAt,
			})),
			...events.map((row) => ({
				path: `/events/${row.id}`,
				lastModified: row.updatedAt,
			})),
			...users.map((row) => ({
				path: `/u/${row.username}`,
				lastModified: row.updatedAt,
			})),
		];
	} catch (error) {
		console.error("[sitemap] community entities query failed:", error);
		return [];
	}
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
	const now = Date.now();

	// Return cached sitemap if it's still valid
	if (cachedSitemap && now - lastCacheTime < CACHE_DURATION) {
		return cachedSitemap;
	}

	// Generate fresh sitemap
	console.log("[sitemap] Generating fresh sitemap...");

	const posts = await getAllPosts();
	const communityPages = await getCommunityEntityPages();
	const uniqueUrls = new Map<string, MetadataRoute.Sitemap[number]>();

	const normalizePath = (path: string) => {
		const clean = path.startsWith("/") ? path : `/${path}`;
		const segments = clean.split("/").filter(Boolean);
		if (segments.length > 0 && localeKeys.includes(segments[0])) {
			const stripped = segments.slice(1);
			return stripped.length > 0 ? `/${stripped.join("/")}` : "/";
		}
		return clean === "" ? "/" : clean;
	};

	const addUrl = (path: string, lastModified?: Date | null) => {
		const url = new URL(normalizePath(path), baseUrl).href;
		if (!uniqueUrls.has(url)) {
			uniqueUrls.set(url, {
				url,
				lastModified: lastModified || new Date(),
			});
		}
	};

	staticMarketingPages.forEach((page) => {
		addUrl(page);
	});

	posts.forEach((post) => {
		addUrl(`/blog/${post.path}`);
	});

	allLegalPages.forEach((page) => {
		const fileName = page._meta.fileName.replace(/\.mdx?$/, "");
		const fileParts = fileName.split(".");
		const basePath =
			fileParts.length > 1 ? fileParts.slice(0, -1).join(".") : fileName;
		addUrl(`/legal/${basePath}`);
	});

	docsSource.getPages().forEach((page) => {
		const slugs =
			page.slugs[0] && localeKeys.includes(page.slugs[0])
				? page.slugs.slice(1)
				: page.slugs;
		addUrl(`/docs/${slugs.join("/")}`);
	});

	// SEOP-4（SEO-06）：补社区内容页（原 sitemap 只有营销/blog/legal/docs，
	// 全部 /posts /projects /events /u 详情一条未收录）
	communityPages.forEach((page) => {
		addUrl(page.path, page.lastModified);
	});

	const sitemapData = Array.from(uniqueUrls.values());

	// Cache the result
	cachedSitemap = sitemapData;
	lastCacheTime = now;

	console.log(
		`[sitemap] Generated sitemap with ${sitemapData.length} entries`,
	);

	return sitemapData;
}
