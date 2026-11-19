"use client";

import type { Post } from "@/modules/public/blog/types";
import { cn } from "@community/lib-shared/utils";
import Image from "next/image";
import Link from "next/link";
import {
	HH_CARD,
	HH_CARD_INTERACTIVE,
	HH_COVER_LIST,
	HH_DATE_TEXT,
	HH_TAG_MUTED,
} from "./huahuo-blog";

/**
 * P074 /blog 列表卡（工单 IMPL-R1-13：list 版型，进入文章并返回列表零变化）。
 * 视觉：§10.2 `.card` + `a.card` 可点卡 hover（升 `--shadow-lg` + 上移 2px）、
 * §10.5 `.tag` 标签族、§8 封面 16/10 圆角 16px。
 * 行为零变化：`/blog/${path}` 链接（封面 stretch 链接 + 标题链接）原样保留，
 * 字段渲染顺序与空值分支（image/tags/excerpt/authorName/authorImage 条件）
 * 逐字零改动；日期格式化 Intl en-US 输出不变。
 */
export function PostListItem({ post }: { post: Post }) {
	const { title, excerpt, authorName, image, date, path, authorImage, tags } =
		post;

	return (
		<article className={cn(HH_CARD, HH_CARD_INTERACTIVE, "flex flex-col")}>
			{image ? (
				<div className={HH_COVER_LIST}>
					<Image
						src={image}
						alt={title}
						fill
						sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
						className="object-cover object-center"
					/>
					<Link href={`/blog/${path}`} className="absolute inset-0" />
				</div>
			) : null}

			{tags?.length ? (
				<div className="mb-3 flex flex-wrap gap-1.5">
					{tags.map((tag) => (
						<span key={tag} className={HH_TAG_MUTED}>
							{tag}
						</span>
					))}
				</div>
			) : null}

			<Link
				href={`/blog/${path}`}
				className="text-lg leading-[1.4] font-bold tracking-[-0.01em] text-hh-ink underline-offset-[3px] decoration-hh-orange/40 transition-colors duration-200 ease-hh hover:underline"
			>
				{title}
			</Link>
			{excerpt ? (
				<p className="mt-2 line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
					{excerpt}
				</p>
			) : null}

			<div className="flex-1" />

			<div className="mt-3 flex items-center justify-between gap-3 border-t border-hh-line pt-3">
				{authorName ? (
					<div className="flex min-w-0 items-center gap-2">
						{authorImage ? (
							<div className="relative size-[26px] shrink-0 overflow-hidden rounded-full border border-hh-line bg-hh-fill">
								<Image
									src={authorImage}
									alt={authorName}
									fill
									sizes="28px"
									className="object-cover object-center"
								/>
							</div>
						) : null}
						<p className="truncate text-[13px] leading-[1.6] text-hh-muted">
							{authorName}
						</p>
					</div>
				) : (
					<div />
				)}

				<time className={HH_DATE_TEXT}>
					{Intl.DateTimeFormat("en-US").format(new Date(date))}
				</time>
			</div>
		</article>
	);
}
