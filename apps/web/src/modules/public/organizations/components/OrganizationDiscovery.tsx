"use client";
import type { MarketingOrganizationListItem } from "@community/lib-shared/api/api-fetchers";
import { cn } from "@community/lib-shared/utils";
import { getAllTags } from "@community/lib-shared/utils";
import { OrganizationLogo } from "@shared/organizations/components/OrganizationLogo";
import { Filter, MapPin, Search, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useState } from "react";
import { useOrganizations } from "../hooks/useOrganizations";
import {
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_CARD_INTERACTIVE,
	HH_CHIP_DEFAULT,
	HH_CHIP_SELECTED,
	HH_H3,
	HH_MUTED_TEXT,
	HH_NOTICE,
	HH_PILL,
	HH_SEARCH_INPUT,
	HH_TAG_MUTED,
} from "./huahuo-organizations";

interface OrganizationDiscoveryProps {
	userOrganizations?: Array<{
		id: string;
		name: string;
		slug: string | null;
	}>;
}

/**
 * P099 组织目录 · 工单 IMPL-R1-09（花火形态）
 *
 * 视觉取值（值表 huahuo-derived-v1.md，常量见 huahuo-organizations.ts）：
 * - 搜索/筛选工具栏 = §10.4 `.bar`（`.search` 44px 圆角 16px surface+shadow-hh
 *   无边框、focus 橙边 + 橙 15% 环；操作件用 `.pill` 32px 胶囊）。
 * - 标签多选 = §10.3 `.chips`（默认 fill/muted、选中 orange 底白字）。
 * - 组织卡 = §10.2 `.card`（24px 圆角、1px line、surface、shadow-hh）+
 *   可点卡 hover（升 --shadow-lg + -2px）；卡内标题 `.h3` 16/700、说明 13px
 *   muted 两行截断、标签 `.tag` 默认、页脚 12px muted + 年份 var(--en)。
 * - 空态/错误 = §10.2 `.card.dashed`（40px 24px 居中）与 §10.3 `.notice`。
 * 行为零变化：搜索/筛选/分页状态机、useOrganizations 参数、链接去向全部保持。
 */
export function OrganizationDiscovery({
	userOrganizations,
}: OrganizationDiscoveryProps) {
	const [searchQuery, setSearchQuery] = useState("");
	const [selectedTags, setSelectedTags] = useState<string[]>([]);
	const [currentPage, setCurrentPage] = useState(1);
	const [showFilters, setShowFilters] = useState(false);

	const availableTags = getAllTags();

	const { data, isLoading, error } = useOrganizations({
		search: searchQuery,
		tags: selectedTags,
		page: currentPage,
		limit: 12,
	});

	const organizations: MarketingOrganizationListItem[] =
		data?.organizations ?? [];
	const totalPages = data?.pagination.totalPages || 1;

	const handleTagToggle = useCallback((tag: string) => {
		setSelectedTags((prev) =>
			prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag],
		);
		setCurrentPage(1);
	}, []);

	const clearFilters = useCallback(() => {
		setSearchQuery("");
		setSelectedTags([]);
		setCurrentPage(1);
	}, []);

	const handleSearchChange = useCallback(
		(e: React.ChangeEvent<HTMLInputElement>) => {
			setSearchQuery(e.target.value);
			setCurrentPage(1);
		},
		[],
	);

	const hasActiveFilters = searchQuery || selectedTags.length > 0;

	return (
		<div>
			{/* 已加入组织的快捷入口（主 CTA 橙，§10.1 .btn-primary .btn-sm） */}
			{userOrganizations && userOrganizations.length > 0 && (
				<div className="mb-6">
					<Link
						href={`/orgs/${userOrganizations[0].slug || userOrganizations[0].id}`}
						className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
					>
						进入我的组织
					</Link>
				</div>
			)}

			{/* Search and Filters（§10.4 .bar：搜索 + 操作件，wrap gap 10px） */}
			<div className="mb-6 space-y-3">
				<div className="flex flex-col gap-2.5 sm:flex-row">
					<div className="relative flex-1">
						<Search className="pointer-events-none absolute top-1/2 left-4 h-4 w-4 -translate-y-1/2 text-hh-muted" />
						<input
							placeholder="搜索组织名称或地址..."
							value={searchQuery}
							onChange={handleSearchChange}
							className={HH_SEARCH_INPUT}
						/>
					</div>
					<div className="flex gap-2">
						<button
							type="button"
							onClick={() => setShowFilters(!showFilters)}
							className={HH_PILL}
						>
							<Filter className="h-3.5 w-3.5" />
							按标签筛选
							{selectedTags.length > 0 && (
								<span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-hh-primary px-1.5 text-[11px] leading-none font-bold text-hh-white">
									{selectedTags.length}
								</span>
							)}
						</button>

						{hasActiveFilters && (
							<button
								type="button"
								onClick={clearFilters}
								className={HH_PILL}
							>
								<X className="h-3.5 w-3.5" />
								清除
							</button>
						)}
					</div>
				</div>

				{/* Tag Filters（§10.2 .card 容器 + §10.3 .chips 多选语言） */}
				{showFilters && (
					<div className={cn(HH_CARD, "p-4")}>
						<h4 className="mb-3 text-[13px] font-bold text-hh-ink">
							选择标签
						</h4>
						<div className="flex max-h-32 flex-wrap gap-1.5 overflow-y-auto">
							{availableTags.map((tag) => (
								<button
									key={tag}
									type="button"
									onClick={() => handleTagToggle(tag)}
									className={cn(
										"rounded-full border px-3 py-1 text-xs font-semibold transition-colors duration-200 ease-hh",
										selectedTags.includes(tag)
											? HH_CHIP_SELECTED
											: HH_CHIP_DEFAULT,
									)}
								>
									{tag}
								</button>
							))}
						</div>
					</div>
				)}

				{/* Active Filters Display（§10.5 .tag 语言，可移除） */}
				{selectedTags.length > 0 && (
					<div className="flex flex-wrap items-center gap-1.5">
						<span className="text-xs text-hh-muted">已选:</span>
						{selectedTags.map((tag) => (
							<button
								key={tag}
								type="button"
								onClick={() => handleTagToggle(tag)}
								className={cn(
									HH_TAG_MUTED,
									"cursor-pointer gap-1 hover:text-hh-ink",
								)}
							>
								{tag}
								<X className="h-2.5 w-2.5" />
							</button>
						))}
					</div>
				)}
			</div>

			{/* Error（§10.3 .notice：orange-soft 底 orange-d 字 + 虚线空态容器语言） */}
			{error && (
				<div className="space-y-4">
					<div className={HH_NOTICE}>
						加载组织失败，请检查网络连接或稍后重试。
					</div>
					<div className={HH_CARD_DASHED}>
						<button
							type="button"
							onClick={() => window.location.reload()}
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
						>
							重新加载
						</button>
					</div>
				</div>
			)}

			{/* Organizations Grid */}
			{/* D-ORG-04a（X-8）：产物 CSS lg: 排在 sm:/md: 之前，同属性会被低档
			覆盖致桌面只剩 2 列——移动默认单列 + 单 lg 档 3 列，不叠中间档 */}
			{!error && isLoading ? (
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
					{[0, 1, 2, 3, 4, 5].map((i) => (
						<div
							key={i}
							className="rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-hh"
						>
							<div className="mb-3 flex items-center gap-3">
								<div className="size-10 shrink-0 animate-pulse rounded-[12px] bg-hh-fill" />
								<div className="h-4 w-2/3 animate-pulse rounded-full bg-hh-fill" />
							</div>
							<div className="mb-3 space-y-2">
								<div className="h-3 w-full animate-pulse rounded-full bg-hh-fill" />
								<div className="h-3 w-3/5 animate-pulse rounded-full bg-hh-fill" />
							</div>
							<div className="h-3 w-1/3 animate-pulse rounded-full bg-hh-fill" />
						</div>
					))}
				</div>
			) : !error && organizations.length === 0 ? (
				<div className={HH_CARD_DASHED}>
					<h3 className={cn(HH_H3, "mb-2")}>没有找到相关组织</h3>
					<p className={cn(HH_MUTED_TEXT, "mx-auto mb-6 max-w-md")}>
						尝试调整搜索条件或清除筛选。
					</p>
					{hasActiveFilters ? (
						<button
							type="button"
							onClick={clearFilters}
							className={cn(HH_BTN_PRIMARY, HH_BTN_SM)}
						>
							清除所有筛选
						</button>
					) : null}
				</div>
			) : !error ? (
				// D-ORG-04a（X-8）：同上——移动单列 + 单 lg 档 3 列（骨架与实体网格同口径）
				<div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
					{organizations.map((org) => (
						<Link
							key={org.id}
							href={`/orgs/${org.slug || org.id}`}
							className="block"
						>
							<div
								className={cn(
									HH_CARD,
									HH_CARD_INTERACTIVE,
									"flex h-full flex-col gap-2 p-4",
								)}
							>
								{/* Header: Logo + Name + Location */}
								<div className="flex items-start gap-3">
									<OrganizationLogo
										name={org.name}
										logoUrl={org.logo}
										className="size-10 shrink-0 rounded-[12px]"
									/>
									<div className="min-w-0 flex-1">
										<h3
											className={cn(
												HH_H3,
												"line-clamp-1 text-[15px]",
											)}
										>
											{org.name}
										</h3>
										{org.location && (
											<div className="mt-0.5 flex items-center gap-1 text-xs text-hh-muted">
												<MapPin className="h-3 w-3 shrink-0" />
												<span className="truncate">
													{org.location}
												</span>
											</div>
										)}
									</div>
								</div>

								{/* Description（.work .body p：13px muted 两行截断） */}
								{(org.summary || org.description) && (
									<p className="line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
										{org.summary || org.description}
									</p>
								)}

								{/* Tags（§10.5 .tag 默认） */}
								{org.tags.length > 0 && (
									<div className="flex flex-wrap gap-1.5">
										{org.tags.slice(0, 3).map((tag) => (
											<span
												key={tag}
												className={HH_TAG_MUTED}
											>
												{tag}
											</span>
										))}
										{org.tags.length > 3 && (
											<span className="self-center text-xs font-semibold text-hh-muted">
												+{org.tags.length - 3}
											</span>
										)}
									</div>
								)}

								{/* Footer（1px line 分隔 + 12px muted，年份 var(--en)） */}
								<div className="mt-auto flex items-center justify-between border-t border-hh-line pt-2 text-xs text-hh-muted">
									<span className="truncate">
										寻找伙伴 · 产生链接
									</span>
									<span className="shrink-0 font-brand tabular-nums">
										{new Date(org.createdAt).getFullYear()}
									</span>
								</div>
							</div>
						</Link>
					))}
				</div>
			) : null}

			{/* Pagination（§10.4 .pills/.pill 胶囊 + disabled opacity .4） */}
			{totalPages > 1 && (
				<div className="mt-8 flex items-center justify-center gap-2">
					<button
						type="button"
						disabled={currentPage === 1}
						onClick={() => setCurrentPage(currentPage - 1)}
						className={HH_PILL}
					>
						上一页
					</button>
					<span className="px-2 font-brand text-[13px] tabular-nums text-hh-muted">
						{currentPage} / {totalPages}
					</span>
					<button
						type="button"
						disabled={currentPage === totalPages}
						onClick={() => setCurrentPage(currentPage + 1)}
						className={HH_PILL}
					>
						下一页
					</button>
				</div>
			)}
		</div>
	);
}
