"use client";

import { config } from "@community/config";
import { useContactFormConfig } from "@/hooks/useSiteConfig";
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
				<div className="container max-w-6xl py-6 text-center text-[13px] text-hh-muted pb-24 md:pb-6">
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

	return (
		<footer className="border-t border-border bg-background pb-24 pt-8 text-[11px] text-muted-foreground lg:pb-8">
			<div className="container flex flex-col gap-6">
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
					<div>
						<Logo className="[&_img]:h-8 [&_img]:md:h-8" />
						<p className="mt-2">
							© {new Date().getFullYear()} {config.appName}.{" "}
							{t("common.menu.allrights")}
						</p>
					</div>
					<div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold uppercase tracking-wider">
						<Link href="/blog">{t("common.menu.blog")}</Link>
						<Link href="/changelog">
							{t("common.menu.changelog")}
						</Link>
						<Link href="/legal/privacy-policy">
							{t("common.menu.privacy")}
						</Link>
						<Link href="/legal/terms">
							{t("common.menu.terms")}
						</Link>
						{contactFormConfig.enabled ? (
							<Link href="/contact">
								{t("common.menu.contact")}
							</Link>
						) : null}
					</div>
				</div>

				<div className="flex flex-wrap gap-x-4 gap-y-1 text-[11px]">
					<a
						href="https://beian.miit.gov.cn"
						target="_blank"
						rel="noopener noreferrer"
						className="hover:text-foreground"
					>
						粤ICP备2025404568号-1
					</a>
					<a
						href="https://01mvp.com"
						target="_blank"
						rel="noopener noreferrer"
						className="hover:text-foreground"
					>
						Powered by 01MVP
					</a>
				</div>
			</div>
		</footer>
	);
}
