"use client";

import { cn } from "@community/lib-shared/utils";
import { CalendarDays, Link as LinkIcon, MapPin, Users } from "lucide-react";

/**
 * P080 /events/[eventId]/layout-preview · 工单 IMPL-R1-14（B21）花火化
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）。页内自带
 * mockEvent 视觉样本（B21 页卡口径：复用其样本，不作全站真实活动读取入口）。
 * - 画布 §1.1 #FAFAF8（(main) 壳 body 走旧 --bg-main，页内自挂）；版心 §3 1040px。
 * - Hero 深底改 ink 封面语言（§1.1 --ink 深底 + §10.5 深底标签/字覆盖 + §2.2
 *   .hero-title clamp(32px,4.2vw,48px)/800/1.15/-.02em），主 CTA 橙（§10.1），
 *   靛蓝/紫渐变（--brand-gradient 语义链的旧消费形态）退出。
 * - 锚点条 §9.2/§2.2 `.tabs` 吸顶玻璃（--hh-glass-tabs + blur10）+ 项 36px/圆角 10。
 * - 区块卡 §10.2 `.card`（24px/1px line/surface/内距 24），时间线/奖项/资源行
 *   `.card.soft` 语言，虚线卡 `.card.dashed`。
 * - 行为零变化：mockEvent 与全部数据数组、锚点跳转、按钮（全部示意无 onClick）
 *   语义零改动；不新增任何真实报名/反馈/分享能力（写动作红线）。
 * - 本页常量与 B21 tools 域 huahuo-agenda.ts / B18 huahuo-tasks.ts 同值不同名
 *   （events/[eventId] 仅 layout-preview 子目录属本工单，不跨域 import）。
 */

/** 值表 §1.1 画布 + §3 版心 */
const HH_PAGE_CANVAS =
	"min-h-[calc(100vh-56px)] bg-hh-bg lg:min-h-[calc(100vh-68px)]";
const HH_PAGE_SHELL =
	"mx-auto w-full max-w-[1040px] px-4 pt-3 pb-16 lg:px-8 lg:pt-9";
const HH_PAGE_INNER = "mx-auto w-full max-w-[1040px] px-4 lg:px-8";

/** 值表 §2.2 `.sec-title h3`：20px/800/-.01em（区块卡标题） */
const HH_SEC_TITLE =
	"text-xl leading-[1.3] font-extrabold tracking-[-0.01em] text-hh-ink";

/** 值表 §2.2 `.h3`：16px/700/1.4（卡内标题） */
const HH_H3 = "text-base leading-[1.4] font-bold text-hh-ink";

/** 值表 §2.1 `.muted`：14px muted；卡内说明 13px（§2.2） */
const HH_MUTED_TEXT = "text-sm leading-[1.6] text-hh-muted";
const HH_MUTED_TEXT_SM = "text-[13px] leading-[1.6] text-hh-muted";

/** 值表 §10.2 `.card`：surface 底、1px line、圆角 24px、内距 24px、--shadow */
const HH_CARD =
	"rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh";

/** 值表 §10.2 `.card.soft`：fill 底、边透明 */
const HH_CARD_SOFT =
	"rounded-[14px] border border-transparent bg-hh-fill p-4 shadow-none";

/** 值表 §10.2 `.card.dashed`：虚线空态/占位标准容器 */
const HH_CARD_DASHED =
	"rounded-[24px] border border-hh-line border-dashed bg-hh-surface p-6 shadow-none";

/** 值表 §10.5 `.tag`：24px、横 10px、12px/600（默认 fill/muted） */
const HH_TAG =
	"inline-flex h-6 shrink-0 items-center gap-1 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap";
const HH_TAG_MUTED = cn(HH_TAG, "bg-hh-fill text-hh-muted");
const HH_TAG_HOT = cn(HH_TAG, "bg-hh-orange-soft text-hh-orange-d");

/** 值表 §10.1 `.btn`：40px 胶囊、横 18px、14px/600、active scale .97 */
const HH_BTN =
	"inline-flex h-10 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-[18px] text-sm font-semibold whitespace-nowrap transition-[box-shadow,transform] duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)] active:scale-[0.97]";

/** 值表 §10.1 `.btn-primary`：orange 底白字 + 两档橙投影 */
const HH_BTN_PRIMARY = cn(
	HH_BTN,
	"bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]",
);

/** 值表 §10.1 `.btn-ghost`：surface 底 ink 字 + --shadow，hover 升 --shadow-lg */
const HH_BTN_GHOST = cn(
	HH_BTN,
	"bg-hh-surface text-hh-ink shadow-hh hover:shadow-hh-lg",
);

/** 值表 §10.1 大号 CTA（推导值，源 event.js:51）：46px 高、宽 100% */
const HH_BTN_LG = "h-[46px] w-full text-base";

const anchors = [
	{ id: "intro", label: "介绍" },
	{ id: "timeline", label: "流程" },
	{ id: "awards", label: "奖项" },
	{ id: "works", label: "作品" },
	{ id: "participants", label: "报名者" },
	{ id: "album", label: "相册" },
	{ id: "feedback", label: "反馈" },
];

const mockEvent = {
	title: "AI x 创意黑客松 · 上海站",
	coverImage:
		"https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=1600&q=80",
	dateRange: "4月26日（周六） 10:00 - 21:00",
	location: "上海 · 徐汇滨江 198 空间",
	tags: ["线下", "黑客松", "AI 创意", "初学者友好"],
	capacity: "120 / 150",
};

const timeline = [
	{
		title: "报名 & 组队",
		time: "现在 - 4/24",
		detail: "线上报名，审核后进入报名者列表，线下可现场组队",
	},
	{
		title: "工作坊 & 主题介绍",
		time: "4/26 10:00",
		detail: "开场、AI 工具速通、过往优秀案例分享",
	},
	{
		title: "创作 & 项目提交",
		time: "4/26 11:00 - 19:00",
		detail: "现场创作，19:00 前提交作品到作品广场",
	},
	{
		title: "路演 & 投票",
		time: "4/26 19:00 - 21:00",
		detail: "线下路演 + 线上公投，评委分组点评",
	},
	{
		title: "颁奖 & 社交",
		time: "4/26 21:00",
		detail: "颁奖、合影、自由交流",
	},
];

const awards = [
	{ name: "评委大奖", desc: "综合创意、可行性、体验，3 组" },
	{ name: "大众选择奖", desc: "线上公投 Top 2" },
	{ name: "最佳新手奖", desc: "首次参赛且完成提交的最佳项目 1 组" },
];

const resources = [
	{
		title: "学习资料",
		items: ["Prompt 速查手册", "多模态生成工作流示例", "评审标准与评分表"],
	},
	{
		title: "工具推荐",
		items: ["Cursor / Windsurf", "Claude Artifacts", "V0 / Bolt.new"],
	},
];

const works = [
	{ title: "城市演化可视化", tag: "数据 + 生成式", votes: 86 },
	{ title: "AI 剧本分镜工坊", tag: "多模态", votes: 64 },
	{ title: "无障碍导航助手", tag: "社会创新", votes: 51 },
];

const participants = [
	{ name: "Lynn", role: "产品 / 设计" },
	{ name: "Ken", role: "前端 / 全栈" },
	{ name: "Ivy", role: "AI 应用" },
	{ name: "Stone", role: "数据 / 后端" },
	{ name: "Mia", role: "运营 / 主持" },
];

const albumPhotos = [
	"https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=800&q=80",
	"https://images.unsplash.com/photo-1455849318743-b2233052fcff?auto=format&fit=crop&w=800&q=80",
	"https://images.unsplash.com/photo-1551836022-4c4c79ecde51?auto=format&fit=crop&w=800&q=80",
];

export default function LayoutPreviewPage() {
	const enabledAnchors = [
		{ id: "intro", label: "介绍" },
		{ id: "timeline", label: "流程", show: timeline.length > 0 },
		{
			id: "awards",
			label: "奖项",
			show:
				awards.length > 0 ||
				resources.some((group) => group.items.length > 0),
		},
		{ id: "works", label: "作品", show: works.length > 0 },
		{
			id: "participants",
			label: "报名者",
			show: participants.length > 0,
		},
		{ id: "album", label: "相册", show: albumPhotos.length > 0 },
		{ id: "feedback", label: "反馈", show: true },
	]
		.filter((a) => a.show ?? true)
		.map(({ id, label }) => ({ id, label }));

	return (
		<div className={cn(HH_PAGE_CANVAS, "pb-20 lg:pb-0")}>
			<Hero />

			<AnchorNav anchors={enabledAnchors} />

			<div className={cn(HH_PAGE_SHELL, "space-y-10 py-10")}>
				{/* PV-EVENTS-1（T-EVENTS-V32-02 P080）：Tailwind 任意值内逗号非法，
					生成 grid-template-columns:2fr,1fr 被浏览器丢弃 → 桌面双栏塌单列、
					侧栏堆叠页底。任意值内空格分隔须写下划线（2fr_1fr）。 */}
				<div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
					<div className="space-y-8">
						<SectionCard id="intro" title="活动介绍">
							<p className="leading-[1.7] text-hh-muted">
								一次聚焦 AI + 创意的 1
								日黑客松：上午速通工具和范例，下午团队共创，晚上路演和颁奖。
								报名后可在报名者列表互相认识，现场也支持自由组队。
							</p>
						</SectionCard>

						<SectionCard id="timeline" title="流程 / 时间线">
							<ul className="space-y-3">
								{timeline.map((item) => (
									<li
										key={item.title}
										className={cn(
											HH_CARD_SOFT,
											"flex gap-3",
										)}
									>
										<div className="mt-0.5 size-2 shrink-0 rounded-full bg-hh-primary" />
										<div className="space-y-1">
											<div className="flex flex-wrap items-center gap-2">
												<p className="text-sm font-bold text-hh-ink">
													{item.title}
												</p>
												<span className={HH_TAG_MUTED}>
													{item.time}
												</span>
											</div>
											<p className={HH_MUTED_TEXT_SM}>
												{item.detail}
											</p>
										</div>
									</li>
								))}
							</ul>
						</SectionCard>

						<SectionCard id="awards" title="奖项 & 资源">
							<div className="grid gap-4 md:grid-cols-2">
								<div className={HH_CARD_DASHED}>
									<div className="space-y-1">
										<h3 className={HH_H3}>奖项设置</h3>
										<p className={HH_MUTED_TEXT_SM}>
											便于参赛者理解评审标准
										</p>
									</div>
									<div className="mt-3 space-y-3">
										{awards.map((award) => (
											<div
												key={award.name}
												className="rounded-[14px] border border-hh-line bg-hh-fill p-3"
											>
												<p className="text-sm font-medium text-hh-ink">
													{award.name}
												</p>
												<p className={HH_MUTED_TEXT_SM}>
													{award.desc}
												</p>
											</div>
										))}
									</div>
								</div>

								<div className={HH_CARD_DASHED}>
									<div className="space-y-1">
										<h3 className={HH_H3}>准备资源</h3>
										<p className={HH_MUTED_TEXT_SM}>
											提前告诉参赛者可用的工具与材料
										</p>
									</div>
									<div className="mt-4 space-y-4">
										{resources.map((group) => (
											<div
												key={group.title}
												className="space-y-2"
											>
												<p className="text-sm font-medium text-hh-ink">
													{group.title}
												</p>
												<ul className="list-disc space-y-1 pl-4 text-sm text-hh-muted">
													{group.items.map((item) => (
														<li key={item}>
															{item}
														</li>
													))}
												</ul>
											</div>
										))}
									</div>
								</div>
							</div>
						</SectionCard>

						<SectionCard
							id="works"
							title="作品广场"
							ctaLabel="查看全部作品"
						>
							<div className="grid gap-3 md:grid-cols-3">
								{works.map((work) => (
									<div
										key={work.title}
										className="rounded-[24px] border border-hh-line bg-hh-surface p-4 shadow-none"
									>
										<div className="space-y-1">
											<h3 className={HH_H3}>
												{work.title}
											</h3>
											<p className={HH_MUTED_TEXT_SM}>
												{work.tag}
											</p>
										</div>
										<div className="pt-2">
											<span className={HH_TAG_HOT}>
												🔥 {work.votes} 票
											</span>
										</div>
									</div>
								))}
							</div>
						</SectionCard>

						<SectionCard
							id="participants"
							title="报名者信息"
							ctaLabel="查看全部报名者"
						>
							<div className="grid gap-3 sm:grid-cols-2">
								{participants.map((p) => (
									<div
										key={p.name}
										className={cn(
											HH_CARD_DASHED,
											"space-y-1 text-left",
										)}
									>
										<p className="text-sm font-medium text-hh-ink">
											{p.name}
										</p>
										<p className={HH_MUTED_TEXT_SM}>
											{p.role}
										</p>
									</div>
								))}
							</div>
							<p className={cn(HH_MUTED_TEXT_SM, "mt-3 text-xs")}>
								示意：正式页面这里可展示头像栈、允许按技能筛选，并提供“联系/组队”入口。
							</p>
						</SectionCard>

						<SectionCard
							id="album"
							title="相册预览"
							ctaLabel="进入现场相册"
						>
							<div className="grid gap-3 sm:grid-cols-3">
								{albumPhotos.map((url) => (
									<div
										key={url}
										className="aspect-[4/3] overflow-hidden rounded-[16px] border border-hh-line bg-hh-fill"
									>
										<img
											src={url}
											alt="活动照片示意"
											className="size-full object-cover"
										/>
									</div>
								))}
							</div>
						</SectionCard>

						<SectionCard id="feedback" title="反馈 / 联系组织者">
							<div className="flex flex-wrap gap-3">
								<button type="button" className={HH_BTN_GHOST}>
									提交活动反馈
								</button>
								<button type="button" className={HH_BTN_GHOST}>
									联系组织者
								</button>
								<button type="button" className={HH_BTN_GHOST}>
									<LinkIcon className="size-4" />
									分享活动
								</button>
							</div>
							<p className={cn(HH_MUTED_TEXT_SM, "mt-3 text-xs")}>
								示意：移动端可放在「更多操作」里，桌面端放在报名卡或固定锚点附近。
							</p>
						</SectionCard>
					</div>

					<div className="hidden lg:block">
						<RegistrationSidebar />
					</div>
				</div>
			</div>

			<MobileCTA />
		</div>
	);
}

function Hero() {
	return (
		// DARK-R1-T1：本 hero 背后是「照片 + black 渐变遮罩」，不随 .dark 反转；
		// bg-hh-ink/text-hh-white 在暗色翻成亮米幕+深字后与暗遮罩同相（实测 meta
		// chip 2.33:1 / tag chip 1.54:1），故暗色补 dark: 恢复暗幕白字（--hh-bg
		// 暖黑 + --hh-ink 亮字，全 token 派生）；浅色两值与原类一致零回归。
		<div className="relative isolate overflow-hidden bg-hh-ink text-hh-white dark:bg-hh-bg dark:text-hh-ink">
			<div
				className="absolute inset-0 opacity-40"
				style={{
					backgroundImage: `url(${mockEvent.coverImage})`,
					backgroundSize: "cover",
					backgroundPosition: "center",
					filter: "blur(2px)",
					transform: "scale(1.05)",
				}}
			/>
			<div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/40 to-transparent" />
			<div className={cn(HH_PAGE_INNER, "relative space-y-4 py-12")}>
				<div className="inline-flex items-center gap-2 rounded-full bg-hh-on-ink-chip px-3 py-1 text-sm text-hh-on-ink-label dark:text-hh-ink">
					<span className="size-2 rounded-full bg-hh-primary" />
					线下 · 黑客松
				</div>
				<h1 className="font-brand text-[clamp(32px,4.2vw,48px)] leading-[1.15] font-extrabold tracking-[-0.02em]">
					{mockEvent.title}
				</h1>
				<div className="flex flex-wrap gap-3 text-sm text-hh-on-ink-label dark:text-hh-ink">
					<span className="inline-flex items-center gap-2 rounded-full bg-hh-on-ink-chip px-3 py-1">
						<CalendarDays className="size-4" />
						{mockEvent.dateRange}
					</span>
					<span className="inline-flex items-center gap-2 rounded-full bg-hh-on-ink-chip px-3 py-1">
						<MapPin className="size-4" />
						{mockEvent.location}
					</span>
					<span className="inline-flex items-center gap-2 rounded-full bg-hh-on-ink-chip px-3 py-1">
						<Users className="size-4" />
						{mockEvent.capacity}
					</span>
				</div>
				<div className="flex flex-wrap gap-2">
					{mockEvent.tags.map((tag) => (
						<span
							key={tag}
							className={cn(
								HH_TAG,
								"bg-hh-on-ink-chip text-hh-on-ink-label tracking-[0.02em] dark:text-hh-ink",
							)}
						>
							{tag}
						</span>
					))}
				</div>
				<div className="flex flex-wrap gap-3 pt-2">
					<button
						type="button"
						className={cn(HH_BTN_PRIMARY, "h-11 px-6")}
					>
						立即报名（主 CTA 示意）
					</button>
					<button
						type="button"
						className={cn(
							HH_BTN,
							"h-11 border-0 bg-hh-surface px-6 text-hh-ink shadow-hh hover:shadow-hh-lg",
						)}
					>
						提交/修改作品
					</button>
				</div>
			</div>
		</div>
	);
}

function AnchorNav({
	anchors,
}: {
	anchors: Array<{ id: string; label: string }>;
}) {
	return (
		<div className="sticky top-0 z-20 border-b border-hh-line bg-hh-glass-tabs backdrop-blur-[10px]">
			<div
				className={cn(
					HH_PAGE_INNER,
					"flex flex-nowrap items-center gap-1 overflow-x-auto py-2 no-scrollbar",
				)}
			>
				{anchors.map((anchor) => (
					<a
						key={anchor.id}
						href={`#${anchor.id}`}
						className="inline-flex h-9 shrink-0 items-center rounded-[10px] px-3.5 text-sm font-semibold whitespace-nowrap text-hh-muted transition-colors duration-200 ease-hh hover:bg-hh-fill hover:text-hh-ink"
					>
						{anchor.label}
					</a>
				))}
			</div>
		</div>
	);
}

function SectionCard({
	id,
	title,
	ctaLabel,
	children,
}: {
	id: string;
	title: string;
	ctaLabel?: string;
	children: React.ReactNode;
}) {
	return (
		<div id={id} className={cn(HH_CARD, "scroll-mt-20")}>
			<div className="mb-4 flex flex-row items-center justify-between gap-3">
				<div className="space-y-1">
					<h2 className={HH_SEC_TITLE}>{title}</h2>
					<p className={HH_MUTED_TEXT_SM}>
						示意布局：桌面主列，移动全宽
					</p>
				</div>
				{ctaLabel ? (
					<button
						type="button"
						className={cn(
							HH_BTN,
							"h-8 gap-1.5 border-0 bg-transparent px-3.5 text-[13px] text-hh-orange-d shadow-none hover:bg-hh-fill hover:text-hh-orange-d",
						)}
					>
						{ctaLabel}
					</button>
				) : null}
			</div>
			<div className="space-y-4">{children}</div>
		</div>
	);
}

function RegistrationSidebar() {
	return (
		<div className="sticky top-24 rounded-[24px] border border-hh-line bg-hh-surface p-6 shadow-hh">
			<div className="space-y-1">
				<h2 className={HH_H3}>报名 / 状态卡（示意）</h2>
				<p className={HH_MUTED_TEXT_SM}>
					桌面右侧固定，保留主 CTA、审核状态、分享等
				</p>
			</div>
			<div className="mt-4 space-y-3">
				<button type="button" className={cn(HH_BTN_PRIMARY, HH_BTN_LG)}>
					立即报名
				</button>
				<button type="button" className={cn(HH_BTN_GHOST, HH_BTN_LG)}>
					查看重要信息
				</button>
				<div className="rounded-[14px] border border-transparent bg-hh-fill p-3 text-sm text-hh-muted">
					<p>
						示意：在这里放报名状态、二维码、重要须知、志愿者入口。
					</p>
				</div>
				<div className="space-y-2 text-sm">
					<p className="text-sm font-medium text-hh-ink">
						组织者 / 机构
					</p>
					<div className="rounded-[14px] border border-hh-line p-3">
						<p className="text-sm font-semibold text-hh-ink">
							智回
						</p>
						<p className={cn(HH_MUTED_TEXT_SM, "text-xs")}>
							可放订阅按钮、社交链接
						</p>
					</div>
				</div>
			</div>
		</div>
	);
}

function MobileCTA() {
	return (
		<div
			className={cn(
				"fixed inset-x-0 bottom-0 z-30 border-t border-hh-line bg-hh-glass-topbar shadow-hh-lg backdrop-blur lg:hidden",
			)}
			style={{
				paddingBottom:
					"max(1rem, calc(env(safe-area-inset-bottom) + 0.75rem))",
			}}
		>
			<div className={cn(HH_PAGE_INNER, "py-3")}>
				<div className="flex gap-3">
					<button
						type="button"
						className={cn(HH_BTN_PRIMARY, "h-12 flex-1 text-base")}
					>
						立即报名（移动端主 CTA）
					</button>
					<button type="button" className={cn(HH_BTN_GHOST, "h-12")}>
						更多操作
					</button>
				</div>
			</div>
		</div>
	);
}
