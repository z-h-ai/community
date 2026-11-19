"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_CARD_BODY,
	HH_CARD_FLUSH,
	HH_CARD_HEAD,
	HH_DANGER_TEXT,
	HH_FIELD_INPUT,
	HH_FIELD_TEXTAREA,
	HH_H3,
	HH_MUTED_TEXT_EMPTY,
} from "@/modules/public/projects/components/huahuo-projects";
import { PricingTypeSelector } from "@account/profile/components/PricingTypeSelector";
import { ProjectScreenshotsUpload } from "@account/profile/components/ProjectScreenshotsUpload";
import { ProjectTagSelector } from "@account/profile/components/ProjectTagSelector";
import { PricingType, ProjectStage } from "@community/lib-shared/prisma-enums";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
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
import { Textarea } from "@community/ui/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit3 } from "lucide-react";
import { type SubmitHandler, useForm, useWatch } from "react-hook-form";
import { z } from "zod/v4";
import { ProjectMilestoneSelectorModal } from "./ProjectMilestoneSelectorModal";
import { ProjectStageSelector } from "./ProjectStageSelector";
import { TeamMemberSelector } from "./TeamMemberSelector";

const projectCreateSchema = z.object({
	// Basic information
	title: z
		.string()
		.min(1, "Project title is required")
		.max(100, "Title too long"),
	subtitle: z
		.string()
		.min(1, "One-sentence intro is required")
		.max(200, "Subtitle too long"),
	description: z
		.string()
		.min(1, "作品描述是必需的")
		.max(1000, "作品描述不能超过 1000 字符"),
	url: z
		.string()
		.optional()
		.refine((val) => !val || z.string().url().safeParse(val).success, {
			message: "Invalid URL",
		}),
	demoVideoUrl: z
		.string()
		.optional()
		.refine((val) => !val || z.string().url().safeParse(val).success, {
			message: "Invalid video URL",
		}),

	// Media
	screenshots: z
		.array(z.string())
		.min(1, "至少需要上传一张作品截图")
		.default([]),

	// Classification
	projectTags: z.array(z.string()).default([]),
	stage: z.nativeEnum(ProjectStage),
	pricingType: z.nativeEnum(PricingType).optional().nullable(),

	// Milestones - only completed milestones
	milestones: z.array(z.string()).default([]),

	// Team recruitment fields (independent of stage)
	isRecruiting: z.boolean().default(false),
	recruitmentStatus: z.string().optional(),
	recruitmentTags: z.array(z.string()).default([]),
	teamDescription: z.string().optional(),
	teamSkills: z.string().optional(),
	teamSize: z.number().min(1).max(20).optional().nullable(),
	contactInfo: z.string().optional(),

	// Creation experience sharing
	creationExperience: z.string().optional(),

	// Team members
	teamMembers: z
		.array(
			z.object({
				userId: z.string(),
				role: z.enum(["LEADER", "MEMBER"]).default("MEMBER"),
				// Store user info for display purposes
				userName: z.string().optional(),
				userUsername: z.string().optional(),
				userImage: z.string().optional(),
			}),
		)
		.default([]),
});

type ProjectCreateValues = z.infer<typeof projectCreateSchema>;

interface ProjectCreateFormProps {
	onSubmit: (data: any) => Promise<void>;
	isLoading: boolean;
	currentUserId?: string; // 添加当前用户ID
}

/**
 * P062 创建作品表单（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉：§11.3 长表单语言——分组卡 HH_CARD_FLUSH + HH_CARD_HEAD（标题行）+
 * HH_CARD_BODY；字段走 §10.3 `.input`（44px/圆角 14/focus 橙环）；
 * 校验错误橙系（D-7，花火无红色系：旧 text-red-500 必填星号、红点缺失字段
 * 一律 orange-d）；完善度提示 orange-soft 面板、进度条 orange → 选中 ink。
 *
 * 行为零改动：zod schema、defaultValues、handleSubmit payload、
 * handleCancel 去向、TeamMemberSelector/PricingTypeSelector/
 * ProjectTagSelector/ProjectScreenshotsUpload 的接入与回调全部原样
 * （@account/profile 三个选择器在白名单外，consume 零改动）。
 */
export function ProjectCreateForm({
	onSubmit,
	isLoading,
	currentUserId,
}: ProjectCreateFormProps) {
	const form = useForm({
		resolver: zodResolver(projectCreateSchema),
		defaultValues: {
			// Basic information
			title: "",
			subtitle: "",
			description: "",
			url: "",
			demoVideoUrl: "",

			// Media
			screenshots: [],

			// Classification
			projectTags: [],
			stage: ProjectStage.IDEA_VALIDATION,
			pricingType: null,

			// Milestones
			milestones: [],

			// Team recruitment
			isRecruiting: false,
			recruitmentStatus: "",
			recruitmentTags: [],
			teamDescription: "",
			teamSkills: "",
			teamSize: null,
			contactInfo: "",

			// Creation experience
			creationExperience: "",

			// Team members
			teamMembers: [],
		},
	});

	const handleCancel = () => {
		// Check if there's history to go back to
		if (window.history.length > 1) {
			window.history.back();
		} else {
			// Fallback to projects page if no history
			window.location.href = "/projects";
		}
	};

	// Watch form values for completion calculation
	const watchedValues = useWatch({ control: form.control });

	// Calculate project completion percentage
	const calculateCompletionPercentage = () => {
		// 检查是否包含所有必需字段
		const hasAllRequired =
			watchedValues?.title?.trim() &&
			watchedValues?.subtitle?.trim() &&
			watchedValues?.stage &&
			(watchedValues?.screenshots?.length ?? 0) > 0 &&
			watchedValues?.description?.trim() &&
			watchedValues?.url?.trim();

		return hasAllRequired ? 100 : 0;
	};

	const getMissingRequiredFields = () => {
		const missing: string[] = [];
		if (!watchedValues?.title?.trim()) missing.push("作品名称");
		if (!watchedValues?.subtitle?.trim()) missing.push("一句话介绍");
		if (!watchedValues?.stage) missing.push("作品阶段");
		if (
			!watchedValues?.screenshots ||
			watchedValues.screenshots.length === 0
		)
			missing.push("作品截图");
		if (!watchedValues?.description?.trim()) missing.push("作品描述");
		if (!watchedValues?.url?.trim()) missing.push("作品链接");
		return missing;
	};

	const completionPercentage = calculateCompletionPercentage();

	// 检查是否符合社区展示条件
	const hasRequiredForCommunity =
		watchedValues?.title?.trim() &&
		watchedValues?.subtitle?.trim() &&
		watchedValues?.stage &&
		(watchedValues?.screenshots?.length ?? 0) > 0 &&
		watchedValues?.description?.trim() &&
		watchedValues?.url?.trim();

	const isComplete = hasRequiredForCommunity;

	const handleSubmit: SubmitHandler<ProjectCreateValues> = async (data) => {
		const projectData = {
			// Basic information
			title: data.title,
			subtitle: data.subtitle,
			description: data.description,
			url: data.url || null,
			demoVideoUrl: data.demoVideoUrl || null,

			// Media
			screenshots: data.screenshots || [],

			// Classification
			projectTags: data.projectTags || [],
			stage: data.stage,
			pricingType: data.pricingType,

			// Milestones
			milestones: data.milestones || [],

			// Team recruitment
			isRecruiting: data.isRecruiting || false,
			recruitmentStatus: data.recruitmentStatus || null,
			recruitmentTags: data.recruitmentTags || [],
			teamDescription: data.teamDescription || null,
			teamSkills: data.teamSkills
				? data.teamSkills
						.split(",")
						.map((skill) => skill.trim())
						.filter(Boolean)
				: [],
			teamSize: data.teamSize,
			contactInfo: data.contactInfo || null,

			// Creation experience
			creationExperience: data.creationExperience || null,

			// Team members
			teamMembers: data.teamMembers || [],

			// Default values
			featured: false,
		};

		await onSubmit(projectData);
	};

	/** §11.3 分组卡：卡壳 + 标题行 + 字段区 */
	const groupShell = (title: string, description?: string) => (
		<>
			<div className={HH_CARD_HEAD}>
				<h3 className={HH_H3}>{title}</h3>
				{description ? (
					<span className={HH_MUTED_TEXT_EMPTY}>{description}</span>
				) : null}
			</div>
		</>
	);

	return (
		<Form {...form}>
			<form
				onSubmit={form.handleSubmit(handleSubmit)}
				className="space-y-6"
			>
				{/* 作品完善程度提示（§10.3 `.notice` 橙面板；完成 → 选中 ink） */}
				<div className="rounded-[24px] bg-hh-orange-soft px-6 py-4">
					<div className="mb-3 flex items-center justify-between">
						<div className="flex flex-1 items-center gap-3">
							<Edit3 className="h-4 w-4 flex-shrink-0 text-hh-orange-d" />
							<div className="flex items-center gap-2">
								<span className="text-sm font-semibold text-hh-orange-d">
									社区展示状态
								</span>
								<div className="h-2 w-20 overflow-hidden rounded-full bg-hh-surface/70">
									<div
										className={cn(
											"h-full rounded-full transition-all duration-300 ease-hh",
											isComplete
												? "bg-hh-selected"
												: "bg-hh-primary",
										)}
										style={{
											width: `${completionPercentage}%`,
										}}
									/>
								</div>
							</div>
						</div>
						<span className="text-xs font-semibold text-hh-orange-d">
							{isComplete ? "可以展示" : "待完善"}
						</span>
					</div>
					<div className="text-[13px] leading-[1.7] text-hh-orange-d">
						{isComplete ? (
							<p>
								<strong>太棒了！</strong>{" "}
								您的作品包含所有必需信息，将在社区作品中展示。
							</p>
						) : (
							<div>
								<p className="mb-2">
									<strong>
										要在社区作品中获得曝光，还需填写以下字段，更完善的作品信息可以帮助你更好的链接资源哦：
									</strong>
								</p>
								<div className="space-y-1 text-xs">
									{getMissingRequiredFields().map(
										(field, index) => (
											<div
												key={index}
												className="flex items-center gap-1"
											>
												<span className="h-1 w-1 rounded-full bg-hh-orange-d" />
												<span>{field}</span>
											</div>
										),
									)}
								</div>
							</div>
						)}
					</div>
				</div>

				{/* 基础信息 */}
				<div className={HH_CARD_FLUSH}>
					{groupShell("基础信息")}
					<div className={HH_CARD_BODY}>
						<div className="space-y-4">
							<FormField
								control={form.control}
								name="title"
								render={({ field }) => (
									<FormItem>
										<FormLabel>作品名称 *</FormLabel>
										<FormControl>
											<Input
												{...field}
												placeholder="我的作品名称"
												className={HH_FIELD_INPUT}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="subtitle"
								render={({ field }) => (
									<FormItem>
										<FormLabel>一句话介绍 *</FormLabel>
										<FormControl>
											<Input
												{...field}
												placeholder="用一句话概括你的作品..."
												className={HH_FIELD_INPUT}
											/>
										</FormControl>
										<FormDescription>
											简洁的作品介绍，会在作品卡片中显示
										</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="description"
								render={({ field }) => (
									<FormItem>
										<FormLabel>
											作品描述{" "}
											<span className={HH_DANGER_TEXT}>
												*
											</span>
										</FormLabel>
										<FormControl>
											<Textarea
												{...field}
												placeholder="详细描述你的作品功能和特色，支持Markdown语法..."
												className={cn(
													HH_FIELD_TEXTAREA,
													"min-h-[200px]",
												)}
											/>
										</FormControl>
										<FormDescription>
											{field.value?.length || 0}/1000 字符
										</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>
					</div>
				</div>

				{/* 媒体资源 */}
				<div className={HH_CARD_FLUSH}>
					{groupShell("媒体资源")}
					<div className={HH_CARD_BODY}>
						<div className="space-y-4">
							<FormField
								control={form.control}
								name="screenshots"
								render={({ field }) => (
									<FormItem>
										<FormLabel>
											作品截图{" "}
											<span className={HH_DANGER_TEXT}>
												*
											</span>
										</FormLabel>
										<FormControl>
											<ProjectScreenshotsUpload
												value={field.value || []}
												onChange={field.onChange}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<FormField
									control={form.control}
									name="url"
									render={({ field }) => (
										<FormItem>
											<FormLabel>
												作品链接{" "}
												<span
													className={HH_DANGER_TEXT}
												>
													*
												</span>
											</FormLabel>
											<FormControl>
												<Input
													{...field}
													value={field.value || ""}
													placeholder="https://myproject.com"
													className={HH_FIELD_INPUT}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								<FormField
									control={form.control}
									name="demoVideoUrl"
									render={({ field }) => (
										<FormItem>
											<FormLabel>
												演示视频（可选）
											</FormLabel>
											<FormControl>
												<Input
													{...field}
													value={field.value || ""}
													placeholder="B站或YouTube视频链接"
													className={HH_FIELD_INPUT}
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>
						</div>
					</div>
				</div>

				{/* 分类和标签 */}
				<div className={HH_CARD_FLUSH}>
					{groupShell("分类和标签")}
					<div className={HH_CARD_BODY}>
						<div className="space-y-4">
							<FormField
								control={form.control}
								name="projectTags"
								render={({ field }) => (
									<FormItem>
										<FormControl>
											<ProjectTagSelector
												selectedTags={field.value || []}
												onTagsChange={field.onChange}
												showTitle={false}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="stage"
								render={({ field }) => (
									<FormItem>
										<FormControl>
											<ProjectStageSelector
												value={field.value}
												onChange={field.onChange}
												showTitle={true}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="pricingType"
								render={({ field }) => (
									<FormItem>
										<FormControl>
											<PricingTypeSelector
												value={field.value || null}
												onChange={field.onChange}
												showTitle={true}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>
					</div>
				</div>

				{/* 里程碑 */}
				<div className={HH_CARD_FLUSH}>
					<div className={HH_CARD_BODY}>
						<FormField
							control={form.control}
							name="milestones"
							render={({ field }) => (
								<FormItem>
									<FormControl>
										<ProjectMilestoneSelectorModal
											completedMilestones={
												field.value || []
											}
											onMilestonesChange={field.onChange}
											showTitle={true}
										/>
									</FormControl>
									<FormMessage />
								</FormItem>
							)}
						/>
					</div>
				</div>

				{/* 团队招募模块 */}
				{/* <TeamRecruitmentSection form={form} /> */}

				{/* 团队成员 */}
				<div className={HH_CARD_FLUSH}>
					{groupShell("团队成员", "添加团队成员，共同协作开发作品")}
					<div className={HH_CARD_BODY}>
						<FormField
							control={form.control}
							name="teamMembers"
							render={({ field }) => {
								// 将 teamMembers 转换为 TeamMemberSelector 所需的格式
								const selectedMembers = (field.value || []).map(
									(member: any) => ({
										user: {
											id: member.userId,
											name: member.userName || "用户",
											username: member.userUsername || "",
											image: member.userImage || "",
										},
										role: member.role,
									}),
								);

								return (
									<FormItem>
										<FormControl>
											<TeamMemberSelector
												selectedMembers={
													selectedMembers
												}
												onChange={(members) => {
													// 转换回表单所需的格式，保存完整的用户信息
													const teamMembers =
														members.map(
															(member) => ({
																userId: member
																	.user.id,
																role: member.role,
																userName:
																	member.user
																		.name,
																userUsername:
																	member.user
																		.username,
																userImage:
																	member.user
																		.image,
															}),
														);
													field.onChange(teamMembers);
												}}
												currentUserId={currentUserId}
											/>
										</FormControl>
										<FormMessage />
									</FormItem>
								);
							}}
						/>
					</div>
				</div>

				{/* 创作经验分享 */}
				<div className={HH_CARD_FLUSH}>
					{groupShell("经验分享")}
					<div className={HH_CARD_BODY}>
						<FormField
							control={form.control}
							name="creationExperience"
							render={({ field }) => (
								<FormItem>
									<FormLabel>创作经验（可选）</FormLabel>
									<FormControl>
										<Textarea
											{...field}
											placeholder="分享你的创作心得、遇到的挑战、解决方案，或者粘贴相关博客链接..."
											className={cn(
												HH_FIELD_TEXTAREA,
												"min-h-[120px]",
											)}
										/>
									</FormControl>
									<FormDescription>
										支持 Markdown
										格式。鼓励分享创作过程中的思考、挑战和收获，也可以粘贴相关博客或文档链接
									</FormDescription>
									<FormMessage />
								</FormItem>
							)}
						/>
					</div>
				</div>

				<div className="flex gap-3">
					<Button
						type="button"
						variant="outline"
						onClick={handleCancel}
						className={cn(
							HH_BTN_GHOST,
							"border-hh-line shadow-hh hover:bg-hh-fill hover:shadow-none",
						)}
					>
						取消
					</Button>
					<Button
						type="submit"
						disabled={isLoading}
						className={HH_BTN_PRIMARY}
					>
						{isLoading ? "创建中..." : "创建作品"}
					</Button>
				</div>
			</form>
		</Form>
	);
}
