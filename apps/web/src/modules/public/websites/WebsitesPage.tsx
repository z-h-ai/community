"use client";

import { useSession } from "@/modules/account/auth/hooks/use-session";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import { Input } from "@community/ui/ui/input";
import { Textarea } from "@community/ui/ui/textarea";
import {
	ExternalLinkIcon,
	HeartIcon,
	GlobeIcon,
	SearchIcon,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import {
	PAGE_SIZE,
	recordWebsiteClick,
	useLikeWebsite,
	useSubmitWebsite,
	useUnlikeWebsite,
	useWebsites,
	type WebsiteItem,
} from "./hooks/use-websites";

/**
 * DEF-PUBLIC-006（B4）：网站收录公开页（/websites）。
 *
 * 花火设计语言（bg-hh-bg 画布 + 24px 圆角 1px line 卡 + orange primary 胶囊钮），
 * 数据全部来自既有 websites 端点（列表/点赞/点击计数/提交），端点能力零改动。
 */

const CARD_BASE =
	"rounded-[24px] border border-hh-line bg-hh-surface shadow-hh transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg";

const BTN_PRIMARY =
	"inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full bg-hh-primary px-[18px] text-sm font-semibold whitespace-nowrap text-hh-white shadow-hh-primary transition-[box-shadow,transform] duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 hover:shadow-[var(--hh-shadow-primary-hover)] active:scale-[0.97]";

function WebsiteCard({ website }: { website: WebsiteItem }) {
	const { user } = useSession();
	const likeMutation = useLikeWebsite();
	const unlikeMutation = useUnlikeWebsite();
	// 列表端点不回传「当前用户是否已赞」，本地态从「未赞」起步；
	// POST 409（历史已赞）按服务端语义收敛为已赞态
	const [liked, setLiked] = useState(false);

	const handleToggleLike = () => {
		if (!user) {
			toast.error("请先登录");
			return;
		}
		if (liked) {
			unlikeMutation.mutate(website.id, {
				onSuccess: () => setLiked(false),
			});
		} else {
			likeMutation.mutate(website.id, {
				onSuccess: () => setLiked(true),
			});
		}
	};

	const hostname = useMemo(() => {
		try {
			return new URL(website.url).hostname;
		} catch {
			return website.url;
		}
	}, [website.url]);

	return (
		<article className={cn(CARD_BASE, "flex flex-col gap-3 p-5")}>
			<div className="flex items-start gap-3">
				<span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-[12px] bg-hh-orange-soft">
					{website.favicon ? (
						// eslint-disable-next-line @next/next/no-img-element
						<img
							src={website.favicon}
							alt=""
							loading="lazy"
							className="size-10 object-cover"
						/>
					) : (
						<GlobeIcon
							aria-hidden="true"
							className="size-5 text-hh-orange-d"
						/>
					)}
				</span>
				<div className="min-w-0 flex-1">
					<h3 className="line-clamp-1 text-base leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
						{website.name}
					</h3>
					<p className="mt-0.5 truncate text-[12px] text-hh-muted">
						{hostname}
						{website.category ? ` · ${website.category}` : ""}
					</p>
				</div>
			</div>

			{website.description ? (
				<p className="line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
					{website.description}
				</p>
			) : null}

			{website.tags.length > 0 ? (
				<div className="flex flex-wrap gap-1.5">
					{website.tags.slice(0, 6).map((tag) => (
						<span
							key={tag}
							className="inline-flex h-6 items-center rounded-full bg-hh-fill px-2.5 text-xs text-hh-muted"
						>
							{tag}
						</span>
					))}
				</div>
			) : null}

			<div className="mt-auto flex items-center justify-between gap-2 pt-1">
				<button
					type="button"
					onClick={handleToggleLike}
					disabled={
						likeMutation.isPending || unlikeMutation.isPending
					}
					aria-pressed={liked}
					aria-label={liked ? "取消点赞" : "点赞"}
					className={cn(
						"inline-flex h-8 items-center gap-1 rounded-full px-3 text-[13px] font-semibold transition-colors",
						liked
							? "bg-hh-orange-soft text-hh-orange-d"
							: "bg-hh-fill text-hh-muted hover:text-hh-ink",
					)}
				>
					<HeartIcon
						aria-hidden="true"
						className={cn("size-3.5", liked && "fill-current")}
					/>
					{website.likeCount}
				</button>
				{/* 出站跳转 + 旁路点击计数（公开端点，未登录也可点） */}
				<a
					href={website.url}
					target="_blank"
					rel="noopener noreferrer nofollow"
					onClick={() => recordWebsiteClick(website.id)}
					className={cn(
						"inline-flex h-8 items-center gap-1 rounded-full bg-hh-ink px-3.5 text-[13px] font-semibold text-hh-white",
						"transition-transform duration-200 ease-hh active:scale-[0.97]",
					)}
				>
					<ExternalLinkIcon aria-hidden="true" className="size-3.5" />
					访问
				</a>
			</div>
		</article>
	);
}

function SubmitWebsiteDialog({
	open,
	onOpenChange,
}: {
	open: boolean;
	onOpenChange: (open: boolean) => void;
}) {
	const router = useRouter();
	const submitMutation = useSubmitWebsite(() => {
		onOpenChange(false);
	});
	const [name, setName] = useState("");
	const [url, setUrl] = useState("");
	const [description, setDescription] = useState("");
	const [category, setCategory] = useState("");
	const [tagsInput, setTagsInput] = useState("");

	const handleSubmit = () => {
		const trimmedUrl = url.trim();
		try {
			new URL(trimmedUrl);
		} catch {
			toast.error("请输入合法的网站地址（含 https://）");
			return;
		}
		if (!name.trim()) {
			toast.error("请填写网站名称");
			return;
		}
		const tags = tagsInput
			.split(/[,，\s]+/)
			.map((tag) => tag.trim())
			.filter(Boolean)
			.slice(0, 10);
		submitMutation.mutate({
			name: name.trim().slice(0, 100),
			url: trimmedUrl,
			description: description.trim().slice(0, 500) || undefined,
			category: category.trim().slice(0, 50) || undefined,
			tags,
		});
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* MODAL-FIT-R1 表单类 → sm:max-w-2xl */}
			<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle className="text-hh-ink">
						提交网站收录
					</DialogTitle>
					<DialogDescription className="text-hh-muted">
						提交后经社区审核通过即公开展示
					</DialogDescription>
				</DialogHeader>
				<div className="space-y-3">
					{/* MODAL-FIT-R1 字段栅格：名称/地址 grid-cols-1 sm:grid-cols-2 + gap-4（移动单列，字段顺序不变） */}
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div className="space-y-1">
							<label
								htmlFor="website-name"
								className="text-[13px] font-semibold text-hh-ink"
							>
								网站名称 *
							</label>
							<Input
								id="website-name"
								value={name}
								onChange={(event) =>
									setName(event.target.value)
								}
								maxLength={100}
								placeholder="站点名称"
								className="rounded-[12px] border-hh-line bg-hh-bg"
							/>
						</div>
						<div className="space-y-1">
							<label
								htmlFor="website-url"
								className="text-[13px] font-semibold text-hh-ink"
							>
								网站地址 *
							</label>
							<Input
								id="website-url"
								value={url}
								onChange={(event) => setUrl(event.target.value)}
								placeholder="https://example.com"
								className="rounded-[12px] border-hh-line bg-hh-bg"
							/>
						</div>
					</div>
					<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
						<div className="space-y-1">
							<label
								htmlFor="website-category"
								className="text-[13px] font-semibold text-hh-ink"
							>
								分类
							</label>
							<Input
								id="website-category"
								value={category}
								onChange={(event) =>
									setCategory(event.target.value)
								}
								maxLength={50}
								placeholder="如：开发工具"
								className="rounded-[12px] border-hh-line bg-hh-bg"
							/>
						</div>
						<div className="space-y-1">
							<label
								htmlFor="website-tags"
								className="text-[13px] font-semibold text-hh-ink"
							>
								标签（空格/逗号分隔，最多 10 个）
							</label>
							<Input
								id="website-tags"
								value={tagsInput}
								onChange={(event) =>
									setTagsInput(event.target.value)
								}
								placeholder="ai frontend"
								className="rounded-[12px] border-hh-line bg-hh-bg"
							/>
						</div>
					</div>
					<div className="space-y-1">
						<label
							htmlFor="website-description"
							className="text-[13px] font-semibold text-hh-ink"
						>
							简介
						</label>
						<Textarea
							id="website-description"
							value={description}
							onChange={(event) =>
								setDescription(event.target.value)
							}
							maxLength={500}
							rows={3}
							placeholder="一句话介绍这个网站"
							className="rounded-[12px] border-hh-line bg-hh-bg"
						/>
					</div>
				</div>
				<DialogFooter className="gap-2">
					<Button
						type="button"
						variant="ghost"
						onClick={() => onOpenChange(false)}
						className="rounded-full"
					>
						取消
					</Button>
					<Button
						type="button"
						onClick={handleSubmit}
						disabled={submitMutation.isPending}
						className="rounded-full bg-hh-primary text-hh-white hover:bg-hh-primary"
					>
						{submitMutation.isPending ? "提交中…" : "提交"}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}

export function WebsitesPage() {
	const { user } = useSession();
	const router = useRouter();
	const [page, setPage] = useState(1);
	const [searchInput, setSearchInput] = useState("");
	const [search, setSearch] = useState("");
	const [submitOpen, setSubmitOpen] = useState(false);
	const { data, isLoading, isError } = useWebsites(page, search);

	const totalPages = data?.pagination.totalPages ?? 0;
	const total = data?.pagination.total ?? 0;

	const applySearch = () => {
		setPage(1);
		setSearch(searchInput);
	};

	// 提交走服务端 authMiddleware 401 闸（权限零放宽），此处仅提前拦截改善体验
	const openSubmit = () => {
		if (!user) {
			toast.error("请先登录");
			router.push("/auth/login");
			return;
		}
		setSubmitOpen(true);
	};

	return (
		<div className="min-h-screen bg-hh-bg">
			<div className="mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
				{/* 页头（值表 §2.2 .page-head 语言） */}
				<div className="flex flex-wrap items-end justify-between gap-3">
					<div>
						<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
							社区导航 · 网站收录
						</p>
						<h1 className="mt-2 text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink">
							网站收录
						</h1>
						<p className="mt-1.5 max-w-[520px] text-sm text-hh-muted">
							社区成员提交并审核通过的网站导航，点赞与点击数据实时累计
						</p>
					</div>
					<button
						type="button"
						onClick={openSubmit}
						className={BTN_PRIMARY}
					>
						提交网站
					</button>
				</div>

				{/* 搜索行 */}
				<form
					className="mt-6 flex gap-2"
					onSubmit={(event) => {
						event.preventDefault();
						applySearch();
					}}
				>
					<div className="relative flex-1">
						<SearchIcon
							aria-hidden="true"
							className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-hh-muted"
						/>
						<Input
							value={searchInput}
							onChange={(event) =>
								setSearchInput(event.target.value)
							}
							placeholder="搜索名称、简介或标签"
							aria-label="搜索网站"
							className="h-10 rounded-full border-hh-line bg-hh-surface pl-10"
						/>
					</div>
					<button type="submit" className={BTN_PRIMARY}>
						搜索
					</button>
				</form>

				{/* 列表 */}
				{isLoading ? (
					<div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{Array.from({ length: 6 }).map((_, index) => (
							<div
								key={index}
								className="h-[168px] animate-pulse rounded-[24px] border border-hh-line bg-hh-surface"
							/>
						))}
					</div>
				) : isError ? (
					<div className="mt-6 rounded-[24px] border border-dashed border-[var(--hh-line-dash-strong)] bg-hh-surface px-6 py-10 text-center">
						<p className="text-sm text-hh-muted">
							收录数据加载失败，请刷新重试
						</p>
					</div>
				) : !data || data.websites.length === 0 ? (
					<div className="mt-6 rounded-[24px] border border-dashed border-[var(--hh-line-dash-strong)] bg-hh-surface px-6 py-10 text-center">
						<h3 className="text-base font-bold text-hh-ink">
							{search
								? "没有匹配的收录网站"
								: "收录库正在等待第一个网站"}
						</h3>
						<p className="mx-auto mt-2 max-w-[460px] text-[13px] text-hh-muted">
							{search
								? "换个关键词试试"
								: "点击右上角「提交网站」，审核通过后即可公开展示"}
						</p>
					</div>
				) : (
					<>
						<p className="mt-6 text-[13px] text-hh-muted">
							共 {total} 个网站
						</p>
						<div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{data.websites.map((website) => (
								<WebsiteCard
									key={website.id}
									website={website}
								/>
							))}
						</div>

						{/* 分页 */}
						{totalPages > 1 ? (
							<div className="mt-8 flex items-center justify-center gap-3">
								<button
									type="button"
									disabled={page <= 1}
									onClick={() => setPage((p) => p - 1)}
									className="inline-flex h-9 items-center rounded-full bg-hh-surface px-4 text-[13px] font-semibold text-hh-ink shadow-hh transition-shadow hover:shadow-hh-lg disabled:opacity-40"
								>
									上一页
								</button>
								<span className="text-[13px] text-hh-muted">
									{page} / {totalPages}
								</span>
								<button
									type="button"
									disabled={page >= totalPages}
									onClick={() => setPage((p) => p + 1)}
									className="inline-flex h-9 items-center rounded-full bg-hh-surface px-4 text-[13px] font-semibold text-hh-ink shadow-hh transition-shadow hover:shadow-hh-lg disabled:opacity-40"
								>
									下一页
								</button>
							</div>
						) : null}
					</>
				)}
			</div>

			<SubmitWebsiteDialog
				open={submitOpen}
				onOpenChange={setSubmitOpen}
			/>
		</div>
	);
}
