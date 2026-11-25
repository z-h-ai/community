"use client";

import { cn } from "@community/lib-shared/utils";
import { useQuery } from "@tanstack/react-query";
import { HeartIcon, MessageCircleIcon } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { HH_CARD, HH_CARD_DASHED, HH_SEC_TITLE } from "./huahuo-profile";

/**
 * DEF-PUBLIC-006（B4）：个人主页「评论」区块。
 *
 * 消费既有公开端点 GET /api/comments/user/:userId（此前全站零调用方）：
 * 非本人视角端点只回 ACTIVE 且未删除的评论（含删态口径在服务端，不在此放宽）；
 * 本人视角额外可见已删评论（服务端 includeDeleted 判定，本组件只做展示标记）。
 * 端点能力零改动、权限零放宽。加载失败静默收起，不影响主页其余区块。
 */

interface UserCommentItem {
	id: string;
	content: string;
	entityType: string;
	entityId: string;
	parentId: string | null;
	likeCount: number;
	replyCount: number;
	isDeleted: boolean;
	createdAt: string;
	_count: { likes: number; replies: number };
}

interface UserCommentsData {
	comments: UserCommentItem[];
	pagination: {
		page: number;
		limit: number;
		total: number;
		totalPages: number;
	};
}

const COMMENT_PAGE_SIZE = 10;

/** entityType → 公开详情路由（ARTICLE/ORGANIZATION 为预留枚举，无公开详情页，只出标签） */
const ENTITY_LINKS: Record<string, (entityId: string) => string> = {
	POST: (id) => `/posts/${id}`,
	PROJECT: (id) => `/projects/${id}`,
	EVENT: (id) => `/events/${id}`,
	TASK: (id) => `/tasks/${id}`,
};

function CommentEntityTag({
	entityType,
	entityId,
	t,
}: {
	entityType: string;
	entityId: string;
	t: ReturnType<typeof useTranslations>;
}) {
	const href = ENTITY_LINKS[entityType]?.(entityId);
	// 显式键位映射：不拼动态 i18n 键（next-intl 严格键型下动态键不可索引）
	const label = (() => {
		switch (entityType) {
			case "POST":
				return t("entityTypes.post");
			case "PROJECT":
				return t("entityTypes.project");
			case "EVENT":
				return t("entityTypes.event");
			case "TASK":
				return t("entityTypes.task");
			case "ARTICLE":
				return t("entityTypes.article");
			case "ORGANIZATION":
				return t("entityTypes.organization");
			default:
				return entityType;
		}
	})();
	if (!href) {
		return <span className="text-xs text-hh-muted">{label}</span>;
	}
	return (
		<Link
			href={href}
			className="text-xs font-semibold text-hh-orange-d hover:underline"
		>
			{label} →
		</Link>
	);
}

export function ProfileCommentsSection({ userId }: { userId: string }) {
	const t = useTranslations("userProfile");
	const locale = useLocale();
	// 收起/展开：主页评论足迹默认展示前 3 条，与页内其余区块的「条数截断」口径一致
	const [expanded, setExpanded] = useState(false);

	const { data, isLoading } = useQuery({
		queryKey: ["user-comments", userId],
		queryFn: async (): Promise<UserCommentsData> => {
			const response = await fetch(
				`/api/comments/user/${userId}?limit=${COMMENT_PAGE_SIZE}`,
			);
			if (!response.ok) {
				throw new Error("Failed to fetch user comments");
			}
			return (await response.json()) as UserCommentsData;
		},
		staleTime: 60 * 1000,
	});

	const comments = data?.comments ?? [];
	const total = data?.pagination.total ?? 0;

	// 无评论足迹/加载失败：整段隐藏（加载失败 react-query data 为空同口径，
	// 主页其余区块不受影响；对齐 ProjectsSection 空态隐藏口径）
	if (!isLoading && comments.length === 0) {
		return null;
	}

	const visible = expanded ? comments : comments.slice(0, 3);

	const formatDate = (value: string) => {
		try {
			return new Date(value).toLocaleDateString(
				locale?.startsWith("zh") ? "zh-CN" : "en-US",
				{ year: "numeric", month: "short", day: "numeric" },
			);
		} catch {
			return value;
		}
	};

	return (
		<div>
			<div className="mb-4 flex items-center gap-4">
				<h3 className={HH_SEC_TITLE}>
					{t("comments")}
					{total > 0 ? ` (${total})` : ""}
				</h3>
				<span aria-hidden className="h-px flex-1 bg-hh-line" />
			</div>

			{isLoading ? (
				<div className="space-y-3">
					{Array.from({ length: 3 }).map((_, index) => (
						<div
							key={index}
							className="h-[86px] animate-pulse rounded-[24px] border border-hh-line bg-hh-surface"
						/>
					))}
				</div>
			) : comments.length === 0 ? (
				<div className={cn(HH_CARD_DASHED, "px-6 py-8 text-center")}>
					<p className="text-[13px] text-hh-muted">
						{t("commentsEmpty")}
					</p>
				</div>
			) : (
				<div className="space-y-3">
					{visible.map((comment) => (
						<article
							key={comment.id}
							className={cn(
								HH_CARD,
								"p-5",
								comment.isDeleted && "opacity-60",
							)}
						>
							<div className="mb-1.5 flex items-center justify-between gap-3">
								<CommentEntityTag
									entityType={comment.entityType}
									entityId={comment.entityId}
									t={t}
								/>
								<span className="shrink-0 text-xs text-hh-muted">
									{formatDate(comment.createdAt)}
								</span>
							</div>
							<p
								className={cn(
									"text-[13px] leading-[1.6] text-hh-ink",
									comment.isDeleted &&
										"line-through decoration-hh-muted",
								)}
							>
								{comment.content}
							</p>
							{comment.isDeleted ? (
								<p className="mt-1.5 text-xs text-hh-muted">
									{t("deletedComment")}
								</p>
							) : null}
							<div className="mt-2.5 flex items-center gap-4 text-xs text-hh-muted">
								<span className="inline-flex items-center gap-1">
									<HeartIcon
										aria-hidden="true"
										className="size-3.5"
									/>
									{comment.likeCount}
								</span>
								<span className="inline-flex items-center gap-1">
									<MessageCircleIcon
										aria-hidden="true"
										className="size-3.5"
									/>
									{comment.replyCount}
								</span>
							</div>
						</article>
					))}

					{comments.length > 3 ? (
						<button
							type="button"
							onClick={() => setExpanded((value) => !value)}
							className="text-[13px] font-semibold text-hh-orange-d hover:underline"
						>
							{expanded
								? t("commentsCollapse")
								: t("commentsExpand")}
						</button>
					) : null}
				</div>
			)}
		</div>
	);
}
