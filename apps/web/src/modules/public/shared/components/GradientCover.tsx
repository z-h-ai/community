"use client";

import { cn } from "@community/lib-shared/utils";
import { useState } from "react";

/**
 * PB-1 全站图片 fallback（T-PUBLIC-V32-01）：
 * 「未加载 / 加载失败 / 无 src」统一渐变占位——花火 12 变量派生渐变 +
 * 标题首字，按实体 id hash 稳定配色（同实体刷新不变、跨实体分散）。
 * 仅渐变与文本，无外部图片依赖。
 */

// 花火色板派生的 6 组渐变（--hh-* tokens；深组配白字、浅组配 ink 字）。
// 不引入色板外的色相（零红/紫/蓝，与 DS 零彩原则一致）。
const GRADIENT_PRESETS: {
	background: string;
	text: string;
}[] = [
	{
		// 主橙 → 浅橙（海报橙海）
		background:
			"linear-gradient(135deg, var(--hh-orange) 0%, var(--hh-orange-soft) 100%)",
		text: "var(--hh-white, #ffffff)",
	},
	{
		// 深橙 → 主橙
		background:
			"linear-gradient(135deg, var(--hh-orange-d) 0%, var(--hh-orange) 100%)",
		text: "var(--hh-white, #ffffff)",
	},
	{
		// cover-shape → 浅橙（封面形语言）
		background:
			"linear-gradient(135deg, var(--hh-cover-shape) 0%, var(--hh-orange-soft) 100%)",
		text: "var(--hh-ink)",
	},
	{
		// 纸 → 填充（纸灰海）
		background:
			"linear-gradient(135deg, var(--hh-paper) 0%, var(--hh-fill) 100%)",
		text: "var(--hh-ink)",
	},
	{
		// 浅橙 → 底白
		background:
			"linear-gradient(135deg, var(--hh-orange-soft) 0%, var(--hh-bg) 100%)",
		text: "var(--hh-orange-d)",
	},
	{
		// ink-2 → muted（墨灰，深组）
		background:
			"linear-gradient(135deg, var(--hh-ink-2) 0%, var(--hh-muted) 100%)",
		text: "var(--hh-on-accent, #ffffff)",
	},
];

// djb2：同步纯函数，SSR/CSR 一致，无 hydration 风险
function hashSeed(seed: string): number {
	let hash = 5381;
	for (let i = 0; i < seed.length; i++) {
		hash = ((hash << 5) + hash + seed.charCodeAt(i)) >>> 0;
	}
	return hash;
}

function presetForSeed(seed: string) {
	return GRADIENT_PRESETS[hashSeed(seed) % GRADIENT_PRESETS.length];
}

function firstGlyph(title?: string | null): string {
	const t = (title ?? "").trim();
	if (!t) return "";
	// 取第一个「可见字符」：跳过 emoji/符号开头，优先字母数字与 CJK
	for (const ch of Array.from(t)) {
		if (/[\p{L}\p{N}]/u.test(ch)) return ch.toUpperCase();
	}
	return Array.from(t)[0]?.toUpperCase() ?? "";
}

interface GradientCoverProps {
	/** 稳定配色种子（实体 id；列表多图拼 index） */
	seedId: string;
	/** 取首字的标题（缺省无字） */
	title?: string | null;
	className?: string;
	/** 首字字号 class（默认自适应） */
	textClassName?: string;
	/**
	 * 占位文字版式：glyph=居中首字（默认，posts/projects 列表缩略不变）；
	 * title=左下完整标题排版（2026-11-26 用户裁决：活动门面单字信息量差，
	 * EventFeaturedHero 推荐位用 title）
	 */
	titleLayout?: "glyph" | "title";
}

/** 纯渐变占位（无图片语义，直接渲染） */
export function GradientCover({
	seedId,
	title,
	className,
	textClassName,
	titleLayout = "glyph",
}: GradientCoverProps) {
	const preset = presetForSeed(seedId);
	const glyph = firstGlyph(title);
	const titleText = (title ?? "").trim();
	const showTitle = titleLayout === "title" && titleText;
	return (
		<div
			aria-hidden="true"
			data-slot="gradient-cover"
			className={cn(
				"flex h-full w-full overflow-hidden",
				// title 版式走 flex-col justify-end（不依赖定位上下文，容器被
				// 调用方 absolute 化时也不会错位）；glyph 版式保持居中
				showTitle
					? "flex-col justify-end"
					: "items-center justify-center",
				className,
			)}
			style={{ background: preset.background }}
		>
			{showTitle ? (
				<span className="p-5">
					<span
						className="line-clamp-3 font-brand text-2xl font-bold leading-snug tracking-tight"
						style={{ color: preset.text }}
					>
						{titleText}
					</span>
				</span>
			) : glyph ? (
				<span
					className={cn(
						"font-brand leading-none select-none",
						textClassName ?? "text-4xl font-semibold",
					)}
					style={{ color: preset.text }}
				>
					{glyph}
				</span>
			) : null}
		</div>
	);
}

interface GradientImageProps {
	/** 图片地址；空值直接渲染渐变占位 */
	src?: string | null;
	seedId: string;
	title?: string | null;
	/** 容器（占位与 img 共用）class */
	className?: string;
	/** img 元素附加 class（object-cover 等由调用方传） */
	imgClassName?: string;
	alt?: string;
	/** 占位首字字号 class 透传 */
	textClassName?: string;
	/** 占位文字版式透传（glyph=首字 / title=标题排版） */
	titleLayout?: "glyph" | "title";
}

/**
 * 图片 + 渐变回退容器：
 * - 无 src → 渐变占位
 * - 加载失败（onError）→ 渐变占位
 * - 正常加载 → 图片（渐变作为底层，加载中自然露出）
 */
export function GradientImage({
	src,
	seedId,
	title,
	className,
	imgClassName,
	alt = "",
	textClassName,
	titleLayout,
}: GradientImageProps) {
	const [failed, setFailed] = useState(false);
	const showImage = Boolean(src) && !failed;
	return (
		<div
			data-slot="gradient-image"
			className={cn("relative overflow-hidden", className)}
		>
			<GradientCover
				seedId={seedId}
				title={title}
				className="absolute inset-0"
				textClassName={textClassName}
				titleLayout={titleLayout}
			/>
			{showImage ? (
				// eslint-disable-next-line @next/next/no-img-element
				<img
					src={src ?? undefined}
					alt={alt}
					loading="lazy"
					onError={() => setFailed(true)}
					className={cn("relative h-full w-full", imgClassName)}
				/>
			) : null}
		</div>
	);
}
