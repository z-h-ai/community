"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD_DASHED,
	HH_CARD_FLUSH,
	HH_CARD_INTERACTIVE,
	HH_H3,
	HH_NOTICE,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SEC_TITLE,
	HH_TAG_MUTED,
} from "@/modules/account/events/components/huahuo-events";

import {
	RestrictedAction,
	canUserDoAction,
	getMembershipLevelName,
} from "@/features/permissions/visitor-restrictions";
import {
	type EventCopySource,
	EventCreateForm,
} from "@/modules/account/events/components/EventCreateForm";
import type { EventSeriesOption } from "@/modules/account/events/components/types";
import { useUserOrganizations } from "@/modules/account/organizations/hooks/use-user-organizations";
import { GradientCover } from "@/modules/public/events/components/GradientCover";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { getRandomTemplate } from "@community/config/image-templates";
import { useUserEventsQuery } from "@community/lib-client/api/api-hooks";
import { cacheInvalidation } from "@community/lib-client/cache-config";
import type { MembershipLevel } from "@community/lib-shared/prisma-enums";
import { cn } from "@community/lib-shared/utils";
import { Alert, AlertDescription } from "@community/ui/ui/alert";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Card, CardContent } from "@community/ui/ui/card";
import {
	ArrowLeftIcon,
	ClockIcon,
	PencilSquareIcon,
	PlusIcon,
} from "@heroicons/react/24/outline";
import { useSession } from "@shared/auth/hooks/use-session";
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface VolunteerRole {
	id: string;
	name: string;
	description: string;
	detailDescription?: string;
	iconUrl?: string;
	cpPoints: number;
}

interface CopySourceSummary {
	id: string;
	title: string;
	shortDescription?: string | null;
	type: "MEETUP" | "HACKATHON";
	startTime: string;
	endTime: string;
	coverImage?: string | null;
	organizer?: {
		id: string;
		name: string;
		image?: string | null;
		username?: string | null;
	};
	organization?: {
		id: string;
		name: string;
		slug?: string;
		logo?: string | null;
	};
}

const eventTypeLabels: Record<CopySourceSummary["type"], string> = {
	MEETUP: "常规活动",
	HACKATHON: "黑客松",
};

const formatEventDate = (value: string) => {
	const date = new Date(value);
	if (Number.isNaN(date.getTime())) return "";
	return date.toLocaleDateString("zh-CN", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	});
};

const getCopySourceHost = (source: CopySourceSummary) =>
	source.organization?.name ?? source.organizer?.name ?? "社区活动";

export default function CreateEventPage() {
	const router = useRouter();
	const queryClient = useQueryClient();
	const { user } = useSession();
	const {
		organizations,
		isLoading: organizationsLoading,
		refetchUserOrganizations,
	} = useUserOrganizations();
	// HH-ITER-R4-C3：草稿箱入口计数——N=当前用户 DRAFT 活动数（口径对齐 drafts-client）
	const { data: userEvents = [] } = useUserEventsQuery();
	const draftCount = (userEvents as Array<{ status: string }>).filter(
		(event) => event.status === "DRAFT",
	).length;
	// HH-ITER-R4-C3：草稿箱 chip——/events 页头独立按钮已裁决移除，入口改常驻于此
	// （N=0 也显示「草稿箱（0）」）；桌面标题行与移动页头 rightAction 共用同一份样式
	const draftsChip = (
		<Link
			href="/events/drafts"
			className="inline-flex items-center gap-1.5 rounded-full border border-hh-primary/45 bg-hh-orange-soft px-3 py-1 text-[13px] font-semibold text-hh-orange-d transition-colors duration-200 ease-hh hover:bg-hh-orange-soft/70"
		>
			<PencilSquareIcon className="h-3.5 w-3.5" />
			草稿箱（{draftCount}）
		</Link>
	);
	const [selectedSourceEvent, setSelectedSourceEvent] =
		useState<EventCopySource | null>(null);
	const [isLoading, setIsLoading] = useState(false);
	const [volunteerRoles, setVolunteerRoles] = useState<VolunteerRole[]>([]);
	const [volunteerRolesLoading, setVolunteerRolesLoading] = useState(true);
	const [eventSeriesOptions, setEventSeriesOptions] = useState<
		EventSeriesOption[]
	>([]);
	const [eventSeriesLoading, setEventSeriesLoading] = useState(true);
	const [copySources, setCopySources] = useState<CopySourceSummary[]>([]);
	const [copySourcesLoading, setCopySourcesLoading] = useState(true);
	const [copySourceLoadingId, setCopySourceLoadingId] = useState<
		string | null
	>(null);
	const [showSourcePicker, setShowSourcePicker] = useState(true);

	// 检查用户是否有创建活动的权限
	const permissionCheck = canUserDoAction(
		{
			membershipLevel: user?.membershipLevel as MembershipLevel,
			role: user?.role, // SHELL-11: 管理侧角色豁免新朋友门槛
		},
		RestrictedAction.CREATE_EVENT,
	);

	// 如果没有权限，显示提示信息
	if (!permissionCheck.allowed) {
		return (
			<div className={HH_CANVAS}>
				<MobilePageHeader title="创建活动" />
				<div className={HH_PAGE_SHELL}>
					<div className="mx-auto max-w-md">
						<div className="mb-6">
							<Button
								variant="ghost"
								size="sm"
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								asChild
							>
								<Link href="/events">
									<ArrowLeftIcon className="w-4 h-4 mr-1" />
									返回活动列表
								</Link>
							</Button>
						</div>
						<Alert className="mb-6 rounded-[24px] border-hh-line bg-hh-surface p-6 shadow-hh">
							<AlertDescription className="space-y-4">
								<p className={cn("font-bold", HH_H3)}>
									无法创建活动
								</p>
								<p className="text-hh-ink">
									{permissionCheck.reason}
								</p>
								<p className="text-sm text-hh-muted">
									当前用户身份：
									{getMembershipLevelName(
										(user?.membershipLevel as MembershipLevel) ||
											null,
									)}
								</p>
							</AlertDescription>
						</Alert>
						<div className="flex gap-2">
							<Button
								asChild
								variant="outline"
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
							>
								<Link href="/events">返回活动列表</Link>
							</Button>
						</div>
					</div>
				</div>
			</div>
		);
	}

	const fetchUserOrganizations = async () => {
		// 使用 TanStack Query hook，不再需要手动 fetch
		refetchUserOrganizations();
	};

	const fetchVolunteerRoles = async () => {
		try {
			const response = await fetch("/api/volunteer-roles");
			if (response.ok) {
				const data = await response.json();
				setVolunteerRoles(data.data || []);
			}
		} catch (error) {
			console.error("Error fetching volunteer roles:", error);
		} finally {
			setVolunteerRolesLoading(false);
		}
	};

	const fetchCopySources = async () => {
		try {
			const response = await fetch("/api/events/copy-sources?limit=12");
			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "获取历史活动失败");
			}
			const data = await response.json();
			setCopySources(data.data || []);
		} catch (error) {
			console.error("Error fetching copy sources:", error);
			toast.error(
				error instanceof Error ? error.message : "获取历史活动失败",
			);
		} finally {
			setCopySourcesLoading(false);
		}
	};

	const fetchEventSeriesOptions = async () => {
		try {
			const response = await fetch(
				"/api/event-series?mine=true&limit=100",
			);
			if (!response.ok) {
				throw new Error("获取系列活动失败");
			}

			const data = await response.json();
			const seriesList = data?.data?.series ?? [];
			setEventSeriesOptions(
				seriesList.map((series: any) => ({
					id: series.id,
					title: series.title,
					slug: series.slug,
					organizationId: series.organizationId,
					organizerId: series.organizerId,
					isActive: series.isActive,
				})),
			);
		} catch (error) {
			console.error("Error fetching event series options:", error);
			toast.error("获取系列活动失败");
		} finally {
			setEventSeriesLoading(false);
		}
	};

	useEffect(() => {
		// fetchUserOrganizations(); // 不再需要，TanStack Query 自动处理
		fetchVolunteerRoles();
		fetchCopySources();
		fetchEventSeriesOptions();
	}, []);

	const handleCopySourceSelect = async (source: CopySourceSummary) => {
		setCopySourceLoadingId(source.id);
		try {
			const response = await fetch(
				`/api/events/copy-sources/${source.id}`,
			);
			if (!response.ok) {
				const error = await response.json();
				throw new Error(error.error || "获取历史活动失败");
			}
			const data = await response.json();
			if (!data.data) {
				throw new Error("未能获取活动数据");
			}
			setSelectedSourceEvent(data.data);
			setShowSourcePicker(false);
		} catch (error) {
			console.error("Error fetching copy source:", error);
			toast.error(
				error instanceof Error ? error.message : "获取历史活动失败",
			);
		} finally {
			setCopySourceLoadingId(null);
		}
	};

	const handleSubmit = async (
		data: any,
		status: "DRAFT" | "PUBLISHED" = "PUBLISHED",
	) => {
		setIsLoading(true);
		try {
			const submitData = {
				...data,
				status,
				// 2026-11-26 用户裁决：未选封面时自动分配站内模板图——原先落库为空，
				// 前端只能渲染单字渐变封面，观感差。按活动类型从模板库随机取一张
				// （9 张均已站内托管，零外链依赖）
				coverImage:
					data.coverImage?.trim() || getRandomTemplate(data.type).url,
			};

			const response = await fetch("/api/events", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(submitData),
			});

			if (!response.ok) {
				const error = await response.json();
				console.error("Server error response:", error);

				// Handle content moderation errors with field-specific messaging
				if (
					error.details &&
					typeof error.details === "object" &&
					!Array.isArray(error.details)
				) {
					const fieldErrors = Object.entries(error.details)
						.map(([field, message]) => {
							const fieldName =
								field === "richContent"
									? "活动详情"
									: field === "title"
										? "活动标题"
										: field === "shortDescription"
											? "简短描述"
											: field;
							return `${fieldName}: ${message}`;
						})
						.join("\n");
					throw new Error(`${error.error}\n${fieldErrors}`);
				}

				// Show detailed validation errors if available
				if (error.details && Array.isArray(error.details)) {
					const validationErrors = error.details
						.map(
							(detail: any) =>
								`${detail.path?.join(".") || "字段"}: ${detail.message}`,
						)
						.join("\n");
					throw new Error(`验证失败:\n${validationErrors}`);
				}

				throw new Error(
					error.error || `Server returned ${response.status}`,
				);
			}

			const result = await response.json();
			// T-EV2-04: 创建成功后立即失效活动列表/详情等缓存，
			// 避免返回列表页时 staleTime 窗口内仍展示不含新活动的旧数据
			cacheInvalidation.onEventUpdate(
				queryClient,
				result.data.shortId || result.data.id,
			);
			const actionText = status === "DRAFT" ? "保存为草稿" : "发布";
			// HH-ITER-R2-B2：保存草稿 toast 补「去草稿箱」action（逐字对齐
			// edit-client 范式），形成「存草稿必见草稿箱」闭环；跳转目标与
			// 下方 router.push 同路径（DRAFT 落草稿箱）
			if (status === "DRAFT") {
				toast.success("草稿已暂存，可在草稿箱继续编辑", {
					action: {
						label: "去草稿箱",
						onClick: () => router.push("/events/drafts"),
					},
				});
			} else {
				toast.success(`活动${actionText}成功！`);
			}
			// HH-ITER-R1-A3：保存草稿落地草稿箱（可继续编辑/发布/删除）；
			// 发布路径维持跳活动管理页
			router.push(
				status === "DRAFT"
					? "/events/drafts"
					: `/events/${result.data.shortId || result.data.id}/manage`,
			);
		} catch (error) {
			console.error("Error creating event:", error);
			console.error("Error details:", JSON.stringify(error, null, 2));

			let errorMessage = "创建活动失败";

			if (error instanceof TypeError) {
				// EVT-CREATE-R1：fetch 网络层失败（TypeError: Failed to fetch /
				// NetworkError when attempted to fetch / Load failed）原样透出
				// 是用户看不懂的英文——翻译成可行动的提示；此时活动可能已落库
				// （超时被网关掐断的场景），引导用户先去活动管理页确认避免重复创建
				errorMessage =
					"网络连接失败，请检查网络后重试。若反复出现，请先到「活动管理」确认活动是否已创建成功，避免重复创建。";
			} else if (error instanceof Error) {
				errorMessage = error.message;
			} else if (typeof error === "object" && error !== null) {
				errorMessage = JSON.stringify(error);
			}

			toast.error(errorMessage);
		} finally {
			setIsLoading(false);
		}
	};

	if (
		organizationsLoading ||
		volunteerRolesLoading ||
		copySourcesLoading ||
		eventSeriesLoading
	) {
		return (
			<div className={HH_CANVAS}>
				{/* HH-ITER-R4-C3：加载态同属主流程，页头与标题行同样常驻草稿箱入口 */}
				<MobilePageHeader title="创建活动" rightAction={draftsChip} />
				<div className={HH_PAGE_SHELL}>
					<div className="mx-auto max-w-4xl">
						<div className="mb-8">
							<div className="flex items-center justify-between gap-3">
								<h1 className={HH_PAGE_TITLE}>创建活动</h1>
								{/* 桌面独占：移动端入口走上方 MobilePageHeader
									rightAction（lg:hidden），避免 <lg 出现双 chip */}
								<div className="hidden lg:block">
									{draftsChip}
								</div>
							</div>
							<p className={HH_PAGE_SUB}>正在加载相关信息...</p>
						</div>
					</div>
				</div>
			</div>
		);
	}

	return (
		<div className={HH_CANVAS}>
			{/* HH-ITER-R4-C3：移动端页头右侧草稿箱入口（模板选择步/表单步共用本分支） */}
			<MobilePageHeader title="创建活动" rightAction={draftsChip} />
			<div className={HH_PAGE_SHELL}>
				<div className="mx-auto max-w-6xl">
					<div className="mb-8">
						<div className="mb-2 hidden items-center gap-2 lg:flex">
							<Button
								variant="ghost"
								size="sm"
								className={cn(HH_BTN_GHOST, HH_BTN_SM)}
								asChild
							>
								<Link href="/events">
									<ArrowLeftIcon className="w-4 h-4 mr-1" />
									返回活动列表
								</Link>
							</Button>
						</div>
						{/* HH-ITER-R4-C3：桌面标题行右侧草稿箱入口（模板选择步/表单步共用） */}
						<div className="flex items-center justify-between gap-3">
							<h1 className={HH_PAGE_TITLE}>创建活动</h1>
							{/* 桌面独占：移动端入口走 MobilePageHeader rightAction
								（lg:hidden），避免 <lg 出现双 chip */}
							<div className="hidden lg:block">{draftsChip}</div>
						</div>
						<p className={HH_PAGE_SUB}>
							从历史活动快速复刻或从空白开始
						</p>
					</div>

					{/* 活动来源选择区域 */}
					{showSourcePicker && (
						<div className="mb-8 space-y-8">
							{/* 1. 自定义活动创建 */}
							<div>
								<h2 className={cn("mb-4", HH_SEC_TITLE)}>
									创建自定义活动
								</h2>
								<Card
									className={cn(
										HH_CARD_DASHED,
										HH_CARD_INTERACTIVE,
										"border-2 hover:border-hh-orange md:py-8",
									)}
								>
									<CardContent className="p-4 md:p-6">
										<div
											className="flex flex-col gap-4 text-left md:flex-row md:items-center md:justify-between"
											onClick={() => {
												setSelectedSourceEvent(null);
												setShowSourcePicker(false);
											}}
											onKeyDown={(event) => {
												if (
													event.key === "Enter" ||
													event.key === " "
												) {
													event.preventDefault();
													setSelectedSourceEvent(
														null,
													);
													setShowSourcePicker(false);
												}
											}}
											tabIndex={0}
											role="button"
										>
											<div className="flex items-center gap-3 md:gap-4">
												<div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange-d md:size-12">
													<PlusIcon className="w-5 h-5 md:w-6 md:h-6" />
												</div>
												<div className="flex-1">
													<h3 className={HH_H3}>
														从空白开始
													</h3>
													<p className="text-sm leading-[1.6] text-hh-muted">
														创建全新的自定义活动，完全按照您的需求设计
													</p>
												</div>
											</div>
											<Button
												className={cn(
													HH_BTN_PRIMARY,
													"h-[46px] w-full md:w-auto",
												)}
											>
												创建活动
											</Button>
										</div>
									</CardContent>
								</Card>
							</div>

							{/* 2. 历史活动 */}
							<div>
								<h2
									className={cn(
										"mb-4 flex items-center gap-2",
										HH_SEC_TITLE,
									)}
								>
									<ClockIcon className="w-5 h-5 text-hh-muted" />
									历史活动
								</h2>
								<p className="mb-4 text-sm leading-[1.6] text-hh-muted">
									选择一个历史活动快速复刻，公开信息会自动带入（主办方联系方式不会复制）。
								</p>
								{copySources.length > 0 ? (
									<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
										{copySources.map((source) => {
											const isCopying =
												copySourceLoadingId ===
												source.id;
											return (
												<Card
													key={source.id}
													className={cn(
														HH_CARD_FLUSH,
														HH_CARD_INTERACTIVE,
														isCopying &&
															"pointer-events-none opacity-60",
													)}
													onClick={() =>
														handleCopySourceSelect(
															source,
														)
													}
												>
													<CardContent className="p-4">
														<div className="flex items-start gap-3">
															{source.coverImage ? (
																<div className="size-14 shrink-0 overflow-hidden rounded-[12px] bg-hh-fill">
																	{/* EV-4：历史活动 coverImage 若是 404 的 COS 模板图，降级花火渐变 */}
																	<GradientCover
																		id={
																			source.id
																		}
																		title={
																			source.title
																		}
																		coverImage={
																			source.coverImage
																		}
																		variant="thumb"
																		alt={
																			source.title
																		}
																	/>
																</div>
															) : (
																<div className="flex size-14 shrink-0 items-center justify-center rounded-[12px] bg-hh-fill text-xs text-hh-muted">
																	无封面
																</div>
															)}
															<div className="min-w-0 flex-1">
																<div className="flex items-start justify-between gap-2">
																	<h3
																		className={cn(
																			"line-clamp-1",
																			HH_H3,
																		)}
																	>
																		{
																			source.title
																		}
																	</h3>
																	<Badge
																		variant="outline"
																		className={
																			HH_TAG_MUTED
																		}
																	>
																		{
																			eventTypeLabels[
																				source
																					.type
																			]
																		}
																	</Badge>
																</div>
																<p className="mt-1 line-clamp-2 text-[13px] leading-[1.6] text-hh-muted">
																	{source.shortDescription ||
																		"暂无简介"}
																</p>
																<div className="mt-2 flex items-center justify-between text-xs text-hh-muted">
																	<span>
																		结束于{" "}
																		{formatEventDate(
																			source.endTime,
																		)}
																	</span>
																	<span>
																		{getCopySourceHost(
																			source,
																		)}
																	</span>
																</div>
																{isCopying && (
																	<div className="mt-2 text-xs text-hh-muted">
																		正在加载活动信息...
																	</div>
																)}
															</div>
														</div>
													</CardContent>
												</Card>
											);
										})}
									</div>
								) : (
									<Card className={HH_CARD_DASHED}>
										<CardContent className="text-sm leading-[1.6] text-hh-muted">
											暂无可复制的历史活动
										</CardContent>
									</Card>
								)}
							</div>
						</div>
					)}

					{/* 活动创建表单 */}
					{!showSourcePicker && (
						<div>
							{selectedSourceEvent && (
								<div className={cn("mb-6", HH_NOTICE)}>
									<div className="flex w-full items-center justify-between gap-3">
										<div className="min-w-0">
											<h3 className="font-semibold text-hh-orange-d">
												基于历史活动复刻：
												{selectedSourceEvent.title}
											</h3>
											<p className="mt-1 text-[13px] text-hh-orange-d">
												已自动带入公开信息，主办方联系方式需重新填写
											</p>
										</div>
										<Button
											variant="ghost"
											size="sm"
											className={cn(
												HH_BTN_GHOST,
												HH_BTN_SM,
												"shrink-0",
											)}
											onClick={() => {
												setSelectedSourceEvent(null);
												setShowSourcePicker(true);
											}}
										>
											重新选择历史活动
										</Button>
									</div>
								</div>
							)}

							<EventCreateForm
								organizations={organizations}
								eventSeriesOptions={eventSeriesOptions}
								volunteerRoles={volunteerRoles}
								onSubmit={handleSubmit}
								isLoading={isLoading}
								sourceEvent={selectedSourceEvent}
								user={user ? { email: user.email } : undefined}
								onRefreshOrganizations={
									refetchUserOrganizations
								}
							/>
						</div>
					)}
				</div>
			</div>
		</div>
	);
}
