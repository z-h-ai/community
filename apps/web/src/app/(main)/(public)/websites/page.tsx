import { WebsitesPage } from "@/modules/public/websites/WebsitesPage";

/**
 * DEF-PUBLIC-006（B4）：网站收录公开页。
 *
 * 此前 routes/websites.ts 五条端点（列表/提交/点击计数/点赞/取消点赞）
 * 全站零前端调用方，收录整域不可达。本页为纯消费方：端点能力零改动、
 * 权限零放宽（click 公开维持、like/submit 维持服务端 401 闸）。
 * 公开内容页，无需 middleware 保护表覆盖（口径同 /about 等 DEF-PUBLIC-005 五页）。
 */

export const metadata = {
	title: "网站收录",
	description: "社区成员提交并审核通过的网站导航",
};

export default function Page() {
	return <WebsitesPage />;
}
