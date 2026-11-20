"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_GROUP_TITLE,
	HH_H3,
	HH_META,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_SEC_TITLE,
	HH_STAT_NUM,
	HH_TABLE_CELL,
	HH_TABLE_CONTAINER,
	HH_TABLE_HEAD,
	HH_TABS_LIST,
	HH_TABS_TRIGGER,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@account/organizations/components/huahuo-org-settings";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@community/ui/ui/table";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@community/ui/ui/tabs";
import {
	Calendar,
	Clock,
	Edit,
	ExternalLink,
	Eye,
	MapPin,
	Plus,
	Users,
} from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";

interface OrganizationEvent {
	id: string;
	shortId?: string;
	title: string;
	richContent: string;
	shortDescription?: string;
	startTime: string;
	endTime: string;
	// EV-3：BE-1 管理分支后全状态可见，类型放宽为 DB 全量 6 态
	status:
		| "DRAFT"
		| "PUBLISHED"
		| "CANCELLED"
		| "ONGOING"
		| "COMPLETED"
		| "REGISTRATION_CLOSED";
	address?: string;
	maxAttendees?: number;
	createdAt: string;
	// Add computed fields
	registrationCount?: number;
}

export function OrganizationEventsAdmin() {
	// GAP-38：slug 取值源唯一——useParams 取代 window.location 魔法下标
	const params = useParams();
	const [events, setEvents] = useState<OrganizationEvent[]>([]);
	const [loading, setLoading] = useState(true);
	const [loadFailed, setLoadFailed] = useState(false);
	const [activeTab, setActiveTab] = useState("all");

	useEffect(() => {
		fetchEvents();
	}, []);

	const fetchEvents = async () => {
		try {
			const orgSlug = params.slug as string;

			// First, get the organization ID from the slug
			const orgResponse = await fetch(
				`/api/organizations/by-slug/${orgSlug}`,
			);
			if (!orgResponse.ok) {
				throw new Error("Failed to fetch organization");
			}
			const orgData = await orgResponse.json();

			// Then, get events for this organization.
			// EV-3（T-EVENTS-V31-03）：adminScope=organization 显式参数——
			// BE 管理分支（T-EVENTS-V31-01 BE-1）对成员 role∈{admin,owner}
			// 返回全状态活动（DRAFT/CANCELLED/已结束），无权限静默降级为
			// 默认可见性；游客语义零变化。
			const response = await fetch(
				`/api/events?organizationId=${orgData.id}&adminScope=organization&limit=100`,
			);
			if (response.ok) {
				const data = await response.json();
				const eventsData =
					data.data?.events || data.data || data.events || data || [];

				// Add registration count from the events data
				const eventsWithRegistrationCount = eventsData.map(
					(event: any) => ({
						...event,
						registrationCount:
							event._count?.registrations ||
							event.registrationCount ||
							0,
					}),
				);

				setEvents(eventsWithRegistrationCount);
				setLoadFailed(false);
			} else {
				// GAP-09：活动列表失败落 loadFailed，不再伪装空态（P055 先例）
				setLoadFailed(true);
			}
		} catch (error) {
			console.error("Failed to fetch events:", error);
			setLoadFailed(true);
		} finally {
			setLoading(false);
		}
	};

	const getStatusBadge = (status: string) => {
		// 值表 §10.5 三色标签（B13 活动先例）：hot=发布/进行中高亮、
		// muted=草稿/已截止/已完结弱化、warn=已取消（零红）。
		// EV-3：补管理场景全状态三态（口径同 EventCard getStatusStyle）
		const statusConfig = {
			DRAFT: {
				className: HH_TAG_MUTED,
				text: "草稿",
			},
			PUBLISHED: {
				className: HH_TAG_HOT,
				text: "已发布",
			},
			ONGOING: {
				className: HH_TAG_HOT,
				text: "进行中",
			},
			REGISTRATION_CLOSED: {
				className: HH_TAG_MUTED,
				text: "报名截止",
			},
			COMPLETED: {
				className: HH_TAG_MUTED,
				text: "已完结",
			},
			CANCELLED: {
				className: HH_TAG_WARN,
				text: "已取消",
			},
		};
		return (
			statusConfig[status as keyof typeof statusConfig] || {
				className: HH_TAG_MUTED,
				text: status,
			}
		);
	};

	const getFilteredEvents = () => {
		switch (activeTab) {
			case "draft":
				return events.filter((event) => event.status === "DRAFT");
			case "published":
				return events.filter((event) => event.status === "PUBLISHED");
			case "cancelled":
				return events.filter((event) => event.status === "CANCELLED");
			default:
				return events;
		}
	};

	if (loadFailed) {
		// GAP-09：加载失败 = 虚线卡 + 说明 + 重试（P055 先例，不伪装空态）
		return (
			<div className={cn(HH_CARD_DASHED, "py-10")}>
				<p className="text-sm font-semibold text-hh-ink">
					组织活动列表加载失败
				</p>
				<p className={cn("mt-1", HH_PAGE_SUB)}>
					网络或服务暂时不可用，请稍后重试。
				</p>
				<Button
					variant="outline"
					size="sm"
					className={cn(HH_BTN_GHOST, HH_BTN_SM, "mt-4")}
					onClick={() => {
						setLoading(true);
						fetchEvents();
					}}
				>
					重试
				</Button>
			</div>
		);
	}

	if (loading) {
		return (
			<div className="animate-pulse space-y-6">
				<div className="h-8 w-64 rounded-[14px] bg-hh-fill" />
				<div className="h-96 rounded-[24px] bg-hh-fill" />
			</div>
		);
	}

	const filteredEvents = getFilteredEvents();

	return (
		<div className="space-y-6">
			{/* 页面标题（壳层 layout 持有 .h1，此处为区块标题 20/800） */}
			<div className="flex items-center justify-between">
				<div>
					<h2 className={HH_SEC_TITLE}>活动管理</h2>
					<p className={HH_PAGE_SUB}>查看组织活动报名情况</p>
					{/* 值表 §1.1 链接强调一律橙深（D-7：花火零蓝） */}
					<p className={cn(HH_MUTED_TEXT, "mt-1")}>
						<Link
							href="/events?tab=manage"
							className="flex items-center font-semibold text-hh-orange-d hover:underline"
						>
							前往活动管理中心进行详细的活动管理
							<ExternalLink className="w-4 h-4 ml-1" />
						</Link>
					</p>
				</div>
				<Link href="/events/create">
					<Button className={HH_BTN_PRIMARY}>
						<Plus className="w-4 h-4 mr-2" />
						创建活动
					</Button>
				</Link>
			</div>

			{/* 活动统计概览（值表 §10.2 .card + §2.2 .num：统计大数字一律 ink） */}
			<div className="grid grid-cols-1 md:grid-cols-4 gap-6">
				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总活动数
						</CardTitle>
						<Calendar className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>{events.length}</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>已发布</CardTitle>
						<Clock className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{
								events.filter((e) => e.status === "PUBLISHED")
									.length
							}
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							总报名数
						</CardTitle>
						<Users className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{events.reduce(
								(sum, event) =>
									sum + (event.registrationCount || 0),
								0,
							)}
						</div>
					</CardContent>
				</Card>

				<Card className={HH_CARD}>
					<CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
						<CardTitle className={HH_GROUP_TITLE}>
							活动容量
						</CardTitle>
						<Users className="h-4 w-4 text-hh-muted" />
					</CardHeader>
					<CardContent>
						<div className={HH_STAT_NUM}>
							{events.reduce(
								(sum, event) => sum + (event.maxAttendees || 0),
								0,
							)}
						</div>
					</CardContent>
				</Card>
			</div>

			{/* 活动列表 */}
			<Card className={HH_CARD}>
				<CardHeader>
					<CardTitle className={HH_H3}>活动列表</CardTitle>
					<CardDescription className={HH_META}>
						管理您的组织活动
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Tabs
						value={activeTab}
						onValueChange={setActiveTab}
						className="space-y-4"
					>
						<TabsList className={HH_TABS_LIST}>
							<TabsTrigger
								value="all"
								className={HH_TABS_TRIGGER}
							>
								全部 ({events.length})
							</TabsTrigger>
							<TabsTrigger
								value="draft"
								className={HH_TABS_TRIGGER}
							>
								草稿 (
								{
									events.filter((e) => e.status === "DRAFT")
										.length
								}
								)
							</TabsTrigger>
							<TabsTrigger
								value="published"
								className={HH_TABS_TRIGGER}
							>
								已发布 (
								{
									events.filter(
										(e) => e.status === "PUBLISHED",
									).length
								}
								)
							</TabsTrigger>
							<TabsTrigger
								value="cancelled"
								className={HH_TABS_TRIGGER}
							>
								已取消 (
								{
									events.filter(
										(e) => e.status === "CANCELLED",
									).length
								}
								)
							</TabsTrigger>
						</TabsList>

						<TabsContent value={activeTab}>
							{filteredEvents.length === 0 ? (
								// 值表 §10.2 .card.dashed 空态标准容器（无活动空态）
								<div className={HH_CARD_DASHED}>
									<p className={HH_H3}>
										{events.length === 0
											? "该组织还没有创建任何活动"
											: "没有符合筛选条件的活动"}
									</p>
									<p className={cn(HH_MUTED_TEXT, "mt-1")}>
										创建活动后可在这里查看报名情况
									</p>
									<Link href="/events/create">
										<Button
											className={cn(
												HH_BTN_PRIMARY,
												"mt-4",
											)}
										>
											<Plus className="w-4 h-4 mr-1" />
											创建第一个活动
										</Button>
									</Link>
								</div>
							) : (
								<div className={HH_TABLE_CONTAINER}>
									<Table>
										<TableHeader>
											<TableRow className="hover:bg-transparent">
												<TableHead
													className={HH_TABLE_HEAD}
												>
													活动名称
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													开始时间
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													地点
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													状态
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													报名情况
												</TableHead>
												<TableHead
													className={HH_TABLE_HEAD}
												>
													操作
												</TableHead>
											</TableRow>
										</TableHeader>
										<TableBody>
											{filteredEvents.map((event) => {
												const statusConfig =
													getStatusBadge(
														event.status,
													);
												return (
													<TableRow key={event.id}>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div>
																<div className="text-sm font-semibold text-hh-ink">
																	{
																		event.title
																	}
																</div>
																<div
																	className={cn(
																		HH_META,
																		"truncate max-w-xs",
																	)}
																>
																	{event.richContent ||
																		event.shortDescription}
																</div>
															</div>
														</TableCell>
														<TableCell
															className={cn(
																HH_TABLE_CELL,
																"whitespace-nowrap",
															)}
														>
															<div className="flex items-center">
																<Calendar className="w-4 h-4 mr-1 text-hh-muted" />
																{new Date(
																	event.startTime,
																).toLocaleDateString()}
															</div>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div className="flex items-center">
																<MapPin className="w-4 h-4 mr-1 text-hh-muted" />
																{event.address ||
																	"线上活动"}
															</div>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<Badge
																className={
																	statusConfig.className
																}
															>
																{
																	statusConfig.text
																}
															</Badge>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div className="text-sm">
																<span className="font-brand font-bold tabular-nums text-hh-ink">
																	{event.registrationCount ||
																		0}
																</span>
																<span
																	className={
																		HH_MUTED_TEXT
																	}
																>
																	/{" "}
																	{event.maxAttendees ||
																		"无限制"}
																</span>
																{event.maxAttendees && (
																	<div
																		className={
																			HH_META
																		}
																	>
																		{Math.round(
																			((event.registrationCount ||
																				0) /
																				event.maxAttendees) *
																				100,
																		)}
																		% 已报名
																	</div>
																)}
															</div>
														</TableCell>
														<TableCell
															className={
																HH_TABLE_CELL
															}
														>
															<div className="flex items-center space-x-2">
																<Link
																	href={`/events/${event.shortId || event.id}`}
																>
																	<Button
																		size="sm"
																		variant="outline"
																		className={cn(
																			HH_BTN_GHOST,
																			HH_BTN_SM,
																		)}
																	>
																		<Eye className="w-4 h-4" />
																	</Button>
																</Link>
																<Link
																	href={`/events/${event.shortId || event.id}/manage`}
																>
																	<Button
																		size="sm"
																		variant="outline"
																		className={cn(
																			HH_BTN_GHOST,
																			HH_BTN_SM,
																		)}
																	>
																		<Edit className="w-4 h-4" />
																	</Button>
																</Link>
															</div>
														</TableCell>
													</TableRow>
												);
											})}
										</TableBody>
									</Table>
								</div>
							)}
						</TabsContent>
					</Tabs>
				</CardContent>
			</Card>
		</div>
	);
}
