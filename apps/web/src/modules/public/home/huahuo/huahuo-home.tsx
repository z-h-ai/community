import { cn } from "@community/lib-shared/utils";
import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { HeroCarousel } from "./hero-carousel";
import { getHomeCopy } from "./home-copy";
import { type HomeEventItem, loadHomeData } from "./load-home-data";
import { SectionTitle, WallSection } from "./wall-section";

/**
 * P070 首页（花火形态）· 工单 IMPL-R1-01 任务 1–3
 *
 * 版型（rules/home.md）：HOME-01 首屏轮播四责任帧 → HOME-02 社区指标与价值说明 →
 * 「近期活动」（新增数据面 A-01）→ 「作品墙」（新增数据面 A-02，几何契约
 * community-featured-submissions）→ 往期活动 → 怎么加入 / FAQ。
 *
 * 数据：`loadHomeData(locale)`（见 load-home-data.ts）——DEMO_JSON 开启走
 * createDemoReader()，关闭走真实读取路径，失败降级 `available:false` 的引导壳。
 * 渲染为纯 SSR（`dynamic = "force-dynamic"` 在 page.tsx 声明），无 CSR 二次取数：
 * 客户端刷新走同源路由刷新，不建第二数据源（任务 3）。
 *
 * 视觉（值表）：卡片 24px 圆角 1px line、作品卡 20px、区块标题 sec-title
 * 20px/800、统计 num 30px/800、按钮 40px 胶囊（primary=orange，C-05）。
 */

const BTN_BASE = cn(
	"inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-full px-[18px] text-sm font-semibold whitespace-nowrap",
	"transition-[box-shadow,transform] duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40 active:scale-[0.97]",
);

const BTN_SM = cn(
	"inline-flex h-8 shrink-0 items-center justify-center gap-1 rounded-full px-3.5 text-[13px] font-semibold whitespace-nowrap",
	"transition-shadow duration-200 ease-hh outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
);

const CARD_BASE =
	"rounded-[24px] border border-hh-line bg-hh-surface shadow-hh";

/** 值表 §2.2 `.kicker`：12px/700/.14em/uppercase/orange */
function Kicker({ children }: { children: React.ReactNode }) {
	return (
		<p className="text-xs font-bold tracking-[0.14em] text-hh-orange uppercase">
			{children}
		</p>
	);
}

/** 值表 §10.2 `.card.dashed`：空态标准容器（虚线、居中、40px 24px） */
function EmptyGuidanceCard({
	title,
	description,
	actionHref,
	actionLabel,
}: {
	title: string;
	description: string;
	actionHref: string;
	actionLabel: string;
}) {
	return (
		<div className="rounded-[24px] border border-dashed border-[var(--hh-line-dash-strong)] bg-hh-surface px-6 py-10 text-center">
			<h3 className="text-base font-bold text-hh-ink">{title}</h3>
			<p className="mx-auto mt-2 max-w-[460px] text-[13px] text-hh-muted">
				{description}
			</p>
			<Link
				href={actionHref}
				className={cn(
					BTN_BASE,
					"mt-5 bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
				)}
			>
				{actionLabel}
			</Link>
		</div>
	);
}

/** FAQ 折叠项 keys（词表 faq.questions.*；本单只取前四条） */
const FAQ_KEYS = ["what", "nonTech", "mvp", "activities"] as const;

/** 活动卡（值表 §10.2 `.gcard`：去内距、圆角裁切、海报 4:3、body 16px 18px 18px） */
function HomeEventCard({
	event,
	isPast,
	testId,
	statusLabel,
}: {
	event: HomeEventItem;
	isPast?: boolean;
	testId?: string;
	/** 已结束/报名中 文案（copy.endedLabel / copy.registeredLabel，由调用方传入） */
	statusLabel?: string;
}) {
	return (
		<article
			className={cn(
				"group relative flex flex-col overflow-hidden rounded-[24px] border border-hh-line bg-hh-surface shadow-hh",
				"transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg",
			)}
		>
			<Link
				href={event.href}
				data-testid={testId}
				aria-label={event.title}
				className="absolute inset-0 z-[1] rounded-[24px] outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40"
			/>
			<div className="relative aspect-[16/9] overflow-hidden bg-hh-fill">
				{event.coverImage ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={event.coverImage}
						alt=""
						loading="lazy"
						className="absolute inset-0 h-full w-full object-cover transition-transform duration-500 ease-hh group-hover:scale-[1.04]"
					/>
				) : (
					<div className="absolute inset-0 bg-hh-paper">
						<span
							aria-hidden="true"
							className="absolute top-[-26%] right-[-14%] aspect-square w-[64%] rounded-full bg-hh-orange-soft"
						/>
						<span className="absolute bottom-4 left-5 text-lg font-extrabold tracking-[-0.02em] text-hh-orange-d">
							{event.typeLabel}
						</span>
					</div>
				)}
			</div>
			<div className="flex flex-1 flex-col gap-2 px-[18px] pt-4 pb-[18px]">
				<div className="flex flex-wrap items-center gap-1.5">
					<span className="inline-flex h-6 items-center rounded-full bg-hh-ink px-2.5 text-xs font-semibold text-hh-white">
						{event.typeLabel}
					</span>
					<span
						className={cn(
							"inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold",
							isPast
								? "bg-hh-fill text-hh-muted"
								: "bg-hh-orange-soft text-hh-orange-d",
						)}
					>
						{statusLabel}
					</span>
				</div>
				<h4 className="line-clamp-2 text-[17px] leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
					{event.title}
				</h4>
				<p className="text-[13px] text-hh-muted">
					{event.startLabel}
					{event.venue ? ` · ${event.venue}` : ""}
				</p>
				<p className="mt-auto truncate pt-2 text-[13px] text-hh-muted">
					{event.hostName ?? ""}
				</p>
			</div>
		</article>
	);
}

/**
 * 往期活动行卡（GAP-12，reference index.html 往期模板）：`a.card` 内
 * grid `72px 1fr` gap 16 垂直居中——左 3:4 海报（.sm-poster 圆角 10px），
 * 右 tag 行（typeLabel hot 橙系 + 已结束 tag 默认）+ h2 20px + 13px 副文
 * （日期 · 地点）。
 */
function PastEventRowCard({
	event,
	statusLabel,
}: {
	event: HomeEventItem;
	statusLabel: string;
}) {
	return (
		<Link
			href={event.href}
			aria-label={event.title}
			className={cn(
				CARD_BASE,
				"group grid grid-cols-[72px_minmax(0,1fr)] items-center gap-4 p-4",
				"transition-[box-shadow,transform] duration-[250ms] ease-hh hover:-translate-y-[2px] hover:shadow-hh-lg",
			)}
		>
			<div className="relative aspect-[3/4] w-[72px] overflow-hidden rounded-[10px] bg-hh-fill">
				{event.coverImage ? (
					// eslint-disable-next-line @next/next/no-img-element
					<img
						src={event.coverImage}
						alt=""
						loading="lazy"
						className="absolute inset-0 h-full w-full object-cover"
					/>
				) : (
					<div className="absolute inset-0 flex flex-col justify-end bg-hh-orange-soft p-1.5">
						<span className="relative text-[9px] font-bold whitespace-nowrap text-hh-orange-d">
							{event.typeLabel}
						</span>
					</div>
				)}
			</div>
			<div className="min-w-0">
				<div className="mb-3 flex flex-wrap items-center gap-1.5">
					<span className="inline-flex h-6 items-center rounded-full bg-hh-orange-soft px-2.5 text-xs font-semibold text-hh-orange-d">
						{event.typeLabel}
					</span>
					<span className="inline-flex h-6 items-center rounded-full bg-hh-fill px-2.5 text-xs font-semibold text-hh-muted">
						{statusLabel}
					</span>
				</div>
				<h3 className="mb-1 line-clamp-2 text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink">
					{event.title}
				</h3>
				<p className="truncate text-[13px] text-hh-muted">
					{event.startLabel}
					{event.venue ? ` · ${event.venue}` : ""}
				</p>
			</div>
		</Link>
	);
}

export async function HuahuoHome({ locale }: { locale: string }) {
	const [copy, data, faq, join, warm] = await Promise.all([
		Promise.resolve(getHomeCopy(locale)),
		loadHomeData(locale),
		getTranslations("faq"),
		getTranslations("joinCommunity"),
		getTranslations("warmCommunity"),
	]);

	const hasStats = Boolean(data.stats);
	/** 价值说明三卡：复用词表 warmCommunity.features.{home,joy,partners} */
	const whyFeatures = [
		{ key: "home", glyph: "01" },
		{ key: "joy", glyph: "02" },
		{ key: "partners", glyph: "03" },
	] as const;

	return (
		<div className="mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9">
			{/* HOME-01 首屏轮播：社群入口 / 近期活动 / 投稿举例 / 成员组织 */}
			{data.available ? (
				<HeroCarousel
					recentEvents={data.recentEvents}
					wall={data.wall}
					featured={data.featuredSubmission}
					members={data.members}
					organizations={data.organizations}
					copy={copy}
				/>
			) : (
				<div className="rounded-[28px] bg-hh-surface p-6 shadow-hh lg:p-12">
					<Kicker>{copy.kickerIntro}</Kicker>
					<h1 className="mt-2 text-[clamp(24px,3vw,36px)] leading-[1.15] font-extrabold tracking-[-0.02em] text-hh-ink">
						{copy.dataUnavailableTitle}
					</h1>
					<p className="mt-3 mb-6 max-w-[520px] text-sm text-hh-muted">
						{copy.dataUnavailableDescription}
					</p>
					<Link
						href="/events"
						className={cn(
							BTN_BASE,
							"bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
						)}
					>
						{copy.dataUnavailableCta}
					</Link>
				</div>
			)}

			{/* HOME-02 社区指标 + 价值说明（#why 锚点：首帧「了解花火」落点） */}
			<div id="why" className="scroll-mt-[84px]">
				<SectionTitle title={copy.whyTitle} />
				{hasStats && data.stats ? (
					<div
						className={cn(
							CARD_BASE,
							"mb-4 flex flex-wrap justify-around gap-7 border-t border-hh-line px-7 py-[22px]",
						)}
					>
						{(
							[
								[data.stats.members, copy.statsLabels.members],
								[
									data.stats.projects,
									copy.statsLabels.projects,
								],
								[data.stats.events, copy.statsLabels.events],
							] as Array<[number, string]>
						).map(([value, label]) => (
							<div key={label} className="text-center">
								<div className="text-[30px] leading-[1.1] font-extrabold text-hh-ink">
									{value}
								</div>
								<small className="block text-[13px] text-hh-muted">
									{label}
								</small>
							</div>
						))}
					</div>
				) : null}
				<div className="grid gap-4 lg:grid-cols-3">
					{whyFeatures.map((feature) => (
						<div key={feature.key} className={cn(CARD_BASE, "p-6")}>
							<div className="mb-3 flex size-12 items-center justify-center rounded-[12px] bg-hh-orange-soft text-lg font-extrabold text-hh-orange-d">
								{feature.glyph}
							</div>
							<h4 className="mb-1.5 text-base font-bold text-hh-ink">
								{warm(`features.${feature.key}.title`)}
							</h4>
							<p className="text-sm text-hh-muted">
								{warm(`features.${feature.key}.description`)}
							</p>
						</div>
					))}
				</div>
			</div>

			{/* A-01 近期活动（oracle：点击 community-recent-event → /events/ev-lab） */}
			<section aria-label={copy.recentTitle}>
				<SectionTitle
					title={copy.recentTitle}
					actions={
						<Link
							href="/events"
							className={cn(
								BTN_SM,
								"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
							)}
						>
							{copy.recentAll}
						</Link>
					}
				/>
				{data.recentEvents.length > 0 ? (
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{data.recentEvents.map((event, index) => (
							<HomeEventCard
								key={event.id}
								event={event}
								testId={
									index === 0
										? "community-recent-event"
										: undefined
								}
								// PV-ORG-013：已开始未结束的场次不再标「报名中」
								statusLabel={
									event.phase === "ongoing"
										? copy.ongoingLabel
										: copy.registeredLabel
								}
							/>
						))}
					</div>
				) : (
					<EmptyGuidanceCard
						title={copy.recentTitle}
						description={copy.wallEmptyDescription}
						actionHref="/events"
						actionLabel={copy.allEventsCta}
					/>
				)}
			</section>

			{/* A-02 作品墙（HOME-03 几何契约） */}
			<WallSection wall={data.wall} copy={copy} />

			{/* 往期活动（GAP-12：横向 72px 海报行卡 + 末尾 .card.soft 说明卡） */}
			{data.pastEvents.length > 0 ? (
				<section aria-label={copy.pastTitle}>
					<SectionTitle title={copy.pastTitle} />
					<div className="grid gap-4 sm:grid-cols-2">
						{data.pastEvents.map((event) => (
							<PastEventRowCard
								key={event.id}
								event={event}
								statusLabel={copy.endedLabel}
							/>
						))}
						{/* 值表 `.card.soft`（fill 底无边框）尾卡，居中说明 */}
						<div
							className={cn(
								CARD_BASE,
								"flex flex-col justify-center border-transparent bg-hh-fill p-6",
							)}
						>
							<h4 className="text-base font-bold text-hh-ink">
								{copy.pastCardTitle}
							</h4>
							<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
								{copy.pastCardDescription}
							</p>
						</div>
					</div>
				</section>
			) : null}

			{/* 怎么加入 + FAQ */}
			<section aria-label={copy.joinTitle}>
				<SectionTitle title={copy.joinTitle} />
				<div className="grid gap-4 lg:grid-cols-2">
					<div className={cn(CARD_BASE, "p-6")}>
						<h4 className="mb-2 text-base font-bold text-hh-ink">
							{join("entryOptions.register.title")}
						</h4>
						<ol>
							{copy.joinSteps.map((step, index) => (
								<li
									key={step.title}
									className="flex gap-3.5 border-b border-hh-line py-3 last:border-b-0"
								>
									<b className="shrink-0 font-extrabold text-hh-orange">
										{String(index + 1).padStart(2, "0")}
									</b>
									<div>
										<p className="text-sm font-bold text-hh-ink">
											{step.title}
										</p>
										<p className="mt-0.5 text-[13px] text-hh-muted">
											{step.description}
										</p>
									</div>
								</li>
							))}
						</ol>
						<div className="mt-5 flex flex-wrap gap-2.5">
							<Link
								href="/events"
								className={cn(
									BTN_BASE,
									"bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
								)}
							>
								{copy.allEventsCta}
							</Link>
							<Link
								href="/auth/login"
								className={cn(
									BTN_BASE,
									"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
								)}
							>
								{join("entryOptions.register.cta")}
							</Link>
						</div>
					</div>

					<div className={cn(CARD_BASE, "p-6")}>
						<h4 className="mb-2 text-base font-bold text-hh-ink">
							{copy.faqTitle}
						</h4>
						{FAQ_KEYS.map((key) => (
							<details
								key={key}
								className="group border-b border-hh-line py-3 last:border-b-0"
							>
								<summary className="cursor-pointer list-none text-sm font-semibold text-hh-ink outline-none focus-visible:ring-[3px] focus-visible:ring-hh-primary/40">
									{faq(`questions.${key}.question`)}
								</summary>
								<p className="mt-2 text-[13px] leading-[1.7] text-hh-muted">
									{faq(`questions.${key}.answer`)}
								</p>
							</details>
						))}
					</div>
				</div>
			</section>
		</div>
	);
}
