import {
	HH_TAG,
	HH_TAG_INK,
} from "@/modules/public/projects/components/huahuo-projects";
import { cn } from "@community/lib-shared/utils";
import Link from "next/link";
import type { HomeCopy } from "./home-copy";
import type { HomeWall, HomeWorkItem } from "./load-home-data";

/**
 * P070 作品墙区块 · IMPL-R1-01 任务 2（A-02）/ HOME-03 几何契约
 *
 * - 容器 testid `community-featured-submissions`；五张卡为容器**直接子节点**，
 *   各带 `data-submission-id`，顺序 = 票数降序（qa/oracle.json `wall`）。
 * - 几何（browse.spec.cjs geometry）：>900px 三列 `1.3fr 1fr 1fr`、gap 16px、
 *   首卡 `grid-row: span 2`（a 底 ≈ d 底，±5px）；≤900px 两列、首卡跨整行
 *   （b.top ≈ c.top，a 左 ≈ b 左、a 右 ≈ c 右）。
 * - 只渲染真实条目：不足五张不补假卡（HOME-03）；无数据给业务引导（任务 2）。
 * - 视觉（值表 §10.2）：作品卡圆角 20px、1px line、hover 升 --shadow-lg 并
 *   -3px；封面 16/10；`.body` 14px 16px 16px、说明 13px 两行截断；票数件用
 *   `.vote .static` 语言（fill 底、13px/800、en 数字）。
 * - 整卡唯一主链接（`.work .stretch` 语言）：绝对覆盖层 Link → A-02 投稿详情
 *   `/events/{eventId}/submissions/{submissionId}`（demo 演示 ID 与真实 ID 同路径）。
 */

/**
 * 封面缺失时的花火色底（值表 §10.2 .cover.auto c0–c3，全部 token 取值）。
 *
 * DARK-R1 X-5 重配：原组合亮暗双主题不达 WCAG 4.5（tint0 `bg-hh-fill`×
 * `text-hh-white` 实测亮 1.11 / 暗 1.25（--hh-white→--hh-on-accent 暗色反转
 * 为 #141413）；tint3 亮 3.93；tint1 亮 3.12；tint2 team `muted` 亮 4.27）。
 * 现按 WCAG 2.x 实测重配（浅底 ink/ink-2 双主题 8–16:1；橙底 `ink` +
 * `dark:text-hh-white` 5.90/7.04，叠 shape 圆 7.54/4.88 仍达标）；shape 圆
 * 统一弱化到 /25 以下，避免暗色全量橙圆叠入标题区（重叠区原 2.25 ✗）。
 */
const COVER_TINTS = [
	{
		cover: "bg-hh-fill",
		kicker: "text-hh-ink-2",
		title: "text-hh-ink",
		team: "text-hh-ink-2",
		shape: "bg-hh-primary/25",
	},
	{
		cover: "bg-hh-primary",
		kicker: "text-hh-ink dark:text-hh-white",
		title: "text-hh-ink dark:text-hh-white",
		team: "text-hh-ink dark:text-hh-white",
		shape: "bg-hh-white/20",
	},
	{
		cover: "bg-hh-paper",
		kicker: "text-hh-ink-2",
		title: "text-hh-ink",
		team: "text-hh-ink-2",
		shape: "bg-hh-primary/25",
	},
	{
		cover: "bg-hh-orange-soft",
		kicker: "text-hh-ink-2",
		title: "text-hh-ink",
		team: "text-hh-ink-2",
		shape: "bg-hh-primary/25",
	},
] as const;

export function SectionTitle({
	title,
	actions,
	testId,
}: {
	title: string;
	actions?: React.ReactNode;
	testId?: string;
}) {
	return (
		<div
			data-testid={testId}
			className="mt-9 mb-[18px] flex items-center gap-4 lg:mt-[52px]"
		>
			<h3 className="shrink-0 text-xl font-extrabold whitespace-nowrap tracking-[-0.01em] text-hh-ink">
				{title}
			</h3>
			<span
				aria-hidden="true"
				className="h-px min-w-4 flex-1 bg-hh-line"
			/>
			{actions ? (
				<div className="flex shrink-0 items-center gap-2">
					{actions}
				</div>
			) : null}
		</div>
	);
}

function WallCard({
	item,
	big,
	tintIndex,
	showVotes,
	eventLabel,
	copy,
}: {
	item: HomeWorkItem;
	big: boolean;
	tintIndex: number;
	showVotes: boolean;
	/** 场次短标（GAP-09 tag.ink；null 不出标签） */
	eventLabel: string | null;
	copy: HomeCopy;
}) {
	const tint = COVER_TINTS[tintIndex % COVER_TINTS.length];
	return (
		<article
			data-submission-id={item.id}
			className={cn(
				"group relative flex flex-col overflow-hidden rounded-[20px] border border-hh-line bg-hh-surface shadow-hh",
				"transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[3px] hover:shadow-hh-lg",
				// HOME-03：首卡桌面跨两行，移动端跨整行
				big && "max-lg:col-span-full lg:row-span-2",
			)}
		>
			{/* 整卡唯一主链接（.stretch 语言）→ A-02 投稿详情 */}
			<Link
				href={item.href}
				aria-label={`${item.title} · ${copy.wallTitle}`}
				className="absolute inset-0 z-[1] rounded-[20px] outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
			/>

			{item.coverImage ? (
				<div
					className={cn(
						"relative overflow-hidden",
						"aspect-[16/10] min-h-[200px]",
						big && "lg:aspect-auto lg:min-h-[260px] lg:flex-1",
					)}
				>
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={item.coverImage}
						alt=""
						loading="lazy"
						className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-hh group-hover:scale-[1.04]"
					/>
				</div>
			) : (
				<div
					className={cn(
						"relative flex aspect-[16/10] min-h-[200px] flex-col justify-end overflow-hidden p-4",
						tint.cover,
						big &&
							"lg:aspect-auto lg:min-h-[260px] lg:flex-1 lg:p-6",
					)}
				>
					<span
						aria-hidden="true"
						className={cn(
							"absolute top-[-30%] right-[-18%] aspect-square w-[70%] rounded-full transition-transform duration-[600ms] ease-hh group-hover:scale-[1.12] group-hover:rotate-[8deg]",
							tint.shape,
						)}
					/>
					<span
						className={cn(
							"relative z-[1] text-[11px] leading-5 font-bold tracking-[0.12em]",
							tint.kicker,
						)}
					>
						{copy.kickerWall}
					</span>
					<h4
						className={cn(
							"relative z-[1] font-extrabold tracking-[-0.02em]",
							"text-[17px] leading-[1.15] lg:text-2xl",
							big && "lg:text-[clamp(30px,4vw,52px)]",
							tint.title,
						)}
					>
						{item.title}
					</h4>
					{item.authorName ? (
						<span
							className={cn(
								"relative z-[1] mt-1 text-xs font-semibold",
								tint.team,
							)}
						>
							{item.authorName}
						</span>
					) : null}
				</div>
			)}

			<div
				className={cn(
					"flex flex-1 flex-col gap-1.5 px-4 pt-3.5 pb-4",
					big && "lg:flex-none",
				)}
			>
				{/* 值表 §10.5 tag 行（GAP-09）：场次 tag.ink + 作者 tag（reference workCard） */}
				<div className="flex flex-wrap items-center gap-1.5">
					{eventLabel ? (
						<span className={HH_TAG_INK}>{eventLabel}</span>
					) : null}
					{item.authorName ? (
						<span
							className={cn(HH_TAG, "bg-hh-fill text-hh-muted")}
						>
							{item.authorName}
						</span>
					) : null}
				</div>

				{item.coverImage ? (
					<h4
						className={cn(
							"font-bold leading-snug text-hh-ink",
							big ? "text-lg lg:text-2xl" : "text-base",
						)}
					>
						{item.title}
					</h4>
				) : null}

				{/* GAP-09：非 big 卡不渲染 tagline（仅首卡保留两行说明） */}
				{big && item.tagline ? (
					<p className="line-clamp-2 text-[13px] text-hh-muted">
						{item.tagline}
					</p>
				) : null}

				<div className="mt-auto flex items-center justify-between gap-2 pt-2 text-[13px]">
					<span className="truncate text-hh-muted">
						{item.authorName ?? ""}
					</span>
					{showVotes && typeof item.voteCount === "number" ? (
						<span
							title={copy.votesLabel}
							className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-hh-fill px-3.5 text-[13px] font-extrabold text-hh-muted"
						>
							▲ {item.voteCount}
						</span>
					) : null}
				</div>
			</div>
		</article>
	);
}

export function WallSection({
	wall,
	copy,
}: { wall: HomeWall | null; copy: HomeCopy }) {
	const hasWall = Boolean(wall && wall.items.length > 0);

	return (
		<section aria-labelledby="home-wall-title">
			<SectionTitle
				title={copy.wallTitle}
				testId={hasWall ? undefined : "community-wall-empty"}
				actions={
					hasWall && wall ? (
						<Link
							href={`${wall.eventHref}/submissions`}
							className="inline-flex h-8 items-center rounded-full bg-hh-surface px-3.5 text-[13px] font-semibold text-hh-ink shadow-hh outline-none transition-shadow duration-200 ease-hh hover:shadow-hh-lg focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
						>
							{copy.wallAll}
						</Link>
					) : null
				}
			/>

			{hasWall && wall ? (
				<div
					data-testid="community-featured-submissions"
					className="grid grid-cols-2 gap-4 lg:grid-cols-[1.3fr_1fr_1fr]"
				>
					{wall.items.map((item, index) => (
						<WallCard
							key={item.id}
							item={item}
							big={index === 0}
							tintIndex={index}
							showVotes={wall.showVotes}
							eventLabel={wall.eventLabel}
							copy={copy}
						/>
					))}
				</div>
			) : (
				<div className="rounded-[20px] border border-dashed border-[var(--hh-line-dash-strong)] bg-hh-surface px-6 py-10 text-center">
					<h4 className="text-base font-bold text-hh-ink">
						{copy.wallEmptyTitle}
					</h4>
					<p className="mx-auto mt-2 max-w-[420px] text-[13px] text-hh-muted">
						{copy.wallEmptyDescription}
					</p>
					<Link
						href="/events"
						className="mt-5 inline-flex h-8 items-center rounded-full bg-hh-primary px-3.5 text-[13px] font-semibold text-hh-white shadow-hh-primary outline-none transition-shadow duration-200 ease-hh hover:shadow-[var(--hh-shadow-primary-hover)] focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
					>
						{copy.allEventsCta}
					</Link>
				</div>
			)}
		</section>
	);
}
