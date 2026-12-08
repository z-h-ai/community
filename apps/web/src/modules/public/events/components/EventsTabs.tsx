"use client";

import { EventListWithFilters } from "@/modules/public/events/components/EventListWithFilters";
import { MyEventsListContent } from "@/modules/public/events/components/MyEventsListContent";
import type { DemoEventsListPayload } from "@/modules/public/events/components/demo-list-view";
import { VisitorLoginBanner } from "@/modules/public/shared/components/VisitorLoginBanner";
import { shouldShowVisitorLoginBanner } from "@/modules/public/shared/lib/mobile-entry-policy";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	PencilSquareIcon,
	PhotoIcon,
	PlusIcon,
	Square2StackIcon,
} from "@heroicons/react/24/outline";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
// FORM-SOLO-R1-E4：页头按钮统一引用本模块既有 HH_BTN 档，去掉 size="sm"
// 与手写 h-10 串的混排（hover 语义随常量：ghost 升投影不换底）
import { HH_BTN_GHOST, HH_BTN_PRIMARY } from "../detail/hh-style";

/**
 * P088 活动发现 · 页签与页头（工单 IMPL-R1-01 任务 4–7）
 *
 * 视觉真值：值表 §2.2 `.page-head`（.h1 30px/800 + 14px muted 副文）、§10.4 分段器
 * `.seg`（容器 surface 圆角 999 p-1 + --shadow；按钮 28px 高、13px/600 muted；
 * 选中底 `--ink` 字白 —— d-conflicts C-05：内容区页签选中 ≠ orange）。
 * 断点：lg=901px（C-03）；移动端页签不再隐藏，同一 `.seg` 语言全端可用，
 * 取消原「当前筛选」替代条（信息重复）。
 *
 * 行为保持（任务 6）：游客不渲染页签，仅 VisitorLoginBanner + 全部活动列表；
 * tab=my/manage 经 `?tab=` 同步 URL，未登录时自然降级为游客分支。
 * 列表内容与错误重试态见 EventListWithFilters（F-06）。
 *
 * demo 数据面（工单 FIX-R1-02）：`demo` 由页面（server 投影）传入，DEMO_JSON
 * 关闭时为 undefined，列表走真实 /api/events（demo-off 零变化）。tab=my/manage
 * 仍走真实会话查询——demo 身份（DEMO_USER）不是真实会话，本页在 demo 下恒为
 * 游客分支，不会发起这两类请求。
 */

interface EventsTabsProps {
	isAuthenticated: boolean;
	/** demo 源投影（DEMO_JSON 开启时由 events/page.tsx 传入；undefined = live） */
	demo?: DemoEventsListPayload;
}

const TAB_TRIGGER_CLASS = cn(
	"inline-flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5",
	"text-[13px] font-semibold text-hh-muted whitespace-nowrap",
	"outline-none transition-colors duration-200 ease-hh",
	"hover:text-hh-ink focus-visible:ring-[3px] focus-visible:ring-hh-primary/40",
	"data-[state=active]:bg-hh-selected data-[state=active]:text-hh-white data-[state=active]:hover:text-hh-white",
	"disabled:pointer-events-none disabled:opacity-40",
);

export function EventsTabs({ isAuthenticated, demo }: EventsTabsProps) {
	const t = useTranslations();
	const searchParams = useSearchParams();
	const router = useRouter();
	const pathname = usePathname();

	const resolveTab = (tabValue?: string | null) => {
		if (tabValue === "my") return "my";
		if (tabValue === "manage") return "manage";
		return "all";
	};

	const [activeTab, setActiveTab] = useState(
		resolveTab(searchParams?.get("tab")),
	);

	const handleTabChange = (value: string) => {
		setActiveTab(value);
		const params = new URLSearchParams(searchParams?.toString() || "");

		if (value === "all") {
			params.delete("tab");
		} else {
			params.set("tab", value);
		}

		const newURL = params.toString()
			? `${pathname}?${params.toString()}`
			: pathname;
		router.push(newURL);
	};

	useEffect(() => {
		setActiveTab(resolveTab(searchParams?.get("tab")));
	}, [searchParams]);

	if (!isAuthenticated) {
		const redirectTo = searchParams?.toString()
			? `${pathname}?${searchParams.toString()}`
			: pathname;

		return (
			<div className="w-full">
				<div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
					<div>
						<h1 className="text-3xl leading-tight font-extrabold tracking-[-0.01em] text-hh-ink">
							{t("tab_nav.events")}
						</h1>
						<p className="mt-1.5 text-sm text-hh-muted">
							{t("events.filters.description")}
						</p>
					</div>
					{/* DEF-EVENTS-017（B3）：系列活动列表页此前为软孤儿（唯一栏目级入口
						是未挂载的 AppSidebar pathname 判断，非活链）——/events 页头补
						公开入口；游客分支同步露出（系列页为 PUB 页，无会话门槛） */}
					<Button
						asChild
						variant="outline"
						className={cn(HH_BTN_GHOST, "w-full md:w-auto")}
					>
						<Link href="/events/series">
							<Square2StackIcon className="mr-1 h-3.5 w-3.5" />
							系列活动
						</Link>
					</Button>
					{/* HH-ITER-R1-A6：全站作品广场公开入口（游客可见，/works 为 PUB 页） */}
					<Button
						asChild
						variant="outline"
						className={cn(HH_BTN_GHOST, "w-full md:w-auto")}
					>
						<Link href="/works">
							<PhotoIcon className="mr-1 h-3.5 w-3.5" />
							作品广场
						</Link>
					</Button>
				</div>
				{shouldShowVisitorLoginBanner(isAuthenticated) ? (
					<div className="mb-4">
						<VisitorLoginBanner
							href={`/auth/login?redirectTo=${encodeURIComponent(redirectTo)}`}
						/>
					</div>
				) : null}
				<EventListWithFilters demo={demo} />
			</div>
		);
	}

	return (
		<Tabs
			value={activeTab}
			onValueChange={handleTabChange}
			className="w-full"
		>
			<div className="mb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
				<div className="flex items-center gap-3">
					<div>
						<h1 className="text-3xl leading-tight font-extrabold tracking-[-0.01em] text-hh-ink">
							{t("tab_nav.events")}
						</h1>
						<p className="mt-1.5 text-sm text-hh-muted">
							{t("events.filters.description")}
						</p>
					</div>
				</div>
				<div className="flex flex-col gap-3 md:flex-row md:items-center">
					{/* HH-ITER-R2-B2：入口重排——创建活动（primary）置首，其后
						草稿箱（强调）→ 作品广场 → 系列活动，主操作视线最先触达 */}
					<Button
						asChild
						variant="pill"
						className={cn(
							HH_BTN_PRIMARY,
							/*
							 * DEF-CROSS-05（B2）：移动端露出创建入口——原 `hidden md:inline-flex`
							 * 使 ≤md 视口无任何创建活动入口。改全视口可见：移动端随页头 flex-col
							 * 拉满为全宽胶囊（同下方分段器 w-full 口径，390px 不溢出、页面顶部
							 * 不与 TabBar 重叠），≥md 恢复内容宽（md:w-auto），桌面几何零回退。
							 */
							"w-full md:w-auto",
						)}
					>
						<Link href="/events/create">
							<PlusIcon className="mr-1 h-3.5 w-3.5" />
							{t("eventManagement.createEvent")}
						</Link>
					</Button>
					{/* HH-ITER-R1-A3 → R2-B2：草稿箱入口加强——由 ghost outline 升级
						为语义强调色（橙底浅 + 橙描边 + 橙字），仍让位于创建活动 primary；
						游客点击走 /events/drafts 登录门 */}
					<Button
						asChild
						variant="outline"
						className={cn(
							"w-full border-hh-primary/45 bg-hh-orange-soft text-hh-orange-d hover:bg-hh-orange-soft/70 md:w-auto",
						)}
					>
						<Link href="/events/drafts">
							<PencilSquareIcon className="mr-1 h-3.5 w-3.5" />
							草稿箱
						</Link>
					</Button>
					{/* HH-ITER-R1-A6：全站作品广场公开入口（游客可见，/works 为 PUB 页） */}
					<Button
						asChild
						variant="outline"
						className={cn(HH_BTN_GHOST, "w-full md:w-auto")}
					>
						<Link href="/works">
							<PhotoIcon className="mr-1 h-3.5 w-3.5" />
							作品广场
						</Link>
					</Button>
					{/* DEF-EVENTS-017（B3）：系列活动列表页软孤儿收口——/events 页头
						公开入口（同游客分支），R2-B2 起置于组尾次要位 */}
					<Button
						asChild
						variant="outline"
						className={cn(HH_BTN_GHOST, "w-full md:w-auto")}
					>
						<Link href="/events/series">
							<Square2StackIcon className="mr-1 h-3.5 w-3.5" />
							系列活动
						</Link>
					</Button>
					{/* 分段器（.seg 语言，选中 ink；移动/桌面同一控件） */}
					<TabsList className="grid w-full grid-cols-3 rounded-full border border-hh-line bg-hh-surface p-1 shadow-hh md:w-auto">
						<TabsTrigger value="all" className={TAB_TRIGGER_CLASS}>
							{t("eventManagement.allEvents")}
						</TabsTrigger>
						<TabsTrigger value="my" className={TAB_TRIGGER_CLASS}>
							{t("eventManagement.registeredEvents")}
						</TabsTrigger>
						<TabsTrigger
							value="manage"
							className={TAB_TRIGGER_CLASS}
						>
							{t("eventManagement.organizedEvents")}
						</TabsTrigger>
					</TabsList>
				</div>
			</div>

			<TabsContent value="all" className="mt-0">
				<EventListWithFilters demo={demo} />
			</TabsContent>

			<TabsContent value="my" className="mt-0">
				<MyEventsListContent defaultTab="registered" showTabs={false} />
			</TabsContent>

			<TabsContent value="manage" className="mt-0">
				<MyEventsListContent defaultTab="organized" showTabs={false} />
			</TabsContent>
		</Tabs>
	);
}
