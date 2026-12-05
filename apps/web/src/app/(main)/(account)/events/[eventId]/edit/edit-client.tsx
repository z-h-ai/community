"use client";

import {
	HH_BTN,
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_DANGER,
	HH_BTN_SM,
	HH_CANVAS,
	HH_CARD,
	HH_DANGER_TEXT,
	HH_H3,
	HH_PAGE_SHELL,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_TAG,
	hhStatusTagClass,
} from "@/modules/account/events/components/huahuo-events";

import type { SubmissionFormConfig } from "@/features/event-submissions/types";
import { isEventSubmissionsEnabled } from "@/features/event-submissions/utils/is-event-submissions-enabled";
import { EventCreateForm } from "@/modules/account/events/components/EventCreateForm";
import type {
	EventFormData,
	EventSeriesOption,
} from "@/modules/account/events/components/types";
import { formatForDatetimeLocal } from "@/modules/account/events/utils/date-utils";
import { normalizeSubmissionFormConfig } from "@/modules/account/events/utils/submission-form";
import { extractErrorMessage as extractTemplateErrorMessage } from "@/modules/account/events/utils/template-helpers";
import { useUserOrganizations } from "@/modules/account/organizations/hooks/use-user-organizations";
import { MobilePageHeader } from "@/modules/public/shared/components/MobilePageHeader";
import { cacheInvalidation } from "@community/lib-client/cache-config";
import { resolveRegistrationFieldConfig } from "@community/lib-shared/events/registration-fields";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import { Card, CardContent } from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
	DialogTrigger,
} from "@community/ui/ui/dialog";
import { Skeleton } from "@community/ui/ui/skeleton";
import {
	FlagIcon,
	PlayIcon,
	StopIcon,
	TrashIcon,
} from "@heroicons/react/24/outline";
import { useSession } from "@shared/auth/hooks/use-session";
import { useConfirmationAlert } from "@shared/components/ConfirmationAlertProvider";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface Event {
	id: string;
	title: string;
	richContent: string;
	shortDescription?: string | null;
	contentImages?: string[];
	type: string;
	status: string;
	startTime: string;
	endTime: string;
	isOnline: boolean;
	address?: string;
	organizationId?: string;
	seriesId?: string | null;
	onlineUrl?: string;
	externalUrl?: string;
	isExternalEvent: boolean;
	maxAttendees?: number;
	registrationDeadline?: string;
	requireApproval: boolean;
	requireProjectSubmission?: boolean; // 作品关联设置
	submissionsEnabled?: boolean | null; // 活动插件：作品提交
	askDigitalCardConsent?: boolean; // 数字名片公开确认
	registrationSuccessInfo?: string;
	registrationSuccessImage?: string;
	registrationPendingInfo?: string;
	registrationPendingImage?: string;
	coverImage?: string;
	tags?: string[] | null;
	// Hackathon 配置
	hackathonConfig?: {
		settings?: {
			maxTeamSize: number;
			allowSolo: boolean;
		};
		voting?: {
			allowPublicVoting: boolean;
			enableJudgeVoting: boolean;
			judgeWeight: number;
			publicWeight: number;
			publicVotingScope: "ALL" | "REGISTERED" | "PARTICIPANTS";
			publicVotingMode?: "FIXED_QUOTA" | "PER_PROJECT_LIKE";
			publicVoteQuota?: number;
		};
	};
	// 作品提交表单配置
	submissionFormConfig?: SubmissionFormConfig | null;
	volunteerContactInfo?: string;
	volunteerWechatQrCode?: string;
	organizerContact?: string;
	// 接口数据异常时列表字段可能缺失，按可空处理
	questions?: Array<{
		id: string;
		question: string;
		description?: string;
		type: "TEXT" | "TEXTAREA" | "SELECT" | "CHECKBOX" | "RADIO";
		required: boolean;
		options: string[];
		order: number;
	}> | null;
	ticketTypes?: Array<{
		id: string;
		name: string;
		description?: string;
		price?: number;
		maxQuantity?: number;
		isActive: boolean;
		sortOrder: number;
	}>;
	volunteerRoles?: Array<{
		id: string;
		recruitCount: number;
		requireApproval?: boolean;
		description?: string;
		volunteerRole?: {
			id: string;
			name: string;
			description: string;
			cpPoints: number;
		} | null;
	}>;
	organizer: {
		id: string;
		name: string;
		image?: string;
		username?: string;
	};
	organization?: {
		id: string;
		name: string;
		slug: string;
		logo?: string;
	};
	registrationFieldConfig?: any;
}

interface Organization {
	id: string;
	name: string;
	slug: string;
	logo?: string;
}

export default function EventEditPage() {
	const t = useTranslations("events.manage.editPage");
	const actionsT = useTranslations("events.manage.actions");
	const { user } = useSession();
	const {
		organizations,
		isLoading: organizationsLoading,
		refetchUserOrganizations,
	} = useUserOrganizations();
	const params = useParams();
	const router = useRouter();
	const queryClient = useQueryClient();
	const eventId = params.eventId as string;

	const [event, setEvent] = useState<Event | null>(null);
	const [volunteerRoles, setVolunteerRoles] = useState<any[]>([]);
	const [eventSeriesOptions, setEventSeriesOptions] = useState<
		EventSeriesOption[]
	>([]);
	const [loading, setLoading] = useState(true);
	const [eventSeriesLoading, setEventSeriesLoading] = useState(true);
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [isDeleting, setIsDeleting] = useState(false);

	const fetchEvent = async () => {
		try {
			const response = await fetch(`/api/events/${eventId}`);
			if (response.ok) {
				const data = await response.json();
				setEvent(data.data);
			} else {
				toast.error(actionsT("fetchError"));
				router.push("/events");
			}
		} catch (error) {
			console.error("Error fetching event:", error);
			toast.error(actionsT("fetchError"));
		}
	};

	const fetchOrganizations = async () => {
		// 使用 TanStack Query hook，不再需要手动 fetch
		// organizations 数据由 useUserOrganizations hook 自动管理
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
			console.error("Error fetching event series:", error);
			toast.error("获取系列活动失败");
		} finally {
			setEventSeriesLoading(false);
		}
	};

	// 草稿横幅快速发布：仅置状态（status-only PUT），不携带表单字段；
	// 未保存的表单修改仍需主提交「更新活动」写入
	const [isBannerPublishing, setIsBannerPublishing] = useState(false);
	const handleBannerPublish = async () => {
		if (isBannerPublishing) return;
		setIsBannerPublishing(true);
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status: "PUBLISHED" }),
			});
			if (!response.ok) {
				const error = await response.json().catch(() => null);
				throw new Error(error?.error || `HTTP ${response.status}`);
			}
			toast.success("活动已发布");
			setEvent((prev) =>
				prev ? { ...prev, status: "PUBLISHED" } : prev,
			);
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "发布失败，请重试",
			);
		} finally {
			setIsBannerPublishing(false);
		}
	};

	// DEF-EVENTS-006（B2）：生命周期推进——状态只读 PUT，不携带表单字段；
	// 未保存的表单修改不受影响。合法迁移由服务端 PUT 守卫校验（非法 400）。
	const [isLifecycleUpdating, setIsLifecycleUpdating] = useState(false);
	const { confirm: confirmLifecycle } = useConfirmationAlert();
	const handleLifecycleTransition = async (
		nextStatus: "ONGOING" | "COMPLETED" | "CANCELLED",
		successText: string,
	) => {
		if (isLifecycleUpdating) return;
		setIsLifecycleUpdating(true);
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "PUT",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ status: nextStatus }),
			});
			if (!response.ok) {
				const error = await response.json().catch(() => null);
				throw new Error(error?.error || `HTTP ${response.status}`);
			}
			toast.success(successText);
			setEvent((prev) => (prev ? { ...prev, status: nextStatus } : prev));
		} catch (error) {
			toast.error(
				error instanceof Error ? error.message : "操作失败，请重试",
			);
		} finally {
			setIsLifecycleUpdating(false);
		}
	};
	const confirmLifecycleTransition = (
		nextStatus: "ONGOING" | "COMPLETED" | "CANCELLED",
		title: string,
		message: string,
		confirmLabel: string,
		successText: string,
		destructive = false,
	) => {
		confirmLifecycle({
			title,
			message,
			confirmLabel,
			cancelLabel: "取消",
			destructive,
			onConfirm: () => handleLifecycleTransition(nextStatus, successText),
		});
	};

	const handleSubmit = async (
		formData: any,
		// T-EV2-03: 主按钮提交默认沿用已加载活动的当前 status——
		// 编辑草稿仍是草稿、编辑已发布仍是已发布；显式「发布/保存草稿」按钮照旧显式传值
		// DEF-EVENTS-006（B2）：非 DRAFT/PUBLISHED 中间态（REGISTRATION_CLOSED/
		// ONGOING/COMPLETED/CANCELLED）保存时原样保留——编辑页不再把进行中/
		// 已完成活动静默打回 PUBLISHED（服务端迁移守卫会拒该跳变）
		status?: string,
	) => {
		setIsSubmitting(true);

		// T-EV2-03：显式 status（保存草稿/发布）优先，未传时沿用当前活动状态
		const effectiveStatus = status ?? event?.status ?? "PUBLISHED";
		// DEF-EVENTS-031（MAIN 裁决方案①）：仅「保存草稿」显式动作停留编辑页 +
		// toast 暂存成功，不再把只想暂存的组织者带离编辑上下文；主按钮保存/
		// 表单「发布」跳管理台、横幅快速发布停留原页两路径现状保持不动
		const isDraftAction = status === "DRAFT";

		try {
			const dataWithStatus = { ...formData, status: effectiveStatus };

			const response = await fetch(`/api/events/${eventId}`, {
				method: "PUT",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(dataWithStatus),
			});

			if (response.ok) {
				// T-EV2-04: 编辑成功后立即失效活动列表/详情等缓存，
				// 避免返回列表页时 staleTime 窗口内仍展示编辑前的旧内容
				cacheInvalidation.onEventUpdate(queryClient, eventId);
				if (isDraftAction) {
					toast.success("草稿已暂存");
				} else {
					// 非「保存草稿」路径文案维持原口径（含主按钮存 DRAFT 场景）
					const actionText =
						effectiveStatus === "DRAFT" ? "保存为草稿" : "更新";
					toast.success(`活动${actionText}成功！`);
					router.push(`/events/${eventId}/manage`);
				}
			} else {
				const error = await response.json();
				// Handle content moderation errors with more specific messaging
				if (error.details && Array.isArray(error.details)) {
					const detailMessages = error.details
						.map((detail: any) => {
							if (typeof detail === "object" && detail.message) {
								return detail.message;
							}
							return detail;
						})
						.join("; ");
					toast.error(`${error.error}: ${detailMessages}`);
				} else if (error.details && typeof error.details === "object") {
					// Handle field-specific errors from content moderation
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
						.join("; ");
					toast.error(`${error.error} - ${fieldErrors}`);
				} else {
					toast.error(error.error || actionsT("updateError"));
				}
			}
		} catch (error) {
			console.error("Error updating event:", error);
			toast.error(actionsT("updateError"));
		} finally {
			setIsSubmitting(false);
		}
	};

	const handleSaveAsTemplate = async (data: EventFormData) => {
		const templateName = `${data.title} - 模板`;
		const templateDescription = `基于活动"${data.title}"创建的模板`;

		try {
			const response = await fetch(
				`/api/events/${eventId}/save-as-template`,
				{
					method: "POST",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify({
						name: templateName,
						description: templateDescription,
						organizationId:
							data.organizationId === "none"
								? undefined
								: data.organizationId,
					}),
				},
			);

			if (!response.ok) {
				const message = await extractTemplateErrorMessage(
					response,
					"保存模板失败",
				);
				throw new Error(message);
			}

			toast.success("模板保存成功！");
		} catch (error) {
			console.error("Error saving template:", error);
			toast.error(
				error instanceof Error ? error.message : "保存模板失败",
			);
		}
	};

	const handleDelete = async () => {
		setIsDeleting(true);
		try {
			const response = await fetch(`/api/events/${eventId}`, {
				method: "DELETE",
			});

			if (response.ok) {
				toast.success(actionsT("deleteSuccess"));
				router.push("/events");
			} else {
				const error = await response.json();
				toast.error(error.error || actionsT("deleteError"));
			}
		} catch (error) {
			console.error("Error deleting event:", error);
			toast.error(actionsT("deleteError"));
		} finally {
			setIsDeleting(false);
		}
	};

	useEffect(() => {
		const fetchData = async () => {
			setLoading(true);
			await Promise.all([
				fetchEvent(),
				// fetchOrganizations(), // 不再需要，TanStack Query 自动处理
				fetchVolunteerRoles(),
				fetchEventSeriesOptions(),
			]);
			setLoading(false);
		};

		fetchData();
	}, [eventId]);

	if (loading || organizationsLoading || eventSeriesLoading) {
		return (
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<div className="mx-auto max-w-4xl">
						<Skeleton className="mb-2 h-8 w-1/3 rounded-full bg-hh-fill" />
						<Skeleton className="mb-8 h-4 w-2/3 rounded-full bg-hh-fill" />
						<div className="space-y-6">
							{[...Array(4)].map((_, i) => (
								<Card key={i} className={HH_CARD}>
									<CardContent>
										<Skeleton className="mb-4 h-6 w-1/2 rounded-full bg-hh-fill" />
										<div className="space-y-3">
											<Skeleton className="h-11 w-full rounded-[14px] bg-hh-fill" />
											<Skeleton className="h-24 w-full rounded-[14px] bg-hh-fill" />
											<div className="grid grid-cols-2 gap-4">
												<Skeleton className="h-11 w-full rounded-[14px] bg-hh-fill" />
												<Skeleton className="h-11 w-full rounded-[14px] bg-hh-fill" />
											</div>
										</div>
									</CardContent>
								</Card>
							))}
						</div>
					</div>
				</div>
			</div>
		);
	}

	if (!event) {
		return (
			<div className={HH_CANVAS}>
				<div className={HH_PAGE_SHELL}>
					<div className="mx-auto max-w-4xl text-center">
						<h1 className={cn("mb-4", HH_PAGE_TITLE)}>
							活动不存在
						</h1>
						<Button
							asChild
							className={cn(HH_BTN_PRIMARY, "mx-auto")}
						>
							<Link href="/events">返回我的活动</Link>
						</Button>
					</div>
				</div>
			</div>
		);
	}

	// Helper function to convert UTC date to local datetime-local format
	const formatDateForInput = (dateString: string) => {
		const date = new Date(dateString);
		// Use formatForDatetimeLocal to get the local time string (YYYY-MM-DDTHH:mm)
		// instead of toISOString() which returns UTC time
		return formatForDatetimeLocal(date);
	};

	// Transform event data for the form
	const locationValue = event.isExternalEvent
		? event.address || ""
		: event.isOnline && event.onlineUrl
			? event.onlineUrl
			: event.address || "";

	const organizationIdValue = event.organizationId ?? "none";
	const seriesIdValue = event.seriesId ?? "none";
	const normalizedSubmissionFormConfig = normalizeSubmissionFormConfig(
		event.submissionFormConfig ?? null,
	);

	const formDefaultValues = {
		title: event.title,
		richContent: event.richContent || "",
		shortDescription: event.shortDescription || "",
		contentImages: event.contentImages || [], // Use actual data if available, otherwise empty array
		type: event.type as any,
		startTime: formatDateForInput(event.startTime),
		endTime: formatDateForInput(event.endTime),
		// Convert old fields to new simplified location field
		location: locationValue,
		organizationId: organizationIdValue,
		seriesId: seriesIdValue,
		isExternalEvent: event.isExternalEvent,
		externalUrl: event.externalUrl || "",
		maxAttendees: event.maxAttendees?.toString() || "",
		registrationDeadline: event.registrationDeadline
			? formatDateForInput(event.registrationDeadline)
			: "",
		requireApproval: event.requireApproval,
		requireProjectSubmission: event.requireProjectSubmission || false, // 作品关联设置
		submissionsEnabled: isEventSubmissionsEnabled(event as any), // 活动插件：作品提交（黑客松默认开启）
		askDigitalCardConsent: event.askDigitalCardConsent || false, // 数字名片公开确认
		registrationSuccessInfo: event.registrationSuccessInfo || "",
		registrationSuccessImage: event.registrationSuccessImage || "",
		registrationPendingInfo: event.registrationPendingInfo || "",
		registrationPendingImage: event.registrationPendingImage || "",
		// 历史活动可能存有不完整的字段配置，补齐后再交给表单
		registrationFieldConfig: resolveRegistrationFieldConfig(
			event.registrationFieldConfig,
		),
		coverImage: event.coverImage || "", // Pass the actual cover image URL
		tags: event.tags ?? [],
		questions: (event.questions ?? []).map((q, index) => ({
			id: q.id,
			question: q.question,
			description: q.description || "",
			type: q.type,
			required: q.required,
			options: q.options || [],
			order: q.order ?? index,
		})),
		ticketTypes: (event.ticketTypes || []).map((t) => ({
			name: t.name,
			description: t.description || "",
			price: t.price || 0,
			quantity: t.maxQuantity || 100,
		})),
		volunteerRoles: (event.volunteerRoles || []).map((vr) => ({
			volunteerRoleId: vr.volunteerRole?.id ?? "",
			recruitCount: vr.recruitCount,
			description: vr.description || "",
			requireApproval: vr.requireApproval ?? true,
		})),
		volunteerContactInfo: event.volunteerContactInfo || "",
		volunteerWechatQrCode: event.volunteerWechatQrCode || "",
		organizerContact: event.organizerContact || "",
		// Hackathon 字段
		hackathonConfig: {
			...(event.hackathonConfig ?? {}),
			settings: {
				maxTeamSize: event.hackathonConfig?.settings?.maxTeamSize ?? 5,
				allowSolo: event.hackathonConfig?.settings?.allowSolo ?? true,
			},
			voting: {
				allowPublicVoting:
					event.hackathonConfig?.voting?.allowPublicVoting ?? true,
				enableJudgeVoting:
					event.hackathonConfig?.voting?.enableJudgeVoting ?? false,
				judgeWeight: event.hackathonConfig?.voting?.judgeWeight ?? 0,
				publicWeight: event.hackathonConfig?.voting?.publicWeight ?? 1,
				publicVotingScope:
					event.hackathonConfig?.voting?.publicVotingScope ??
					("PARTICIPANTS" as const),
				publicVotingMode:
					event.hackathonConfig?.voting?.publicVotingMode ??
					("FIXED_QUOTA" as const),
				publicVoteQuota:
					event.hackathonConfig?.voting?.publicVoteQuota ?? 3,
			},
		},
		// 作品提交表单配置
		submissionFormConfig: normalizedSubmissionFormConfig,
	};

	return (
		<div className={HH_CANVAS}>
			<MobilePageHeader
				title={t("editEvent")}
				onBack={() => router.push(`/events/${eventId}/manage`)}
				rightAction={
					<div className="flex items-center gap-1.5">
						<Badge
							variant="outline"
							className={cn(
								HH_TAG,
								hhStatusTagClass(event.status),
							)}
						>
							{event.status}
						</Badge>
						<Button
							variant="outline"
							size="sm"
							className={cn(HH_BTN_GHOST, HH_BTN_SM, "h-7")}
							asChild
						>
							<Link href={`/events/${event.id}`}>
								{t("viewPublicPage")}
							</Link>
						</Button>
					</div>
				}
			/>
			<div className={HH_PAGE_SHELL}>
				{/* DARK-RESPONSIVE-R1 T2：放开页级 max-w-4xl 窄条，填满 1040 壳与 create 页口径一致 */}
				<div className="w-full">
					{/* Header */}
					<div className="mb-8 flex items-start justify-between">
						<div>
							<h1 className={HH_PAGE_TITLE}>{t("editEvent")}</h1>
							<p className={HH_PAGE_SUB}>
								{t("updateDescription")}
							</p>
						</div>
					</div>

					{/* Event Status Banner */}
					{event.status !== "PUBLISHED" && (
						<Card className="mb-6 rounded-[14px] border-hh-warn-bg bg-hh-warn-bg p-0 shadow-none">
							<CardContent className="px-4 py-3">
								<div className="flex items-center gap-2 text-hh-warn-text">
									<span className="text-[13px] font-semibold">
										{t("eventNotVisible", {
											status: event.status.toLowerCase(),
										})}
									</span>
									{event.status === "DRAFT" && (
										<Button
											size="sm"
											className={cn(
												HH_BTN_PRIMARY,
												HH_BTN_SM,
												"ml-auto",
											)}
											disabled={isBannerPublishing}
											onClick={handleBannerPublish}
										>
											{isBannerPublishing
												? "发布中..."
												: t("publishEvent")}
										</Button>
									)}
								</div>
							</CardContent>
						</Card>
					)}

					{/* DEF-EVENTS-006（B2）：生命周期推进条（开始/结束/取消，带确认；
				    状态只读 PUT 不携带表单字段，未保存的表单修改不受影响） */}
					{(event.status === "PUBLISHED" ||
						event.status === "REGISTRATION_CLOSED" ||
						event.status === "ONGOING") && (
						<Card
							className={cn(HH_CARD, "mb-6 border-hh-line p-0")}
						>
							<CardContent className="flex flex-wrap items-center gap-2 px-4 py-3">
								<span className="text-[13px] font-semibold text-hh-muted">
									生命周期推进
								</span>
								<div className="ml-auto flex flex-wrap gap-2">
									{(event.status === "PUBLISHED" ||
										event.status ===
											"REGISTRATION_CLOSED") && (
										<Button
											size="sm"
											variant="outline"
											className={cn(
												HH_BTN_GHOST,
												HH_BTN_SM,
											)}
											disabled={isLifecycleUpdating}
											onClick={() =>
												confirmLifecycleTransition(
													"ONGOING",
													"确认开始活动",
													`您确定要将活动"${event.title}"标记为进行中吗？`,
													"开始活动",
													"活动已开始",
												)
											}
										>
											<PlayIcon className="mr-1 h-4 w-4" />
											开始活动
										</Button>
									)}
									{event.status === "ONGOING" && (
										<Button
											size="sm"
											variant="outline"
											className={cn(
												HH_BTN_GHOST,
												HH_BTN_SM,
											)}
											disabled={isLifecycleUpdating}
											onClick={() =>
												confirmLifecycleTransition(
													"COMPLETED",
													"确认结束活动",
													`您确定要结束活动"${event.title}"吗？结束后活动进入已完成状态，不再可推进。`,
													"结束活动",
													"活动已结束",
												)
											}
										>
											<FlagIcon className="mr-1 h-4 w-4" />
											结束活动
										</Button>
									)}
									<Button
										size="sm"
										variant="destructive"
										className={cn(
											HH_BTN,
											HH_BTN_DANGER,
											HH_BTN_SM,
										)}
										disabled={isLifecycleUpdating}
										onClick={() =>
											confirmLifecycleTransition(
												"CANCELLED",
												"确认取消活动",
												`您确定要取消活动"${event.title}"吗？已报名用户将收到取消通知，此操作不可撤消。`,
												"取消活动",
												"活动已取消",
												true,
											)
										}
									>
										<StopIcon className="mr-1 h-4 w-4" />
										取消活动
									</Button>
								</div>
							</CardContent>
						</Card>
					)}

					{/* Edit Form */}
					<EventCreateForm
						organizations={organizations}
						eventSeriesOptions={eventSeriesOptions}
						volunteerRoles={volunteerRoles}
						onSubmit={handleSubmit}
						onSaveAsTemplate={handleSaveAsTemplate}
						isLoading={isSubmitting}
						defaultValues={formDefaultValues}
						isEdit={true}
						user={user || undefined}
						onRefreshOrganizations={refetchUserOrganizations}
					/>

					{/* Delete Event Section */}
					<Card className={cn(HH_CARD, "mt-8 border-hh-orange/25")}>
						<CardContent>
							<div className="flex flex-wrap items-center justify-between gap-4">
								<div>
									<h3 className={cn(HH_H3, HH_DANGER_TEXT)}>
										删除活动
									</h3>
									<p className="mt-1 text-sm leading-[1.6] text-hh-muted">
										此操作无法撤销。活动和所有相关数据将被永久删除。
									</p>
								</div>
								<Dialog>
									<DialogTrigger asChild>
										<Button
											variant="outline"
											size="sm"
											className={cn(
												HH_BTN_GHOST,
												HH_BTN_SM,
												HH_DANGER_TEXT,
											)}
										>
											<TrashIcon className="w-4 h-4 mr-2" />
											删除活动
										</Button>
									</DialogTrigger>
									<DialogContent className="rounded-[24px] border-hh-line bg-hh-surface p-[30px] shadow-hh-lg">
										<DialogHeader>
											<DialogTitle
												className={cn(
													HH_H3,
													"text-hh-ink",
												)}
											>
												确认删除活动
											</DialogTitle>
											<DialogDescription className="text-[13px] leading-[1.6] text-hh-muted">
												您确定要删除活动 "{event.title}"
												吗？此操作无法撤销，所有注册信息和活动数据都将被永久删除。
											</DialogDescription>
										</DialogHeader>
										<DialogFooter>
											<Button
												variant="outline"
												className={HH_BTN_GHOST}
											>
												取消
											</Button>
											<Button
												variant="destructive"
												className={cn(
													HH_BTN_GHOST,
													HH_DANGER_TEXT,
												)}
												onClick={handleDelete}
												disabled={isDeleting}
											>
												{isDeleting
													? "删除中..."
													: "确认删除"}
											</Button>
										</DialogFooter>
									</DialogContent>
								</Dialog>
							</div>
						</CardContent>
					</Card>
				</div>
			</div>
		</div>
	);
}
