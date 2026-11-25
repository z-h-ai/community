import { getBaseUrl } from "@community/lib-shared/utils";

/**
 * T-PUBLIC-V32-04 SEOP-3/4（SEO-05/06）：OG 与 sitemap 共享基座工具。
 *
 * - getSiteUrl：部署域基座，env 驱动（NEXT_PUBLIC_SITE_URL ?? VERCEL_URL ?? localhost），
 *   页面 metadata 内禁止再硬编码生产域（原 /u 页 og:url 写死 www.z-h-ai.com 的根因）。
 * - SITE_FALLBACK_OG_IMAGE：全站兜底 og:image（品牌 logo stack 500x500），
 *   实体封面（post.images / project.screenshots / event.coverImage）缺失时使用。
 * - toMetaDescription：metadata description 统一剥 Markdown 取纯文本前 ~160 字
 *   （原项目详情页输出 "## 无障碍地图…" 原始语法的根因）。
 */
export const SITE_FALLBACK_OG_IMAGE = "/images/logo-stack.png";

export function getSiteUrl(): string {
	return getBaseUrl();
}

/** 剥 Markdown 语法为纯文本（展示层剥，不动数据）。 */
export function stripMarkdown(text: string): string {
	return text
		.replace(/!\[([^\]]*)\]\(([^)]*)\)/g, "$1") // 图片 ![alt](url) → alt
		.replace(/^#{1,6}\s+/gm, "") // 行首标题 #
		.replace(/\*\*([^*]*)\*\*/g, "$1") // 粗体 **
		.replace(/__([^_]*)__/g, "$1") // 粗体 __
		.replace(/\*([^*]+)\*/g, "$1") // 斜体 *
		.replace(/`+/g, "") // 行内/围栏代码反引号
		.replace(/\[([^\]]*)\]\(([^)]*)\)/g, "$1") // 链接 [text](url) → text
		.replace(/^>\s+/gm, "") // 引用 >
		.replace(/^[-*+]\s+/gm, "") // 行首列表标记
		.replace(/\s+/g, " ") // 换行与多空白折叠为单空格
		.trim();
}

/** metadata description：剥 Markdown → 截断 → 空值兜底。 */
export function toMetaDescription(
	text: string | null | undefined,
	fallback: string,
	max = 160,
): string {
	if (!text) return fallback;
	const plain = stripMarkdown(text);
	return plain.length > max ? `${plain.slice(0, max)}…` : plain || fallback;
}
