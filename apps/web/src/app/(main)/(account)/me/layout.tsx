import type { Metadata } from "next";
import type { PropsWithChildren } from "react";

// SEOP-7（SEO-12）：个人中心整组 noindex（/me 页面组本为登录态私有页；
// me/page.tsx 是 client 组件无法导 metadata，故以本 server layout 统一声明。
// 与 robots.txt Disallow: /me 双保险，页面组仍可被直链访问，仅不入索引）
export const metadata: Metadata = {
	robots: { index: false, follow: false },
};

export default function MeLayout({ children }: PropsWithChildren) {
	return children;
}
