"use client";

import { cn } from "@community/lib-shared/utils";
import { useEffect, useState } from "react";

/**
 * EV-2（T-EVENTS-V32-01）：活动封面渐变 fallback——无封面图或图片加载失败时，
 * 按活动 id hash 稳定选一套花火配色（原型 .cover.auto c0-c3，style.css:122-125）
 * 渲染渐变底 + 装饰形 + 标题首字，不再空白/破图。同一活动刷新配色不变（hash 稳定）。
 *
 * 视觉值全部取自 DS 值表（docs/design-system/rules/huahuo-derived-v1.md §1.1/§2）：
 * ink/orange/orange-d/orange-soft/paper + c1 shape #E89878；渐变为基色上的
 * 统一光感 overlay（端点基色仍是 DS token）。
 */

/** 原型 app.js:156 hashOf——同式实现保证与原型 auto 封面同分布 */
function hashOf(t: string): number {
	return [...String(t)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
}

/**
 * 四套配色（原型 .cover.c0-c3）：bg 底色 / fg 首字色 / shape 装饰形色与圆角。
 * DARK-R1-T1：fg 一律 on-accent（--hh-on-accent：浅色 #fff / 暗色 #141413 反转），
 * 不再硬编码 #FFFFFF——暗色 ink 翻亮 (#f0eee6)、橙翻浅 (#e08a6b) 后白字白底
 * 1.15:1 不可辨；深字在两主题实测 15.9:1 / 7.0:1。shape 用已登记 token
 * --hh-cover-shape（值同 #E89878，去魔法值）。
 */
const PALETTE = [
	// c0：ink 底 on-accent 字 + 橙圆
	{
		bg: "var(--hh-ink)",
		fg: "var(--hh-on-accent)",
		shape: "var(--hh-orange)",
		shapeRadius: "9999px",
		overlay: "rgba(255,255,255,0.10)",
	},
	// c1：橙底 on-accent 字 + cover-shape 圆角方（style.css:123）
	{
		bg: "var(--hh-orange)",
		fg: "var(--hh-on-accent)",
		shape: "var(--hh-cover-shape)",
		shapeRadius: "30%",
		overlay: "rgba(255,255,255,0.16)",
	},
	// c2：paper 底 ink 字 + ink 窄圆
	{
		bg: "var(--hh-paper)",
		fg: "var(--hh-ink)",
		shape: "var(--hh-ink)",
		shapeRadius: "9999px",
		overlay: "rgba(255,255,255,0.45)",
	},
	// c3：orange-soft 底 orange-d 字 + 橙左下 100% 圆角（style.css:125）
	{
		bg: "var(--hh-orange-soft)",
		fg: "var(--hh-orange-d)",
		shape: "var(--hh-orange)",
		shapeRadius: "0 0 0 100%",
		overlay: "rgba(255,255,255,0.30)",
	},
] as const;

interface GradientCoverProps {
	/** hash 源：传活动 id（或 shortId）——同一活动稳定同一套配色 */
	id: string;
	/** 首字来源：活动标题 */
	title: string;
	/** 封面图 URL；给出时先渲染图片，加载失败降级渐变 */
	coverImage?: string;
	/** poster=完整自动封面（装饰形 + 大首字）；thumb=小缩略（仅首字） */
	variant?: "poster" | "thumb";
	/** 外层尺寸/圆角由调用方给（如 aspect-[4/3]、h-14 w-14 rounded-[12px]） */
	className?: string;
	/** 图片 alt（渐变态无装饰语义；有 children 时容器不再 aria-hidden） */
	alt?: string;
	/** 覆盖层内容（如详情头图的黑渐变 overlay + 标题/按钮），图片与渐变两态都渲染 */
	children?: React.ReactNode;
}

export function GradientCover({
	id,
	title,
	coverImage,
	variant = "poster",
	className,
	alt,
	children,
}: GradientCoverProps) {
	const [imgFailed, setImgFailed] = useState(false);
	// coverImage 变化时重置降级态：调用方换图（如封面选择器切换 URL）后应重试
	// 渲染新图，而不是沿用上一张图的失败结论
	useEffect(() => {
		setImgFailed(false);
	}, [coverImage]);
	const inner = children ? <>{children}</> : null;

	if (coverImage && !imgFailed) {
		return (
			<>
				{/* eslint-disable-next-line @next/next/no-img-element */}
				<img
					src={coverImage}
					alt={alt ?? ""}
					loading="lazy"
					onError={() => setImgFailed(true)}
					className={`h-full w-full object-cover ${className ?? ""}`}
				/>
				{inner}
			</>
		);
	}

	const c = PALETTE[hashOf(id) % PALETTE.length];
	const text = String(title).trim() || "花火活动";
	const isThumb = variant === "thumb";

	return (
		<div
			aria-hidden={children ? undefined : true}
			// cn/twMerge 让调用方 position 类（如 EventCard 的 absolute inset-0）
			// 覆盖默认 relative——此前模板字符串拼接两者共存，computed position
			// 落 relative 且无内容高度，h=0 + overflow-hidden 把整块渐变裁空
			className={cn("relative overflow-hidden", className)}
			style={{
				backgroundColor: c.bg,
				backgroundImage: `linear-gradient(135deg, rgba(255,255,255,0) 30%, ${c.overlay} 100%)`,
			}}
		>
			{/* 装饰形（原型 .cover.auto .shape：右上溢出圆/方） */}
			{!isThumb ? (
				<span
					className="absolute top-[-30%] right-[-18%] block aspect-square w-[70%]"
					style={{ background: c.shape, borderRadius: c.shapeRadius }}
				/>
			) : null}
			{/* 有 children（详情头图 overlay 自带标题）时文字整体退场避免叠字；
				thumb 小缩略空间有限保留首字；poster 排版完整标题（2026-11-26 用户
				裁决：单字封面信息量太差，标题是封面内容的一部分） */}
			{!children ? (
				isThumb ? (
					<span
						className="absolute inset-0 flex items-center justify-center font-brand text-sm font-bold"
						style={{ color: c.fg }}
					>
						{[...text][0]}
					</span>
				) : (
					<span className="absolute inset-x-0 bottom-0 flex flex-col p-5">
						<span
							className="line-clamp-3 font-brand text-2xl font-bold leading-snug tracking-tight"
							style={{ color: c.fg }}
						>
							{text}
						</span>
					</span>
				)
			) : null}
			{inner}
		</div>
	);
}
