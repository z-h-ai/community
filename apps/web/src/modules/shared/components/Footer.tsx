"use client";

import { useContactFormConfig } from "@/hooks/useSiteConfig";
import { config } from "@community/config";
import { Logo } from "@community/ui/shared/Logo";
import { useTranslations } from "next-intl";
import Link from "next/link";

interface FooterProps {
	variant?: "minimal" | "full";
}

export function Footer({ variant = "full" }: FooterProps) {
	const t = useTranslations();
	const { data: contactFormConfig } = useContactFormConfig();

	if (variant === "minimal") {
		// 值表 §2.2 页脚语言（style.css:50-53）：13px / var(--muted)、上边框
		// 1px var(--line)（全出血）。S-04 登记② 旧语言 text-foreground/60 text-xs
		// 清除（工单 IMPL-S-05 任务 2）；布局内距（py-6 / pb-24 md:pb-6）与
		// DOM 文案保持不变，仅换文字/分隔线视觉语言。
		return (
			<footer className="w-full border-t border-hh-line">
				<div className="container py-6 text-center text-[13px] text-hh-muted pb-24 md:pb-6">
					<span>
						<a
							href="https://01mvp.com"
							target="_blank"
							rel="noopener noreferrer"
						>
							Powered by 01MVP
						</a>
					</span>
					<span className="opacity-50"> | </span>
					<Link href="/legal/privacy-policy">
						{t("common.menu.privacy")}
					</Link>
					<span className="opacity-50"> | </span>
					<Link href="/legal/terms">{t("common.menu.terms")}</Link>
				</div>
			</footer>
		);
	}

	/*
	 * full 变体（T-SHELL-FIX-01，RUN-20261119-HH3A · QV T-SHELL-QV-01 FAIL#1）：
	 * 旧语言 text-[11px] + text-muted-foreground(zinc) 清除，换值表 §2.2 页脚语言
	 * （style.css:50-53：13px / var(--muted)、上边框 1px var(--line)、链接 hover ink）。
	 * DOM/链接集（blog/changelog/legal/contact/ICP 备案/Powered by）保持不变；
	 * 移动端 pb-24 让位 fixed TabBar 的既有口径保留。
	 */
	return (
		<footer className="border-t border-hh-line bg-hh-bg pb-24 pt-8 text-[13px] text-hh-muted lg:pb-8">
			{/*
			 * DARK-R1-SHELL（WIDTH-03）：桌面壳层平铺——<lg 保持原单列流
			 * （DOM 顺序不动）；≥lg 转 12 列 grid：品牌+版权 | 主链接排（右列
			 * 首行），公司信息 | 孤儿页入口排（右列次行），备案号全宽收尾带
			 * 分隔线。块1 用 lg:contents 让子块直接成为 grid item，四块按
			 * col-start/row-start 显式落位，移动/平板视觉零变化。
			 */}
			<div className="container flex flex-col gap-6 lg:grid lg:grid-cols-12 lg:gap-x-10 lg:gap-y-5">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between lg:contents">
					<div className="lg:col-start-1 lg:col-span-5 lg:row-start-1">
						<Logo className="[&_img]:h-8 [&_img]:md:h-8" />
						<p className="mt-2">
							© {new Date().getFullYear()} {config.appName}.{" "}
							{t("common.menu.allrights")}
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13px] font-semibold lg:col-start-6 lg:col-span-7 lg:row-start-1 lg:content-start lg:gap-x-5">
						<Link href="/blog" className="hover:text-hh-ink">
							{t("common.menu.blog")}
						</Link>
						<Link href="/changelog" className="hover:text-hh-ink">
							{t("common.menu.changelog")}
						</Link>
						<Link
							href="/legal/privacy-policy"
							className="hover:text-hh-ink"
						>
							{t("common.menu.privacy")}
						</Link>
						<Link href="/legal/terms" className="hover:text-hh-ink">
							{t("common.menu.terms")}
						</Link>
						{contactFormConfig.enabled ? (
							<Link href="/contact" className="hover:text-hh-ink">
								{t("common.menu.contact")}
							</Link>
						) : null}
					</div>
				</div>

				{/*
				 * DEF-PUBLIC-005（B3）：PUBLIC 孤儿页入口回收——/about /members
				 * /roles /tools/agenda-generator /insights 此前全站零入站活链
				 * （B1 §三 O-10/O-11/O-15，仅 /insights 页内自链），内容资产沉没。
				 * 页脚统一补可达入口；/members 为登录闸门页（游客可见登录 CTA），
				 * 其余为公开内容页，均无需 middleware 保护。
				 */}
				<div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] lg:col-start-6 lg:col-span-7 lg:row-start-2 lg:gap-x-5">
					<Link href="/about" className="hover:text-hh-ink">
						{t("common.menu.aboutCommunity")}
					</Link>
					<Link href="/members" className="hover:text-hh-ink">
						{t("common.menu.members")}
					</Link>
					<Link href="/roles" className="hover:text-hh-ink">
						{t("common.menu.roles")}
					</Link>
					<Link
						href="/tools/agenda-generator"
						className="hover:text-hh-ink"
					>
						{t("common.menu.agendaGenerator")}
					</Link>
					<Link href="/insights" className="hover:text-hh-ink">
						{t("common.menu.insights")}
					</Link>
					{/* DEF-PUBLIC-006（B4）：网站收录域入口——websites 五条端点
					    （列表/提交/点击计数/点赞/取消点赞）此前全站零前端调用方，
					    /websites 收录页为唯一消费面，与上排孤儿页同一回收口径 */}
					<Link href="/websites" className="hover:text-hh-ink">
						{t("common.menu.websites")}
					</Link>
				</div>

				{/* 2026-11-25 main 侧 59bd9bf：页脚补充公司业务简介、办公地址与
				 * 联系方式（公安备案审核要求），与上排入口排、下方备案号区相邻 */}
				<div className="flex flex-col gap-1 text-[13px] leading-5 lg:col-start-1 lg:col-span-5 lg:row-start-2">
					<p>
						深圳市智回科技有限公司 · 专注 AI 社区与智能应用产品研发
					</p>
					<p>
						地址：深圳市龙岗区平湖街道禾花社区富安大道8号海源创新中心802K2
					</p>
					<p>
						电话：17679982347 · 邮箱：
						<a
							href="mailto:contact@z-h-ai.com"
							className="hover:text-hh-ink"
						>
							contact@z-h-ai.com
						</a>
					</p>
				</div>

				<div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] lg:col-span-12 lg:row-start-3 lg:mt-1 lg:border-t lg:border-hh-line lg:pt-5">
					<a
						href="https://beian.miit.gov.cn"
						target="_blank"
						rel="noopener noreferrer"
						className="hover:text-hh-ink"
					>
						粤ICP备2025404568号-1
					</a>
					<a
						href="https://01mvp.com"
						target="_blank"
						rel="noopener noreferrer"
						className="hover:text-hh-ink"
					>
						Powered by 01MVP
					</a>
				</div>
			</div>
		</footer>
	);
}
