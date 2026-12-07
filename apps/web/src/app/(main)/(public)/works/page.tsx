import {
	HH_CARD_DASHED,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG_INK,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";
import { listPlazaWorks } from "@/server/routes/works";
import { cn } from "@community/lib-shared/utils";
import type { Metadata } from "next";
import Link from "next/link";

export const revalidate = 60;

export const metadata: Metadata = {
	title: "作品广场",
	description: "浏览社区全部公开活动作品，按热度或最新排序。",
};

/**
 * P0?1 全站作品广场（花火形态）· HH-ITER-R1-A6
 *
 * - 数据：SSR 直连 Prisma（复用 GET /api/works/plaza 的 listPlazaWorks，
 *   同一公开闸 status ∧ isSubmission ∧ communityUseAuth + serializeSubmission
 *   公开裁剪）。A4 教训：RSC 不走 self-fetch（站点端口不符即整页 500）。
 * - 视觉：系列活动列表页（/events/series）同构语言——HH_PAGE_SHELL 版心 +
 *   页头 + 24px 圆角卡片网格 + 虚线空态；封面缺图走 paper 占位 + 装饰形。
 * - 排序：?sort=hot（票数降序，默认）| new（最新提交），RSC searchParams。
 */
export default async function WorksPlazaPage({
	searchParams,
}: {
	searchParams: Promise<{ sort?: string }>;
}) {
	const { sort: sortParam } = await searchParams;
	const sort = sortParam === "new" ? "new" : "hot";

	let works: Awaited<ReturnType<typeof listPlazaWorks>>["works"] = [];
	let failed = false;
	try {
		const result = await listPlazaWorks({ sort, page: 1, limit: 24 });
		works = result.works;
	} catch {
		// 库不可达回落空态卡片而非错误页（与系列活动列表同口径）
		failed = true;
	}

	return (
		<div className={HH_PAGE_SHELL}>
			{/* 面包屑（§2.2 .crumb） */}
			<div className="mb-3.5">
				<Link
					href="/events"
					className="text-[13px] text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-ink"
				>
					返回活动列表
				</Link>
			</div>

			{/* 页头（§2.2 .page-head） */}
			<div className="mb-6">
				<h1 className={HH_PAGE_TITLE}>作品广场</h1>
				<p className={HH_PAGE_SUB}>
					来自社区各活动的公开作品，看看大家都在做什么。
				</p>
			</div>

			{/* 排序切换 + 计数（§10.2 .card.soft 汇总行语言） */}
			<div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[24px] bg-hh-fill px-5 py-4">
				<dl className="flex items-center gap-9">
					<div>
						<dt className="text-xs text-hh-muted">作品数</dt>
						<dd className="font-brand text-base leading-none font-bold text-hh-ink tabular-nums">
							{failed ? "-" : works.length}
						</dd>
					</div>
				</dl>
				<div className="flex items-center gap-2">
					<Link
						href="/works?sort=hot"
						aria-current={sort === "hot" ? "page" : undefined}
						className={cn(
							"rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors duration-200 ease-hh",
							sort === "hot"
								? "bg-hh-primary text-hh-white"
								: "text-hh-muted hover:text-hh-ink",
						)}
					>
						最热
					</Link>
					<Link
						href="/works?sort=new"
						aria-current={sort === "new" ? "page" : undefined}
						className={cn(
							"rounded-full px-4 py-1.5 text-[13px] font-semibold transition-colors duration-200 ease-hh",
							sort === "new"
								? "bg-hh-primary text-hh-white"
								: "text-hh-muted hover:text-hh-ink",
						)}
					>
						最新
					</Link>
				</div>
			</div>

			{works.length === 0 ? (
				<div className={HH_CARD_DASHED}>
					<p className="text-[13px] leading-[1.6] text-hh-muted">
						暂时还没有公开的作品
					</p>
					<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
						活动作品提交并授权社区展示后会出现在这里。
					</p>
				</div>
			) : (
				<div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
					{works.map((work) => (
						<Link
							key={work.id}
							href={`/events/${work.eventId}/submissions/${work.id}`}
							aria-label={work.name}
							className={cn(
								"group relative flex w-full flex-col overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface p-0 shadow-hh outline-none",
								HH_CARD_INTERACTIVE,
								"focus-within:ring-[3px] focus-within:ring-hh-primary/40",
							)}
						>
							{/* 封面（§10.2 .gcard 4:3；缺图走 paper 占位 + 装饰形） */}
							<div className="relative aspect-[4/3] overflow-hidden bg-hh-fill">
								{work.coverImage || work.pageSnapshot?.url ? (
									// eslint-disable-next-line @next/next/no-img-element
									<img
										src={
											work.coverImage ||
											work.pageSnapshot?.url ||
											""
										}
										alt={work.name}
										loading="lazy"
										className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-hh group-hover:scale-[1.04]"
									/>
								) : (
									<div className="absolute inset-0 bg-hh-paper">
										<span
											aria-hidden="true"
											className="absolute top-[-26%] right-[-14%] aspect-square w-[64%] rounded-full bg-hh-orange-soft"
										/>
									</div>
								)}
								<span
									className={cn(
										"absolute bottom-2 left-2 z-[2]",
										HH_TAG_INK,
									)}
								>
									作品
								</span>
							</div>

							{/* 内容（§10.2 .gcard body） */}
							<div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
								<div className="flex items-start justify-between gap-2">
									<h2
										className={cn(
											"line-clamp-1 text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink",
											HH_H3,
										)}
									>
										{work.name}
									</h2>
									<span className={HH_TAG_MUTED}>
										♥ {work.voteCount ?? 0}
									</span>
								</div>

								<p className="line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
									{work.tagline ||
										work.description ||
										"点击查看这件作品的详情。"}
								</p>

								{/* 提交人行（§10.2 .card.soft 行内语言） */}
								<div className="flex items-center gap-2.5 self-start rounded-[14px] bg-hh-fill p-2 pr-3">
									<div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-hh-line bg-hh-surface text-[11px] font-bold text-hh-muted">
										{(work.submitter?.name || "?").slice(
											0,
											1,
										)}
									</div>
									<span className="max-w-[160px] truncate text-[13px] font-semibold text-hh-ink">
										{work.submitter?.name || "社区成员"}
									</span>
									<span className="max-w-[140px] truncate text-xs text-hh-muted">
										{work.eventTitle}
									</span>
								</div>
							</div>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
