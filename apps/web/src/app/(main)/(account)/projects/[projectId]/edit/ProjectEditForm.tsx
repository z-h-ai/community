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
import { type SubmitHandler, useForm } from "react-hook-form";
import { z } from "zod/v4";
import { ProjectMilestoneSelectorModal } from "../../create/ProjectMilestoneSelectorModal";
import { ProjectStageSelector } from "../../create/ProjectStageSelector";
import { TeamRecruitmentSection } from "../../create/TeamRecruitmentSection";

const projectEditSchema = z.object({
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
		.min(1, "Project description is required")
		.max(1000, "Description too long"),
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
	screenshots: z.array(z.string()).default([]),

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

	// Settings
	featured: z.boolean().default(false),
});

type ProjectEditValues = z.infer<typeof projectEditSchema>;

interface ProjectEditFormProps {
	project: any;
	onSubmit: (data: any) => Promise<void>;
	isLoading: boolean;
}

/**
 * P061 编辑作品表单（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉：与 P062 同一 §11.3 长表单语言（分组卡 + `.input` 橙 focus/err、
 * D-7 错误橙——旧 `text-red-600` 截图提示改 orange-d）；必填星号橙系。
 *
 * 红线零改动：defaultValues 字段回填（title/subtitle/description/url/
 * demoVideoUrl/screenshots/projectTags/stage/pricingType/milestones/团队
 * 招募组/creationExperience/featured 的 `project.x || 默认` 口径逐字段原样）、
 * zod schema、handleSubmit PUT payload、取消 window.history.back() 全部不变；
 * 非所有者拒绝语义在服务端（404）与页面层 fetch 失败 → router.push("/projects")，
 * 本组件不触碰该路径。
 */
export function ProjectEditForm({
	project,
	onSubmit,
	isLoading,
}: ProjectEditFormProps) {
	const form = useForm({
		resolver: zodResolver(projectEditSchema),
		defaultValues: {
			// Basic information
			title: project.title || "",
			subtitle: project.subtitle || "",
			description: project.description || "",
			url: project.url || "",
			demoVideoUrl: project.demoVideoUrl || "",

			// Media
			screenshots: project.screenshots || [],

			// Classification
			projectTags: project.projectTags || [],
			stage: project.stage || ProjectStage.IDEA_VALIDATION,
			pricingType: project.pricingType || null,

			// Milestones
			milestones: project.milestones || [],

			// Team recruitment
			isRecruiting: project.isRecruiting || false,
			recruitmentStatus: project.recruitmentStatus || "",
			recruitmentTags: project.recruitmentTags || [],
			teamDescription: project.teamDescription || "",
			teamSkills: Array.isArray(project.teamSkills)
				? project.teamSkills.join(", ")
				: project.teamSkills || "",
			teamSize: project.teamSize || null,
			contactInfo: project.contactInfo || "",

			// Creation experience
			creationExperience: project.creationExperience || "",

			// Settings
			featured: project.featured || false,
		},
	});

	const handleSubmit: SubmitHandler<ProjectEditValues> = async (data) => {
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

			// Settings
			featured: data.featured,
		};

		await onSubmit(projectData);
	};

	return (
		<Form {...form}>
			<form
				onSubmit={form.handleSubmit(handleSubmit)}
				className="space-y-6"
			>
				{/* 基础信息 */}
				<div className={HH_CARD_FLUSH}>
					<div className={HH_CARD_HEAD}>
						<h3 className={HH_H3}>基础信息</h3>
					</div>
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
										<FormLabel>作品描述 *</FormLabel>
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
											详细介绍作品的功能和价值，支持Markdown格式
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
					<div className={HH_CARD_HEAD}>
						<h3 className={HH_H3}>媒体资源</h3>
					</div>
					<div className={HH_CARD_BODY}>
						<div className="space-y-4">
							<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
								<FormField
									control={form.control}
									name="url"
									render={({ field }) => (
										<FormItem>
											<FormLabel>
												作品链接（可选）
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
										<FormDescription
											className={HH_DANGER_TEXT}
										>
											至少需要上传一张作品截图作为展示图片
										</FormDescription>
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
						</div>
					</div>
				</div>

				{/* 分类和标签 */}
				<div className={HH_CARD_FLUSH}>
					<div className={HH_CARD_HEAD}>
						<h3 className={HH_H3}>分类和标签</h3>
					</div>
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
				<TeamRecruitmentSection form={form} />

				{/* 创作经验分享 */}
				<div className={HH_CARD_FLUSH}>
					<div className={HH_CARD_HEAD}>
						<div>
							<h3 className={HH_H3}>创作经验分享</h3>
							<p className={cn(HH_MUTED_TEXT_EMPTY, "mt-1")}>
								分享你在创作这个作品过程中的心得感悟（可选）
							</p>
						</div>
					</div>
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
						onClick={() => window.history.back()}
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
						{isLoading ? "更新中..." : "更新作品"}
					</Button>
				</div>
			</form>
		</Form>
	);
}
