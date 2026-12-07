"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { AlertTriangle, CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { MAX_TEAM_MEMBERS } from "@/features/event-submissions/constants";
import {
	useCreateSubmission,
	useUpdateSubmission,
} from "@/features/event-submissions/hooks";
import { resolvePageSnapshotPayload } from "@/features/event-submissions/page-snapshot-utils";
import { submissionFormSchema } from "@/features/event-submissions/schema";
import type {
	EventSubmission,
	SubmissionFormConfig,
	SubmissionFormValues,
	SubmissionPageSnapshot,
	UserSearchResult,
} from "@/features/event-submissions/types";
import { getTeamMemberCap } from "@/features/event-submissions/utils/team-join-policy";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import { useSession } from "@/modules/account/auth/hooks/use-session";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_BODY,
	HH_CARD_HEAD,
	HH_FIELD_ERROR,
	HH_FIELD_HELP,
	HH_FIELD_LABEL,
	HH_H3,
	HH_PAGE_SUB,
} from "@/modules/account/events/components/huahuo-events";
import { useSubmissionDraft } from "@/modules/account/events/hooks/useSubmissionDraft";
import { resolveWorkAuthorizationAgreementMarkdown } from "@community/lib-shared/events/event-work-agreements";
import { cn } from "@community/lib-shared/utils";
import { Alert, AlertDescription, AlertTitle } from "@community/ui/ui/alert";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	Dialog,
	DialogContent,
	DialogHeader,
	DialogTitle,
} from "@community/ui/ui/dialog";
import {
	Form,
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { RadioGroup, RadioGroupItem } from "@community/ui/ui/radio-group";
import { TiptapRichEditor } from "@community/ui/ui/tiptap-rich-editor";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
	type AttachmentChange,
	type AttachmentDraft,
	AttachmentUploader,
} from "./AttachmentUploader";
import { DynamicFormField } from "./DynamicFormField";
import { PageSnapshotField } from "./PageSnapshotField";
import { TeamSection } from "./TeamSection";
import {
	HH_INPUT,
	HH_NOTICE_WARN,
	HH_RADIO_ITEM,
	HH_REQUIRED_STAR,
} from "./huahuo-submissions";

interface EventSubmissionFormProps {
	eventId: string;
	eventTitle: string;
	initialData?: EventSubmission;
	mode?: "create" | "edit";
	submissionFormConfig?: SubmissionFormConfig | null;
	/**
	 * 队伍容量（总人数，含队长），由页面按活动配置算出
	 * （resolveTeamMaxSize(event.hackathonConfig)）。缺省 MAX_TEAM_MEMBERS。
	 */
	maxTeamSize?: number;
	/**
	 * HH-ITER-R1-A5：管理员代提交目标用户（/submissions/new?userId= 态）。
	 * 提供时提交 payload 透传 userId；onBehalfUserName 供页面标题用。
	 */
	onBehalfUserId?: string;
	onBehalfUserName?: string;
}

interface SubmissionDraftPayload extends Record<string, unknown> {
	formValues: SubmissionFormValues;
	leader: UserSearchResult | null;
	members: UserSearchResult[];
	attachments: AttachmentDraft[];
}

/** 值表 §11.3 长表单推导：每步/每区块一张 .card，标题行 + 字段区 */
// DARK-R1-19：390 窄幅卡头标题被副标题挤压折行（「授权说/明」），允许换行让副标题整行落下
const COMPACT_CARD_HEADER = cn(HH_CARD_HEAD, "flex-wrap gap-x-3 gap-y-1 py-4");
const COMPACT_CARD_CONTENT = cn(HH_CARD_BODY, "space-y-[18px]");

/**
 * DARK-R1-19/20 富文本工具栏暗色适配（页侧遮罩，不改共享组件）：
 * 工具栏本体在共享组件 packages/ui/src/ui/tiptap-rich-editor.tsx
 * （bg-gray-50/50 浅底、bg-gray-300 分隔线、bg-blue-100 激活态，均无 dark
 * 配套，暗色下呈 #8B8B8A 灰带割裂）。本域对 packages/ui 无写权，已登记跨域
 * 移交由 SHELL 治本；此处仅在消费侧用结构选择器做 dark 遮罩：
 * - 工具栏（编辑器根下首个 border-b 行）：暗色换 --hh-fill 底 + --hh-line 边
 * - 分隔线（工具栏内直接子 div）：暗色换 --hh-line
 * - 激活态按钮（bg-blue-100/text-blue-700）：暗色换 orange-soft/orange-d
 * 亮色零改动；SHELL 治本后此遮罩可整体删除。
 */
const RICH_EDITOR_DARK_FIX = cn(
	"dark:[&>div>div:first-child]:border-hh-line",
	"dark:[&>div>div:first-child]:bg-hh-fill",
	"dark:[&>div>div:first-child>div]:bg-hh-line",
	"dark:[&_button.bg-blue-100]:bg-hh-orange-soft",
	"dark:[&_button.bg-blue-100]:text-hh-orange-d",
);

export function EventSubmissionForm({
	eventId,
	eventTitle,
	initialData,
	mode = "create",
	submissionFormConfig,
	maxTeamSize = MAX_TEAM_MEMBERS,
	onBehalfUserId,
	onBehalfUserName,
}: EventSubmissionFormProps) {
	const router = useRouter();
	const { user } = useSession();
	const baseFields = submissionFormConfig?.baseFields;
	const taglineEnabled = baseFields?.tagline?.enabled ?? true;
	const taglineRequired = baseFields?.tagline?.required ?? false;
	const taglineLabel = baseFields?.tagline?.label ?? "一句话介绍";
	const taglineDescription = baseFields?.tagline?.description;
	const taglinePlaceholder =
		baseFields?.tagline?.placeholder ?? "用一句话概括你的作品...";

	const demoUrlEnabled = baseFields?.demoUrl?.enabled ?? true;
	const demoUrlRequired = baseFields?.demoUrl?.required ?? false;
	const demoUrlLabel = baseFields?.demoUrl?.label ?? "项目链接";
	const demoUrlDescription = baseFields?.demoUrl?.description;
	const demoUrlPlaceholder = baseFields?.demoUrl?.placeholder ?? "https://";

	const attachmentsEnabled =
		baseFields?.attachments?.enabled ??
		submissionFormConfig?.settings?.attachmentsEnabled ??
		true;
	const attachmentsRequired = baseFields?.attachments?.required ?? false;
	const attachmentsLabel = baseFields?.attachments?.label ?? "附件上传";
	const attachmentsDescription =
		baseFields?.attachments?.description ?? "上传展示图片或演示文件";
	const communityAuthorizationEnabled =
		submissionFormConfig?.settings?.communityUseAuthorizationEnabled ??
		true;
	const workAuthorizationAgreementMarkdown = useMemo(
		() => resolveWorkAuthorizationAgreementMarkdown(submissionFormConfig),
		[submissionFormConfig],
	);
	const [
		workAuthorizationAgreementDialogOpen,
		setWorkAuthorizationAgreementDialogOpen,
	] = useState(false);
	const [attachments, setAttachments] = useState<AttachmentDraft[]>(() =>
		(initialData?.attachments ?? []).map((attachment, index) => ({
			fileName: attachment.fileName,
			fileUrl: attachment.fileUrl,
			fileType: attachment.fileType,
			mimeType: attachment.mimeType ?? undefined,
			fileSize: attachment.fileSize,
			order: attachment.order ?? index,
			tempId: attachment.id ?? `${attachment.fileName}-${index}`,
		})),
	);
	const [leader, setLeader] = useState<UserSearchResult | null>(() => {
		if (initialData?.teamLeader) {
			return {
				id: initialData.teamLeader.id,
				name: initialData.teamLeader.name,
				image: initialData.teamLeader.avatar,
				username: initialData.teamLeader.username,
			};
		}
		if (user) {
			return {
				id: user.id,
				name: user.name ?? "",
				image: user.image ?? undefined,
				username: user.username ?? undefined,
			};
		}
		return null;
	});
	const [members, setMembers] = useState<UserSearchResult[]>(
		() =>
			initialData?.teamMembers?.map((member) => ({
				id: member.id,
				name: member.name,
				image: member.avatar,
				username: member.username,
			})) ?? [],
	);

	// TEAM-QR-01：表单加载时已知的成员快照（当时的队长 + 队员）。编辑保存时随载荷
	// 上传，服务端据此保留「加载之后才入队」的队员（二维码扫码），不被这份可能
	// 已过期的表单状态清掉。新建态不发送。
	const knownTeamMemberIds = useMemo(
		() =>
			(initialData
				? [
						initialData.teamLeader?.id,
						...initialData.teamMembers.map((member) => member.id),
					]
				: []
			).filter((id): id is string => Boolean(id)),
		[initialData],
	);

	// Parse initial custom fields
	const initialCustomFields = initialData?.customFields as
		| Record<string, unknown>
		| undefined;

	// Using type assertion to avoid complex react-hook-form generic issues
	// eslint-disable-next-line @typescript-eslint/no-explicit-any
	const form = useForm<any>({
		resolver: zodResolver(submissionFormSchema),
		defaultValues: {
			name: initialData?.name ?? "",
			tagline: initialData?.tagline ?? "",
			description: initialData?.description ?? "",
			demoUrl: initialData?.demoUrl ?? "",
			teamLeaderId: initialData?.teamLeader?.id ?? user?.id,
			teamMemberIds:
				initialData?.teamMembers?.map((member) => member.id) ?? [],
			attachments:
				initialData?.attachments?.map((attachment) => ({
					fileName: attachment.fileName,
					fileUrl: attachment.fileUrl,
					fileType: attachment.fileType,
					mimeType: attachment.mimeType ?? undefined,
					fileSize: attachment.fileSize,
					order: attachment.order,
				})) ?? [],
			// 网页快照（tasks 4.6）：新建态为 null，编辑态回读已有快照
			pageSnapshot: initialData?.pageSnapshot ?? null,
			communityUseAuthorization:
				initialData?.communityUseAuthorization ?? true,
			customFields: initialCustomFields ?? {},
		},
	});

	const handleAttachmentsChange = (next: AttachmentChange) => {
		if (typeof next === "function") {
			setAttachments((prev) =>
				(next as (value: AttachmentDraft[]) => AttachmentDraft[])(prev),
			);
		} else {
			setAttachments(next);
		}
	};

	const handleLeaderChange = (user: UserSearchResult) => {
		setLeader(user);
		setMembers((prev) => prev.filter((member) => member.id !== user.id));
	};

	const watchedValues = useWatch({ control: form.control });
	const createMutation = useCreateSubmission(eventId);
	const updateMutation = initialData
		? useUpdateSubmission(initialData.id)
		: null;

	const isSubmitting =
		createMutation.isPending || updateMutation?.isPending || false;

	const draftKey = `submission_draft_${eventId}`;
	const draftPayload: SubmissionDraftPayload = {
		formValues: {
			name: watchedValues.name ?? "",
			tagline: watchedValues.tagline ?? "",
			description: watchedValues.description,
			demoUrl: watchedValues.demoUrl,
			communityUseAuthorization:
				watchedValues.communityUseAuthorization ?? true,
			customFields: watchedValues.customFields,
			teamLeaderId: leader?.id,
			teamMemberIds: members.map((member) => member.id),
			attachments: attachments
				.filter((attachment) => !!attachment.fileUrl)
				.map(
					({
						fileName,
						fileUrl,
						fileType,
						mimeType,
						fileSize,
						order,
					}) => ({
						fileName,
						fileUrl,
						fileType,
						mimeType,
						fileSize,
						order,
					}),
				),
			// 快照对象可安全 JSON 序列化，随草稿保留（简报：保留即可）
			pageSnapshot: watchedValues.pageSnapshot ?? null,
		},
		leader,
		members,
		attachments,
	};

	const { loadDraft, clearDraft, lastSavedAt } = useSubmissionDraft(
		draftKey,
		draftPayload,
		{ enabled: mode === "create" },
	);

	const [draftLoaded, setDraftLoaded] = useState(false);
	useEffect(() => {
		if (mode !== "create" || draftLoaded) return;
		const saved = loadDraft() as SubmissionDraftPayload | null;
		if (saved) {
			if (saved.formValues) {
				form.reset(saved.formValues);
			}
			if (saved.leader) {
				setLeader(saved.leader);
			}
			if (saved.members) {
				setMembers(saved.members);
			}
			if (saved.attachments) {
				setAttachments(saved.attachments);
			}
		}
		setDraftLoaded(true);
	}, [draftLoaded, loadDraft, form, mode]);

	useEffect(() => {
		form.setValue(
			"teamMemberIds",
			members.map((member) => member.id),
			{ shouldValidate: true },
		);
	}, [members, form]);

	useEffect(() => {
		if (leader) {
			form.setValue("teamLeaderId", leader.id, { shouldValidate: true });
		}
	}, [leader, form]);

	useEffect(() => {
		form.setValue(
			"attachments",
			attachments
				.filter((attachment) => !!attachment.fileUrl)
				.map(
					({ tempId: _tempId, uploading, uploadProgress, ...rest }) =>
						rest,
				),
			{ shouldValidate: true },
		);
	}, [attachments, form]);

	const customFieldConfigs = useMemo(
		() =>
			(submissionFormConfig?.fields ?? []).map((field, index) => ({
				...field,
				enabled: field.enabled ?? true,
				publicVisible: field.publicVisible ?? true,
				order: typeof field.order === "number" ? field.order : index,
			})),
		[submissionFormConfig],
	);

	const activeCustomFields = useMemo(
		() =>
			customFieldConfigs
				.filter((field) => field.enabled !== false)
				.slice()
				.sort((a, b) => a.order - b.order),
		[customFieldConfigs],
	);

	const normalizePayload = (): SubmissionFormValues => {
		const { customFields: rawCustomFields, ...restValues } =
			form.getValues();
		const customFieldValues =
			(rawCustomFields as Record<string, unknown>) || {};
		const customFieldEntries = activeCustomFields.map((field) => [
			field.key,
			customFieldValues[field.key],
		]);
		const filteredCustomFieldEntries = customFieldEntries.filter(
			([, value]) => value !== undefined,
		);
		const normalizedCustomFields =
			filteredCustomFieldEntries.length > 0 ||
			activeCustomFields.length > 0
				? Object.fromEntries(filteredCustomFieldEntries)
				: undefined;

		return {
			...restValues,
			tagline: taglineEnabled
				? restValues.tagline?.trim() || undefined
				: undefined,
			description: restValues.description || undefined,
			demoUrl:
				demoUrlEnabled && (restValues.demoUrl?.trim() || undefined)
					? restValues.demoUrl?.trim() || undefined
					: undefined,
			teamLeaderId: leader?.id,
			teamMemberIds: members.map((member) => member.id),
			// HH-ITER-R1-A5：管理员代提交态透传目标用户；缺省不发送（= 本人提交）
			...(onBehalfUserId ? { userId: onBehalfUserId } : {}),
			// TEAM-QR-01：仅编辑态带上加载时的成员快照（见 knownTeamMemberIds）
			...(mode === "edit" ? { knownTeamMemberIds } : {}),
			attachments: attachmentsEnabled
				? attachments
						.filter(
							(attachment) =>
								!attachment.uploading && attachment.fileUrl,
						)
						.map(
							({
								fileName,
								fileUrl,
								fileType,
								mimeType,
								fileSize,
								order,
							}) => ({
								fileName,
								fileUrl,
								fileType,
								mimeType,
								fileSize,
								order,
							}),
						)
				: undefined,
			// 网页快照：HH-ITER-R1-A6 起创建必填、独立于链接字段开关，恒携带；
			// 「未改动不发」由 resolvePageSnapshotPayload 裁决（一致 → 不带字段，
			// 避免重复触发服务端图片审核；移除 → null）
			pageSnapshot: resolvePageSnapshotPayload(
				(restValues.pageSnapshot ??
					null) as SubmissionPageSnapshot | null,
				initialData?.pageSnapshot ?? null,
			),
			customFields: normalizedCustomFields,
		};
	};

	const hasUploadingAttachment =
		attachmentsEnabled &&
		attachments.some(
			(attachment) => attachment.uploading && !attachment.fileUrl,
		);

	const onSubmit = async () => {
		const valid = await form.trigger();
		if (!valid) {
			toast.error("请完善表单信息");
			return;
		}

		if (!leader) {
			toast.error("请选择队长");
			return;
		}

		if (hasUploadingAttachment) {
			toast.error("请等待附件上传完成");
			return;
		}

		// Validate required custom fields
		if (activeCustomFields.length > 0) {
			const customFields = form.getValues("customFields") || {};
			for (const field of activeCustomFields) {
				if (field.required) {
					const value = customFields[field.key];
					if (
						!value ||
						(Array.isArray(value) && value.length === 0)
					) {
						toast.error(`请填写 ${field.label}`);
						return;
					}
				}
			}
		}

		const formValues = form.getValues();
		const sanitizedTagline = formValues.tagline?.trim() || "";
		const sanitizedDemoUrl = formValues.demoUrl?.trim() || "";

		if (
			taglineEnabled &&
			taglineRequired &&
			sanitizedTagline.length === 0
		) {
			toast.error(`请填写 ${taglineLabel}`);
			return;
		}

		if (
			demoUrlEnabled &&
			demoUrlRequired &&
			sanitizedDemoUrl.length === 0
		) {
			toast.error(`请填写 ${demoUrlLabel}`);
			return;
		}

		// HH-ITER-R1-A6：创建时网页快照必填（与服务端 400 同口径）。
		// 编辑态不加此闸——update/PATCH 不强制快照。
		if (mode === "create") {
			const snapshotValue = (formValues.pageSnapshot ??
				null) as SubmissionPageSnapshot | null;
			if (!snapshotValue?.url) {
				toast.error("请截取或上传作品页面快照");
				return;
			}
		}

		if (attachmentsEnabled && attachmentsRequired) {
			const uploadedCount = attachments.filter(
				(attachment) => !attachment.uploading && attachment.fileUrl,
			).length;
			if (uploadedCount === 0) {
				toast.error("请至少上传 1 个附件");
				return;
			}
		}

		try {
			const payload = normalizePayload();
			let submission: EventSubmission;
			if (mode === "edit" && initialData && updateMutation) {
				submission = await updateMutation.mutateAsync(payload);
				toast.success("作品已更新");
			} else {
				submission = await createMutation.mutateAsync(payload);
				toast.success("作品提交成功");
				clearDraft();
			}

			router.push(`/events/${eventId}/submissions`);
		} catch (error) {
			console.error(error);
			let errorMessage =
				error instanceof Error ? error.message : "提交失败，请稍后重试";

			if (errorMessage.includes("Request failed")) {
				errorMessage = "提交失败，请检查网络连接或稍后重试";
			}

			toast.error(errorMessage);
		}
	};

	return (
		<div className="space-y-6">
			{onBehalfUserId && (
				<div className="rounded-[12px] border border-hh-warn-bg bg-hh-warn-bg px-4 py-3 text-[13px] leading-[1.6] text-hh-warn-text">
					管理员代提交：本作品将记为「
					{onBehalfUserName || onBehalfUserId}」提交。
				</div>
			)}
			<div>
				<p className={cn("text-sm leading-[1.6]", HH_PAGE_SUB)}>
					请填写作品信息，系统将自动保存草稿。
				</p>
				{mode === "create" && lastSavedAt && (
					<p className="mt-1 text-xs text-hh-muted">
						<CheckCircle2 className="mr-1 inline size-4 align-[-3px] text-hh-orange-d" />{" "}
						已自动保存于 {lastSavedAt.toLocaleTimeString()}
					</p>
				)}
			</div>

			<Form {...form}>
				<form
					className="space-y-6"
					onSubmit={(e) => e.preventDefault()}
				>
					{/* 基础信息 */}
					<Card className={HH_CARD}>
						<CardHeader className={COMPACT_CARD_HEADER}>
							<CardTitle className={HH_H3}>基础信息</CardTitle>
							<CardDescription className="text-[13px] text-hh-muted">
								填写作品的基本信息
							</CardDescription>
						</CardHeader>
						<CardContent className={COMPACT_CARD_CONTENT}>
							<div className="grid grid-cols-1 gap-[18px]">
								<FormField
									control={form.control}
									name="name"
									render={({ field }) => (
										<FormItem>
											<FormLabel
												className={HH_FIELD_LABEL}
											>
												作品名称{" "}
												<span
													className={HH_REQUIRED_STAR}
												>
													*
												</span>
											</FormLabel>
											<FormControl>
												<Input
													className={HH_INPUT}
													placeholder="输入作品名称"
													{...field}
												/>
											</FormControl>
											<FormMessage
												className={HH_FIELD_ERROR}
											/>
										</FormItem>
									)}
								/>
								{taglineEnabled && (
									<FormField
										control={form.control}
										name="tagline"
										render={({ field }) => (
											<FormItem>
												<FormLabel
													className={HH_FIELD_LABEL}
												>
													{taglineLabel}{" "}
													{taglineRequired ? (
														<span
															className={
																HH_REQUIRED_STAR
															}
														>
															*
														</span>
													) : (
														<span className="text-xs font-normal text-hh-muted">
															(选填)
														</span>
													)}
												</FormLabel>
												<FormControl>
													<Input
														className={HH_INPUT}
														placeholder={
															taglinePlaceholder
														}
														{...field}
													/>
												</FormControl>
												{taglineDescription && (
													<FormDescription
														className={cn(
															"mt-1.5",
															HH_FIELD_HELP,
														)}
													>
														{taglineDescription}
													</FormDescription>
												)}
												<FormMessage
													className={HH_FIELD_ERROR}
												/>
											</FormItem>
										)}
									/>
								)}
								{demoUrlEnabled && (
									<FormField
										control={form.control}
										name="demoUrl"
										render={({ field }) => (
											<FormItem>
												<FormLabel
													className={HH_FIELD_LABEL}
												>
													{demoUrlLabel}{" "}
													{demoUrlRequired ? (
														<span
															className={
																HH_REQUIRED_STAR
															}
														>
															*
														</span>
													) : (
														<span className="text-xs font-normal text-hh-muted">
															(选填)
														</span>
													)}
												</FormLabel>
												<FormControl>
													<Input
														className={HH_INPUT}
														placeholder={
															demoUrlPlaceholder
														}
														{...field}
													/>
												</FormControl>
												{demoUrlDescription && (
													<FormDescription
														className={cn(
															"mt-1.5",
															HH_FIELD_HELP,
														)}
													>
														{demoUrlDescription}
													</FormDescription>
												)}
												<FormMessage
													className={HH_FIELD_ERROR}
												/>
											</FormItem>
										)}
									/>
								)}
								{/* 网页快照：HH-ITER-R1-A6 起创建必填（编辑不强制），不再
								    依赖链接字段开关——关闭「项目链接」的活动同样要求快照 */}
								<FormField
									control={form.control}
									name="pageSnapshot"
									render={({ field }) => (
										<FormItem>
											<PageSnapshotField
												eventId={eventId}
												required={mode === "create"}
												value={
													(field.value ??
														null) as SubmissionPageSnapshot | null
												}
												onChange={field.onChange}
											/>
										</FormItem>
									)}
								/>
							</div>
							<FormField
								control={form.control}
								name="description"
								render={({ field }) => (
									<FormItem>
										<FormLabel className={HH_FIELD_LABEL}>
											作品描述{" "}
											<span className="text-xs font-normal text-hh-muted">
												(选填)
											</span>
										</FormLabel>
										<FormControl>
											<div
												className={cn(
													"min-h-[150px]",
													RICH_EDITOR_DARK_FIX,
												)}
											>
												<TiptapRichEditor
													value={field.value}
													onChange={(html) =>
														field.onChange(html)
													}
													placeholder="详细介绍你的作品、灵感和实现方式"
													height={150}
												/>
											</div>
										</FormControl>
										<FormMessage
											className={HH_FIELD_ERROR}
										/>
									</FormItem>
								)}
							/>
						</CardContent>
					</Card>

					{/* 自定义字段 */}
					{activeCustomFields.length > 0 && (
						<Card className={HH_CARD}>
							<CardHeader className={COMPACT_CARD_HEADER}>
								<CardTitle className={HH_H3}>
									补充信息
								</CardTitle>
								<CardDescription className="text-[13px] text-hh-muted">
									请填写活动要求的额外信息
								</CardDescription>
							</CardHeader>
							<CardContent className={COMPACT_CARD_CONTENT}>
								{activeCustomFields.map((customField) => (
									<DynamicFormField
										key={customField.key}
										field={customField}
										control={form.control as any}
										eventId={eventId}
									/>
								))}
							</CardContent>
						</Card>
					)}

					{/* 团队成员 */}
					<Card className={HH_CARD}>
						<CardHeader className={COMPACT_CARD_HEADER}>
							<CardTitle className={HH_H3}>团队成员</CardTitle>
							<CardDescription className="text-[13px] text-hh-muted">
								管理队长与队员信息
							</CardDescription>
						</CardHeader>
						<CardContent className={COMPACT_CARD_CONTENT}>
							<TeamSection
								eventId={eventId}
								leader={leader}
								onLeaderChange={handleLeaderChange}
								members={members}
								onMembersChange={setMembers}
								currentUserId={user?.id}
								// TEAM-QR-01 评审修正：队员名额 = 活动容量 − 队长（与服务端
								// 创建 / 保存校验、扫码入队同一口径）
								maxMembers={getTeamMemberCap(maxTeamSize)}
								// TEAM-QR-01：仅编辑已有作品时出「二维码邀请」入口
								submissionId={
									mode === "edit"
										? initialData?.id
										: undefined
								}
								submissionName={initialData?.name}
							/>
						</CardContent>
					</Card>

					{/* 附件上传 */}
					{attachmentsEnabled && (
						<Card className={HH_CARD}>
							<CardHeader className={COMPACT_CARD_HEADER}>
								<CardTitle className={HH_H3}>
									{attachmentsLabel}{" "}
									{attachmentsRequired && (
										<span className={HH_REQUIRED_STAR}>
											*
										</span>
									)}
								</CardTitle>
								<CardDescription className="text-[13px] text-hh-muted">
									{attachmentsDescription}
								</CardDescription>
							</CardHeader>
							<CardContent className={COMPACT_CARD_CONTENT}>
								<AttachmentUploader
									eventId={eventId}
									value={attachments}
									onChange={handleAttachmentsChange}
								/>
								<FormField
									control={form.control}
									name="attachments"
									render={() => (
										<FormItem>
											<FormMessage />
										</FormItem>
									)}
								/>
							</CardContent>
						</Card>
					)}

					{/* 授权说明 */}
					{communityAuthorizationEnabled && (
						<Card className={HH_CARD}>
							<CardHeader className={COMPACT_CARD_HEADER}>
								<CardTitle className={HH_H3}>
									授权说明
								</CardTitle>
								<CardDescription className="text-[13px] text-hh-muted">
									确认作品是否参与展示、投票及评选
								</CardDescription>
							</CardHeader>
							<CardContent className={COMPACT_CARD_CONTENT}>
								<FormField
									control={form.control}
									name="communityUseAuthorization"
									render={({ field }) => (
										<FormItem className="space-y-3">
											<FormLabel
												className={HH_FIELD_LABEL}
											>
												是否授权社区{" "}
												<span
													className={HH_REQUIRED_STAR}
												>
													*
												</span>
											</FormLabel>
											<FormControl>
												<RadioGroup
													onValueChange={(value) =>
														field.onChange(
															value === "yes",
														)
													}
													value={
														field.value
															? "yes"
															: "no"
													}
													className="flex flex-col gap-[10px]"
												>
													<label
														className={cn(
															"flex cursor-pointer items-start gap-2.5 rounded-[14px] border border-hh-line bg-hh-surface p-3 transition-colors duration-200 ease-hh hover:border-hh-orange",
															field.value &&
																"border-hh-orange bg-hh-orange-soft",
														)}
													>
														<RadioGroupItem
															value="yes"
															className={
																HH_RADIO_ITEM
															}
														/>
														<div className="min-w-0">
															<p className="text-sm font-semibold text-hh-ink">
																是的，同意授权
															</p>
															<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
																作品将参与展示、投票及评选；选择即视为同意《作品授权协议》。
															</p>
															<Button
																type="button"
																variant="link"
																className="h-auto p-0 text-sm text-hh-orange-d hover:text-hh-orange-d"
																onClick={(
																	event,
																) => {
																	event.preventDefault();
																	event.stopPropagation();
																	setWorkAuthorizationAgreementDialogOpen(
																		true,
																	);
																}}
															>
																查看《作品授权协议》
															</Button>
														</div>
													</label>
													<label
														className={cn(
															"flex cursor-pointer items-start gap-2.5 rounded-[14px] border border-hh-line bg-hh-surface p-3 transition-colors duration-200 ease-hh hover:border-hh-orange",
															!field.value &&
																"border-hh-orange bg-hh-orange-soft",
														)}
													>
														<RadioGroupItem
															value="no"
															className={
																HH_RADIO_ITEM
															}
														/>
														<div className="min-w-0">
															<p className="text-sm font-semibold text-hh-ink">
																暂不同意
															</p>
															<p className="mt-1 text-[13px] leading-[1.6] text-hh-muted">
																作品不参与展示、投票及评选（仅提交者与活动组织者/管理员可见）
															</p>
														</div>
													</label>
												</RadioGroup>
											</FormControl>

											{!field.value && (
												<Alert className="rounded-[14px] border-transparent bg-hh-warn-bg text-hh-warn-text">
													<AlertTriangle className="size-4" />
													<AlertTitle className="text-hh-warn-text">
														选择“暂不同意”后
													</AlertTitle>
													<AlertDescription className="text-hh-warn-text/85">
														作品将不参与展示、投票及评选，仅对提交者与活动组织者/管理员可见。
													</AlertDescription>
												</Alert>
											)}

											<Dialog
												open={
													workAuthorizationAgreementDialogOpen
												}
												onOpenChange={
													setWorkAuthorizationAgreementDialogOpen
												}
											>
												<DialogContent className="max-h-[80vh] overflow-y-auto sm:max-w-2xl">
													<DialogHeader>
														<DialogTitle>
															作品授权协议
														</DialogTitle>
													</DialogHeader>
													<div className="prose max-w-none text-[15px] leading-[1.7] prose-pre:overflow-x-auto prose-pre:max-w-full prose-code:break-words prose-p:break-words [--tw-prose-body:var(--hh-ink)] [--tw-prose-bold:var(--hh-ink)] [--tw-prose-bullets:var(--hh-orange)] [--tw-prose-captions:var(--hh-muted)] [--tw-prose-code:var(--hh-orange-d)] [--tw-prose-counters:var(--hh-muted)] [--tw-prose-headings:var(--hh-ink)] [--tw-prose-hr:var(--hh-line)] [--tw-prose-links:var(--hh-orange-d)] [--tw-prose-quotes:var(--hh-muted)]">
														<ReactMarkdown
															remarkPlugins={[
																remarkGfm,
															]}
														>
															{
																workAuthorizationAgreementMarkdown
															}
														</ReactMarkdown>
													</div>
												</DialogContent>
											</Dialog>
										</FormItem>
									)}
								/>
							</CardContent>
						</Card>
					)}

					{hasUploadingAttachment && (
						<div
							className={cn(
								"flex items-center gap-2",
								HH_NOTICE_WARN,
							)}
						>
							<AlertTriangle className="size-4 shrink-0" />
							<span>附件正在上传中，提交前请等待完成。</span>
						</div>
					)}

					<div className="flex items-center justify-between gap-3">
						<div>
							{mode === "create" && (
								<Button
									variant="ghost"
									size="sm"
									type="button"
									className={cn(HH_BTN_GHOST, HH_BTN_SM)}
									onClick={() => {
										clearDraft();
										toast.success("已清除本地草稿");
									}}
								>
									清除草稿
								</Button>
							)}
						</div>
						<Button
							type="button"
							onClick={onSubmit}
							disabled={isSubmitting}
							className={cn(HH_BTN_PRIMARY, "min-w-[140px]")}
						>
							{isSubmitting && (
								<Loader2 className="mr-2 size-4 animate-spin" />
							)}
							{mode === "edit" ? "保存修改" : "提交作品"}
						</Button>
					</div>
				</form>
			</Form>
		</div>
	);
}
