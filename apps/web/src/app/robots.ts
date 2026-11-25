import type { MetadataRoute } from "next";

/**
 * Robots.txt configuration for Zhihui
 *
 * SEOP-7（SEO-12）：登录态私有面收敛出索引——/me（个人中心）、/admin（管理后台）、
 * /settings（设置）、/api/（接口面）全部 Disallow；对应页面组另有 robots
 * metadata noindex 双保险（(account) 三处 layout）。其余全站开放抓取。
 */
export default function robots(): MetadataRoute.Robots {
	return {
		rules: [
			{
				userAgent: "*",
				allow: "/",
				disallow: ["/me", "/admin", "/settings", "/api/"],
			},
		],
	};
}
