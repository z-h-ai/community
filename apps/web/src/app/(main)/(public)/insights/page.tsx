import type {
	AdminInsights,
	InsightsBucket,
	PublicInsights,
	TopUserStat,
} from "@community/lib-server/database/prisma/queries/insights";
import {
	getAdminInsights,
	getPublicInsights,
} from "@community/lib-server/database/prisma/queries/insights";
import {
	AdminPermission,
	hasPermission,
} from "@community/lib-shared/auth/permissions";
import { cn } from "@community/lib-shared/utils";
import { getSession } from "@shared/auth/lib/server";
import { getLocale } from "next-intl/server";
import Link from "next/link";
import {
	HH_BTN_GHOST,
	HH_BTN_SM,
	HH_CARD,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_NOTICE,
	HH_PAGE_CANVAS,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_PANEL,
	HH_PROGRESS_BAR,
	HH_PROGRESS_TRACK,
	HH_SEC_TITLE,
	HH_STAT_NUM,
	HH_TAG_INK,
	HH_TAG_MUTED,
} from "./huahuo-insights";

export async function generateMetadata() {
	return {
		title: "社区数据看板",
		description:
			"公开统计 + 管理员深度分析：活动数量、参与规模、反馈与用户画像等。",
	};
}

function formatNumber(locale: string, value: number) {
	return new Intl.NumberFormat(locale).format(value);
}

function formatPercent(locale: string, value: number) {
	return new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(
		value,
	);
}

// 值表 §10.9 `.progress`（HH_PROGRESS_* 原生条）：替换共享 Progress 的 bg-primary
// 靛蓝填充（共享件本体禁改，消费点直换）；role/aria 语义与 Radix 版一致，宽度同样做 0-100 收敛
function BucketBar({ percent }: { percent: number }) {
	const clamped = Math.min(100, Math.max(0, percent));
	return (
		<div
			role="progressbar"
			aria-valuemin={0}
			aria-valuemax={100}
			aria-valuenow={clamped}
			className={HH_PROGRESS_TRACK}
		>
			<div className={HH_PROGRESS_BAR} style={{ width: `${clamped}%` }} />
		</div>
	);
}

function BucketList({
	locale,
	title,
	description,
	buckets,
}: {
	locale: string;
	title: string;
	description: string;
	buckets: InsightsBucket[];
}) {
	return (
		<div className={HH_CARD}>
			<h3 className={HH_H3}>{title}</h3>
			<p className={cn(HH_META, "mt-1")}>{description}</p>
			<div className="mt-4 space-y-3">
				{buckets.length === 0 ? (
					<div className={HH_MUTED_TEXT}>暂无数据</div>
				) : (
					buckets.map((bucket) => (
						<div key={bucket.key} className="space-y-1">
							<div className="flex items-center justify-between gap-4">
								<div className="truncate text-sm font-medium text-hh-ink">
									{bucket.key}
								</div>
								<div
									className={cn(
										HH_META,
										"shrink-0 tabular-nums",
									)}
								>
									{formatNumber(locale, bucket.count)}（
									{formatPercent(locale, bucket.percent)}%）
								</div>
							</div>
							<BucketBar percent={bucket.percent} />
						</div>
					))
				)}
			</div>
		</div>
	);
}

function MetricCard({
	title,
	value,
	definition,
}: {
	title: string;
	value: string;
	definition: string;
}) {
	return (
		<div className={HH_CARD}>
			<h3 className={HH_H3}>{title}</h3>
			<p className={cn(HH_META, "mt-1")}>{definition}</p>
			<div className={cn(HH_STAT_NUM, "mt-3")}>{value}</div>
		</div>
	);
}

function TopUsersCard({
	locale,
	title,
	description,
	unitLabel,
	users,
	profileLocale,
}: {
	locale: string;
	title: string;
	description: string;
	unitLabel: string;
	users: TopUserStat[];
	profileLocale: string;
}) {
	return (
		<div className={HH_CARD}>
			<h3 className={HH_H3}>{title}</h3>
			<p className={cn(HH_META, "mt-1")}>{description}</p>
			<div className="mt-4 space-y-2">
				{users.length === 0 ? (
					<div className={HH_MUTED_TEXT}>暂无数据</div>
				) : (
					users.map((user, index) => {
						const profileHref = user.username
							? `/${profileLocale}/u/${user.username}`
							: null;

						return (
							// 条目 = 值表 §10.5 `.sp-item` 行卡（HH_PANEL）
							<div
								key={user.userId}
								className={cn(
									HH_PANEL,
									"flex items-center justify-between gap-4",
								)}
							>
								<div className="min-w-0">
									<div className="flex items-center gap-2 min-w-0">
										<span
											className={cn(
												HH_META,
												"w-6 shrink-0 tabular-nums",
											)}
										>
											{index + 1}
										</span>
										{profileHref ? (
											<Link
												href={profileHref}
												className="truncate text-sm font-medium text-hh-ink hover:underline"
											>
												{user.name}
											</Link>
										) : (
											<span className="truncate text-sm font-medium text-hh-ink">
												{user.name}
											</span>
										)}
										{user.username ? (
											<span
												className={cn(
													HH_META,
													"truncate",
												)}
											>
												@{user.username}
											</span>
										) : null}
									</div>
								</div>
								<span
									className={cn(HH_TAG_MUTED, "tabular-nums")}
								>
									{formatNumber(locale, user.count)}{" "}
									{unitLabel}
								</span>
							</div>
						);
					})
				)}
			</div>
		</div>
	);
}

function KeywordCloudCard({
	title,
	description,
	keywords,
	stats,
}: {
	title: string;
	description: string;
	keywords: Array<{ keyword: string; count: number }>;
	stats: { usersAnalyzed: number; tokensAnalyzed: number };
}) {
	const maxCount = keywords[0]?.count ?? 1;
	const toSizeClass = (count: number) => {
		const ratio = count / maxCount;
		if (ratio >= 0.85) return "text-2xl";
		if (ratio >= 0.65) return "text-xl";
		if (ratio >= 0.45) return "text-lg";
		if (ratio >= 0.25) return "text-base";
		return "text-sm";
	};

	return (
		<div className={HH_CARD}>
			<h3 className={HH_H3}>{title}</h3>
			<p className={cn(HH_META, "mt-1")}>
				{description}（样本：{stats.usersAnalyzed} 人；分词：
				{stats.tokensAnalyzed}）
			</p>
			<div className="mt-4">
				{keywords.length === 0 ? (
					<div className={HH_MUTED_TEXT}>暂无数据</div>
				) : (
					<div className="flex flex-wrap gap-x-3 gap-y-2">
						{keywords.map((item) => (
							<span
								key={item.keyword}
								title={`${item.keyword}: ${item.count}`}
								className={`${toSizeClass(
									item.count,
								)} text-hh-ink/90 transition-colors hover:text-hh-ink`}
							>
								{item.keyword}
							</span>
						))}
					</div>
				)}
			</div>
		</div>
	);
}

type InsightsPageSearchParams = Record<string, string | string[] | undefined>;

export default async function InsightsPage(props: {
	searchParams?: Promise<InsightsPageSearchParams>;
}) {
	const locale = await getLocale();
	const resolvedSearchParams = (await props.searchParams) ?? {};

	const heavyParam = Array.isArray(resolvedSearchParams.heavy)
		? resolvedSearchParams.heavy[0]
		: resolvedSearchParams.heavy;
	const refreshParam = Array.isArray(resolvedSearchParams.refresh)
		? resolvedSearchParams.refresh[0]
		: resolvedSearchParams.refresh;

	const includeHeavy = heavyParam === "1";
	const refresh = refreshParam === "1";

	const session = await getSession();
	const isAdmin =
		!!session?.user &&
		hasPermission(session.user, AdminPermission.VIEW_DASHBOARD);

	const insights: PublicInsights | AdminInsights = isAdmin
		? await getAdminInsights({ includeHeavy, refresh })
		: await getPublicInsights({ refresh });

	const numberLocale = locale === "en" ? "en-US" : "zh-CN";
	const generatedAt = new Date(insights.generatedAt).toLocaleString(
		numberLocale,
	);

	const feedbackSummary =
		insights.feedback.ratingsCount > 0 &&
		insights.feedback.averageRating !== null
			? `${insights.feedback.averageRating.toFixed(2)} / 5`
			: "—";

	const recommendSummary =
		insights.feedback.recommendRate === null
			? "—"
			: `${insights.feedback.recommendRate.toFixed(1)}%`;

	return (
		// 值表 §1.1/§3：画布 #FAFAF8 + 版心 1040px（原 container pt-28 玻璃壳退出）
		<div className={HH_PAGE_CANVAS}>
			<div className={HH_PAGE_SHELL}>
				<div className="space-y-10">
					<div className="space-y-2">
						<div className="flex flex-wrap items-center gap-2">
							<h1 className={HH_PAGE_TITLE}>社区数据看板</h1>
							{/* 公开/管理员增强 = 值表 §10.5 `.tag` 默认档 + `.tag.ink` 档（原 Badge secondary/default 退出） */}
							<span className={HH_TAG_MUTED}>公开</span>
							{isAdmin ? (
								<span className={HH_TAG_INK}>管理员增强</span>
							) : null}
						</div>
						<p className={HH_PAGE_SUB}>
							同一个页面下，所有人可看公开数据；管理员可看到额外的深度分析与用户画像。
						</p>
						<p className={HH_META}>数据生成时间：{generatedAt}</p>
					</div>

					<section className="space-y-4">
						<div className="space-y-1">
							<h2 className={HH_SEC_TITLE}>公开概览</h2>
							<p className={HH_MUTED_TEXT}>
								这些指标对所有访客可见，并在卡片内给出“口径定义”。
							</p>
						</div>
						<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
							<MetricCard
								title="正在进行的活动"
								value={formatNumber(
									numberLocale,
									insights.events.ongoing,
								)}
								definition="口径：状态为 ONGOING，或已发布且当前时间在开始/结束之间。"
							/>
							<MetricCard
								title="未来 14 天活动"
								value={formatNumber(
									numberLocale,
									insights.events.upcoming14d,
								)}
								definition="口径：开始时间在未来 14 天内，状态为已发布/报名关闭。"
							/>
							<MetricCard
								title="已结束活动"
								value={formatNumber(
									numberLocale,
									insights.events.completed,
								)}
								definition="口径：状态为 COMPLETED，或结束时间早于当前时间（非草稿）。"
							/>
							<MetricCard
								title="累计活动数"
								value={formatNumber(
									numberLocale,
									insights.events.totalNonDraft,
								)}
								definition="口径：活动表中非草稿（非 DRAFT）的总数。"
							/>
							<MetricCard
								title="累计参与人次"
								value={formatNumber(
									numberLocale,
									insights.participation
										.approvedRegistrations,
								)}
								definition="口径：所有活动“已通过（APPROVED）”的报名记录总数（同一用户多场活动会重复计数）。"
							/>
							<MetricCard
								title="累计独立参与者"
								value={formatNumber(
									numberLocale,
									insights.participation.uniqueParticipants,
								)}
								definition="口径：已通过报名记录按 userId 去重后的人数。"
							/>
							<MetricCard
								title="累计签到次数"
								value={formatNumber(
									numberLocale,
									insights.participation.checkIns,
								)}
								definition="口径：EventCheckIn 总数（一次签到 = 一条记录）。"
							/>
							<MetricCard
								title="平均评分 / 推荐率"
								value={`${feedbackSummary} · ${recommendSummary}`}
								definition="口径：评分取 EventFeedback.rating 平均值（1-5）；推荐率 = wouldRecommend=true / 全部反馈。"
							/>
						</div>
					</section>

					<section className="space-y-4">
						<div className="space-y-1">
							<h2 className={HH_SEC_TITLE}>公开洞察</h2>
							<p className={HH_MUTED_TEXT}>
								用于理解近期社区内容的关注点（不涉及任何个人信息）。
							</p>
						</div>

						<div className={HH_CARD}>
							<h3 className={HH_H3}>近 90 天热门标签</h3>
							<p className={cn(HH_META, "mt-1")}>
								口径：统计近 90 天内创建的非草稿活动的 tags
								字段出现次数。
							</p>
							<div className="mt-4 flex flex-wrap gap-2">
								{insights.topTags90d.length === 0 ? (
									<div className={HH_MUTED_TEXT}>
										暂无标签数据
									</div>
								) : (
									insights.topTags90d.map((item) => (
										<span
											key={item.tag}
											className={HH_TAG_MUTED}
										>
											{item.tag} ·{" "}
											{formatNumber(
												numberLocale,
												item.count,
											)}
										</span>
									))
								)}
							</div>
						</div>
					</section>

					{isAdmin ? (
						<>
							{/* 原共享 Separator（bg-border 靛灰）退出，换值表 §1.1 line 分隔线 */}
							<div className="h-px w-full bg-hh-line" />
							<section className="space-y-4">
								<div className="space-y-1">
									<div className="flex flex-wrap items-center gap-2">
										<h2 className={HH_SEC_TITLE}>
											管理员专区
										</h2>
										<span className={HH_TAG_INK}>
											仅管理员可见
										</span>
									</div>
									<p className={HH_MUTED_TEXT}>
										包含增长/活跃/画像等深度分析，可能涉及更敏感的聚合数据。
									</p>
								</div>

								{/* 值表 §10.3 `.notice`（orange-soft 底 orange-d 字，原共享 Alert 退出） */}
								<div className={HH_NOTICE}>
									<p className="font-bold">访问控制</p>
									<p>
										该区域仅对拥有 `VIEW_DASHBOARD`
										权限的管理员渲染；普通用户不会触发对应的数据库查询。部分“重计算”指标默认不加载，并带缓存（可手动刷新）。
									</p>
								</div>

								<div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
									<MetricCard
										title="总用户数"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.total,
										)}
										definition="口径：User 表总数。"
									/>
									<MetricCard
										title="今日新增用户"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.newToday,
										)}
										definition="口径：createdAt >= 今日 00:00 的用户数。"
									/>
									<MetricCard
										title="本周新增用户"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.newThisWeek,
										)}
										definition="口径：createdAt >= 本周周日 00:00 的用户数。"
									/>
									<MetricCard
										title="近 7 天活跃用户"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.active7d,
										)}
										definition="口径：Session.updatedAt >= 近 7 天，按 userId 去重。"
									/>
									<MetricCard
										title="近 30 天活跃用户"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.active30d,
										)}
										definition="口径：Session.updatedAt >= 近 30 天，按 userId 去重。"
									/>
									<MetricCard
										title="完成引导（Onboarding）"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.onboardingComplete,
										)}
										definition="口径：onboardingComplete=true 的用户数。"
									/>
									<MetricCard
										title="公开个人主页"
										value={formatNumber(
											numberLocale,
											(insights as AdminInsights).users
												.profilePublic,
										)}
										definition="口径：profilePublic=true 的用户数。"
									/>
									<MetricCard
										title="参与渗透率（粗略）"
										value={`${formatPercent(
											numberLocale,
											(insights.participation
												.uniqueParticipants /
												Math.max(
													(insights as AdminInsights)
														.users.total,
													1,
												)) *
												100,
										)}%`}
										definition="口径：累计独立参与者 / 总用户数（仅用于宏观判断）。"
									/>
								</div>

								<div className="grid gap-4 lg:grid-cols-2">
									<TopUsersCard
										locale={numberLocale}
										profileLocale={locale}
										title="最常参加活动的用户（按报名）"
										description="口径：EventRegistration.status=APPROVED 的记录数；由于同一活动只允许报名一次，因此等价于“参加过多少场活动”。"
										unitLabel="场"
										users={
											(insights as AdminInsights).fun
												.topAttendeesByRegistrationsAllTime
										}
									/>
									<TopUsersCard
										locale={numberLocale}
										profileLocale={locale}
										title="近 90 天最常参加（按报名）"
										description="口径：近 90 天 registeredAt >= now-90d 的 APPROVED 报名记录数。"
										unitLabel="场"
										users={
											(insights as AdminInsights).fun
												.topAttendeesByRegistrations90d
										}
									/>
									<TopUsersCard
										locale={numberLocale}
										profileLocale={locale}
										title="最常签到的用户（按签到）"
										description="口径：EventCheckIn 记录数（一次签到=一条记录）。"
										unitLabel="次"
										users={
											(insights as AdminInsights).fun
												.topAttendeesByCheckInsAllTime
										}
									/>
									<TopUsersCard
										locale={numberLocale}
										profileLocale={locale}
										title="近 90 天最常签到（按签到）"
										description="口径：近 90 天 checkedInAt >= now-90d 的签到记录数。"
										unitLabel="次"
										users={
											(insights as AdminInsights).fun
												.topAttendeesByCheckIns90d
										}
									/>
								</div>

								<div className="grid gap-4 lg:grid-cols-2">
									<BucketList
										locale={numberLocale}
										title="性别分布"
										description="口径：User.gender（未填写单列）。"
										buckets={
											(insights as AdminInsights).segments
												.gender
										}
									/>
									<BucketList
										locale={numberLocale}
										title="地区 Top 10"
										description="口径：User.region，按人数排序取前 10。"
										buckets={
											(insights as AdminInsights).segments
												.regionTop10
										}
									/>
									<BucketList
										locale={numberLocale}
										title="成员身份分布"
										description="口径：User.membershipLevel（未设置单列）。"
										buckets={
											(insights as AdminInsights).segments
												.membershipLevel
										}
									/>
								</div>

								<BucketList
									locale={numberLocale}
									title="技能 Top 12"
									description="口径：汇总 User.skills 字符串数组出现次数，按人数排序取前 12。"
									buckets={
										(insights as AdminInsights).segments
											.topSkills
									}
								/>

								<div className="space-y-3">
									<div className="flex flex-wrap items-center justify-between gap-3">
										<div className="space-y-0.5">
											<h3 className={HH_H3}>
												用户介绍关键词云
											</h3>
											<p className={HH_MUTED_TEXT}>
												从公开个人主页的自我介绍字段里提取高频词（用于理解用户画像与兴趣点）。
											</p>
										</div>
										<div className="flex flex-wrap items-center gap-2">
											{/* 值表 §10.1 `.btn-ghost .btn-sm`（原 outline/ghost 玻璃钮退出；链接与 prefetch 行为零改动） */}
											<Link
												href="/insights?heavy=1"
												prefetch={false}
												className={cn(
													HH_BTN_GHOST,
													HH_BTN_SM,
												)}
											>
												加载关键词云
											</Link>
											<Link
												href="/insights?heavy=1&refresh=1"
												prefetch={false}
												className={cn(
													HH_BTN_GHOST,
													HH_BTN_SM,
												)}
											>
												跳过缓存刷新
											</Link>
											<Link
												href="/insights"
												prefetch={false}
												className={cn(
													HH_BTN_GHOST,
													HH_BTN_SM,
												)}
											>
												清除参数
											</Link>
										</div>
									</div>

									{(insights as AdminInsights).keywords ? (
										<KeywordCloudCard
											title="关键词云（公开个人介绍）"
											description="口径：对 bio/currentWorkOn/whatICanOffer/whatIAmLookingFor/lifeStatus 做分词与去停用词后计数，取 Top 60。"
											keywords={
												(insights as AdminInsights)
													.keywords?.topKeywords ?? []
											}
											stats={{
												usersAnalyzed:
													(insights as AdminInsights)
														.keywords
														?.usersAnalyzed ?? 0,
												tokensAnalyzed:
													(insights as AdminInsights)
														.keywords
														?.tokensAnalyzed ?? 0,
											}}
										/>
									) : (
										<div className={HH_CARD}>
											<h3 className={HH_H3}>
												关键词云（未加载）
											</h3>
											<p className={cn(HH_META, "mt-1")}>
												该指标会扫描公开个人主页文本并做分词统计，可能较耗时；默认不计算。点击“加载关键词云”后会走缓存（6
												小时自动刷新一次），也可选择“跳过缓存刷新”。
											</p>
											<p
												className={cn(
													HH_MUTED_TEXT,
													"mt-4",
												)}
											>
												提示：如果你只想快速浏览其余指标，保持未加载即可。
											</p>
										</div>
									)}
								</div>
							</section>
						</>
					) : (
						<div className={HH_NOTICE}>
							<p className="font-bold">想看更深度的数据？</p>
							<p>
								管理员登录后将看到“用户画像、活跃、增长”等额外区块（该部分对普通用户不可见）。
							</p>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
