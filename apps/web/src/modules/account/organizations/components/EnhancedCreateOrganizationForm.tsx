"use client";

import { useDebounce } from "@/hooks/use-debounce";
import {
	HH_BTN_LG,
	HH_CHIP,
	HH_FIELD_ERROR,
	HH_FIELD_HELP,
	HH_FIELD_LABEL,
	HH_INPUT,
	HH_STEP_CURRENT,
	HH_STEP_DONE,
	HH_STEP_TODO,
	HH_STEP_TRACK_DONE,
	HH_STEP_TRACK_TODO,
	HH_TEXTAREA,
} from "@/modules/public/organizations/components/huahuo-org-forms";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_CHIP_DEFAULT,
	HH_CHIP_SELECTED,
	HH_MUTED_TEXT,
	HH_PAGE_SUB,
	HH_PAGE_TITLE,
	HH_SEC_TITLE,
	HH_TAG_MUTED,
} from "@/modules/public/organizations/components/huahuo-organizations";
import { useActiveOrganization } from "@account/organizations/hooks/use-active-organization";
import {
	organizationListQueryKey,
	useCreateOrganizationMutation,
} from "@account/organizations/lib/api";
import { TAG_PRESETS } from "@community/lib-shared/utils";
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
import { ImageUpload } from "@community/ui/ui/image-upload";
import { Input } from "@community/ui/ui/input";
import { Textarea } from "@community/ui/ui/textarea";

import { useRouter } from "@/hooks/router";
import { cn } from "@community/lib-shared/utils";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { ExternalLink, Link } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";

const formSchema = z.object({
	name: z
		.string()
		.min(3, "组织名称至少需要3个字符")
		.max(32, "组织名称不能超过32个字符"),
	summary: z.string().max(100, "一句话介绍不能超过100个字符").optional(),
	description: z
		.string()
		.min(20, "组织介绍至少需要20个字符")
		.max(1000, "组织介绍不能超过1000个字符"),
	location: z.string().min(2, "请填写组织所在地址"),
	tags: z
		.array(z.string())
		.min(1, "至少需要选择一个标签")
		.max(10, "最多只能选择10个标签"),
	logo: z.string().optional(),
	audienceQrCode: z.string().optional(),
	membershipRequirements: z.string().optional(),
	// OR-2（T-ORG-V32-01）：创建入参支持私有组织（后端缺省公开）
	isPublic: z.boolean(),
});

type FormValues = z.infer<typeof formSchema>;

export function EnhancedCreateOrganizationForm({
	defaultName,
}: {
	defaultName?: string;
}) {
	const t = useTranslations();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { setActiveOrganization } = useActiveOrganization();
	const createOrganizationMutation = useCreateOrganizationMutation();
	const [newTag, setNewTag] = useState("");
	const [slugPreview, setSlugPreview] = useState<string>("");
	const [currentStep, setCurrentStep] = useState(1);

	const form = useForm<FormValues>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			name: defaultName ?? "",
			summary: "",
			description: "",
			location: "",
			tags: [],
			logo: "",
			audienceQrCode: "",
			membershipRequirements: "",
			isPublic: true,
		},
	});

	const selectedTags = form.watch("tags");
	const organizationName = form.watch("name");
	const summary = form.watch("summary");
	const description = form.watch("description");
	const membershipRequirements = form.watch("membershipRequirements");
	const debouncedName = useDebounce(organizationName, 500);

	// Generate slug preview when name changes
	useEffect(() => {
		if (debouncedName && debouncedName.trim().length >= 3) {
			// 生成示例随机slug用于预览
			setSlugPreview(`${Math.random().toString(36).substr(2, 6)}`);
		} else {
			setSlugPreview("");
		}
	}, [debouncedName]);

	const addTag = (tag: string) => {
		if (tag && !selectedTags.includes(tag) && selectedTags.length < 10) {
			form.setValue("tags", [...selectedTags, tag]);
		}
	};

	const removeTag = (tagToRemove: string) => {
		form.setValue(
			"tags",
			selectedTags.filter((tag) => tag !== tagToRemove),
		);
	};

	const addCustomTag = () => {
		if (
			newTag.trim() &&
			!selectedTags.includes(newTag.trim()) &&
			selectedTags.length < 10
		) {
			addTag(newTag.trim());
			setNewTag("");
		}
	};

	const onSubmit = form.handleSubmit(async (data) => {
		try {
			const response = await fetch("/api/organizations/create", {
				method: "POST",
				headers: {
					"Content-Type": "application/json",
				},
				body: JSON.stringify(data),
			});

			if (!response.ok) {
				const error = await response.json();
				throw new Error(
					error.message || "Failed to create organization",
				);
			}

			const newOrganization = await response.json();

			await setActiveOrganization(newOrganization.slug);

			await queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});

			toast.success("组织创建成功！");
			router.replace(`/orgs/${newOrganization.slug}`);
		} catch (e) {
			console.error("Create organization error:", e);
			toast.error(
				e instanceof Error ? e.message : "创建组织失败，请重试",
			);
		}
	});

	// 计算当前步骤
	const watchedValues = form.watch();
	useEffect(() => {
		if (
			watchedValues.name &&
			watchedValues.description &&
			watchedValues.location &&
			watchedValues.tags.length > 0
		) {
			setCurrentStep(4);
		} else if (watchedValues.tags.length > 0) {
			setCurrentStep(3);
		} else if (
			watchedValues.name &&
			watchedValues.description &&
			watchedValues.location
		) {
			setCurrentStep(2);
		} else {
			setCurrentStep(1);
		}
	}, [
		watchedValues.name,
		watchedValues.description,
		watchedValues.location,
		watchedValues.tags,
	]);

	return (
		// 桌面平铺：lg 档放宽版心（单 lg:N 档，X-8 禁令合规；390 移动仍 max-w-2xl 单列）。
		// 注意：本组件由 new-organization 页的 max-w-2xl 容器包裹，页级版心未放宽前
		// lg:max-w-4xl 不生效（已上报域级，页文件不在本票白名单）
		<div className="mx-auto w-full max-w-2xl lg:max-w-4xl">
			{/* 进度指示器（值表 §11.3：复用 §10.7 .stagebar 语言——已完成 ink、当前 orange、未到 fill） */}
			<div className="mb-8">
				<div className="flex items-center justify-between mb-4">
					{[1, 2, 3, 4].map((step, index) => (
						<div key={step} className="flex items-center flex-1">
							<div
								className={cn(
									"flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold transition-colors duration-200",
									step < currentStep
										? HH_STEP_DONE
										: step === currentStep
											? HH_STEP_CURRENT
											: HH_STEP_TODO,
								)}
							>
								{step}
							</div>
							{index < 3 && (
								<div
									className={cn(
										"mx-2 h-0.5 flex-1 rounded-full transition-colors duration-200",
										step < currentStep
											? HH_STEP_TRACK_DONE
											: HH_STEP_TRACK_TODO,
									)}
								/>
							)}
						</div>
					))}
				</div>
				<div className="flex justify-between text-xs text-hh-muted">
					<span>基础信息</span>
					<span>标签选择</span>
					<span>视觉内容</span>
					<span>社区管理</span>
				</div>
			</div>

			<div className="text-center mb-8">
				<h1 className={HH_PAGE_TITLE}>创建社区组织</h1>
				<p className={cn(HH_PAGE_SUB, "mt-2")}>
					填写详细信息来创建一个专业的社区组织，让更多人了解和加入你的社区
				</p>
			</div>

			<Form {...form}>
				<form onSubmit={onSubmit} className="space-y-8">
					{/* 基础信息（桌面 lg 档两列平铺：短字段并排、介绍/地址通栏；移动 1 列不变。
						X-8 禁令合规：仅「默认 + 单 lg:N」，无 sm:/md: 同属性叠加。
						字段顺序、校验、提交逻辑零变化） */}
					<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
						<div className="border-b border-hh-line pb-2 lg:col-span-2">
							<h2
								className={cn(
									HH_SEC_TITLE,
									"flex items-center",
								)}
							>
								<div className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hh-ink text-xs font-bold text-hh-white">
									1
								</div>
								基础信息
							</h2>
							<p className={cn(HH_MUTED_TEXT, "ml-9 mt-1")}>
								基本的组织信息，包括名称、介绍和地址
							</p>
						</div>

						<FormField
							control={form.control}
							name="name"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_FIELD_LABEL}>
										组织名称{" "}
										<span className="text-hh-orange">
											*
										</span>
									</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder="输入组织名称"
											className={HH_INPUT}
										/>
									</FormControl>
									<FormDescription className={HH_FIELD_HELP}>
										这是你的组织对外展示的名称
									</FormDescription>

									{/* Slug预览 */}
									{organizationName &&
										organizationName.trim().length >= 3 && (
											<div className="mt-3 rounded-[14px] border border-hh-line bg-hh-orange-soft p-3">
												<div className="flex items-center gap-2 text-sm">
													<Link className="h-4 w-4 text-hh-orange-d" />
													<span className="font-bold text-hh-orange-d">
														URL预览:
													</span>
												</div>
												<div className="mt-1">
													<code className="rounded-[8px] border border-hh-line bg-hh-surface px-2 py-1 text-sm text-hh-orange-d">
														/orgs/
														{slugPreview ||
															"abc123"}
													</code>
												</div>
												<div className="mt-2 flex items-center gap-1 text-xs text-hh-orange-d">
													<ExternalLink className="h-3 w-3" />
													<span>
														将自动生成6位短链接，用户可通过此链接访问组织页面
													</span>
												</div>
											</div>
										)}

									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="summary"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_FIELD_LABEL}>
										一句话介绍
									</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder="用一句话简洁地介绍你的组织..."
											maxLength={100}
											className={HH_INPUT}
										/>
									</FormControl>
									<FormDescription className={HH_FIELD_HELP}>
										简洁的一句话介绍，将在组织列表和首页显示
										<span className="ml-2 text-xs text-hh-muted">
											({(summary || "").length}/100)
										</span>
									</FormDescription>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="description"
							render={({ field }) => (
								<FormItem className="lg:col-span-2">
									<FormLabel className={HH_FIELD_LABEL}>
										组织介绍{" "}
										<span className="text-hh-orange">
											*
										</span>
									</FormLabel>
									<FormControl>
										<Textarea
											{...field}
											placeholder="详细介绍你的组织，包括组织的目标、活动内容、文化特色等..."
											rows={4}
											maxLength={1000}
											className={HH_TEXTAREA}
										/>
									</FormControl>
									<FormDescription className={HH_FIELD_HELP}>
										支持 Markdown 格式，至少20个字符
										<span className="ml-2 text-xs text-hh-muted">
											({(description || "").length}/1000)
										</span>
									</FormDescription>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="location"
							render={({ field }) => (
								<FormItem className="lg:col-span-2">
									<FormLabel className={HH_FIELD_LABEL}>
										组织地址{" "}
										<span className="text-hh-orange">
											*
										</span>
									</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder="例如：北京市海淀区中关村 或 线上社区"
											className={HH_INPUT}
										/>
									</FormControl>
									<FormDescription className={HH_FIELD_HELP}>
										填写组织的主要活动地点或地区
									</FormDescription>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>
					</div>

					{/* 标签选择 */}
					<div className="space-y-4">
						<div className="border-b border-hh-line pb-2">
							<h2
								className={cn(
									HH_SEC_TITLE,
									"flex items-center",
								)}
							>
								<div className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hh-ink text-xs font-bold text-hh-white">
									2
								</div>
								标签选择
							</h2>
							<p className={cn(HH_MUTED_TEXT, "ml-9 mt-1")}>
								选择合适的标签帮助他人更好地发现你的组织
							</p>
						</div>
						<FormField
							control={form.control}
							name="tags"
							render={() => (
								<FormItem>
									<FormLabel className={HH_FIELD_LABEL}>
										组织标签{" "}
										<span className="text-hh-orange">
											*
										</span>
									</FormLabel>
									<FormDescription className={HH_FIELD_HELP}>
										选择标签帮助他人更好地发现你的组织（至少1个，最多10个）
									</FormDescription>

									{/* 已选标签 */}
									{selectedTags.length > 0 && (
										<div className="flex flex-wrap gap-2 rounded-[14px] bg-hh-fill p-3">
											{selectedTags.map((tag) => (
												<span
													key={tag}
													className={HH_TAG_MUTED}
												>
													{tag}
													{/* G13-D V03/V08：X 由裸 svg 改为 button（独立命中 + accessible name + 键盘可达），-m/p-2.5 把 12px 图标扩成 32px 命中区且不改 tag 视觉 */}
													<button
														type="button"
														aria-label={`移除标签 ${tag}`}
														className="inline-flex size-8 -m-2.5 cursor-pointer items-center justify-center rounded-full text-hh-muted transition-colors duration-150 hover:text-hh-ink focus-visible:outline-none focus-visible:shadow-[var(--hh-focus-ring)]"
														onClick={(e) => {
															e.preventDefault();
															e.stopPropagation();
															removeTag(tag);
														}}
													>
														<X className="h-3 w-3" />
													</button>
												</span>
											))}
										</div>
									)}

									{/* 预设标签 */}
									<div className="space-y-6">
										{Object.entries(TAG_PRESETS).map(
											([category, tags]) => (
												<div
													key={category}
													className="rounded-[14px] bg-hh-fill p-4"
												>
													<h4 className="mb-3 text-sm font-bold text-hh-ink">
														{category}
													</h4>
													<div className="flex flex-wrap gap-2">
														{tags.map((tag) => {
															const selected =
																selectedTags.includes(
																	tag,
																);
															return (
																<button
																	key={tag}
																	type="button"
																	className={cn(
																		HH_CHIP,
																		selected
																			? HH_CHIP_SELECTED
																			: HH_CHIP_DEFAULT,
																	)}
																	onClick={() =>
																		selected
																			? removeTag(
																					tag,
																				)
																			: addTag(
																					tag,
																				)
																	}
																>
																	{tag}
																</button>
															);
														})}
													</div>
												</div>
											),
										)}
									</div>

									{/* 自定义标签 */}
									{selectedTags.length < 10 && (
										<div className="rounded-[14px] border border-hh-line bg-hh-fill p-4">
											<h4 className="mb-3 text-sm font-bold text-hh-ink">
												添加自定义标签
											</h4>
											<div className="flex gap-3">
												<Input
													placeholder="输入自定义标签..."
													value={newTag}
													onChange={(e) =>
														setNewTag(
															e.target.value,
														)
													}
													onKeyPress={(e) => {
														if (e.key === "Enter") {
															e.preventDefault();
															addCustomTag();
														}
													}}
													className={cn(
														HH_INPUT,
														"flex-1",
													)}
												/>
												<Button
													type="button"
													onClick={addCustomTag}
													variant="outline"
													className={cn(
														HH_BTN_GHOST,
														"whitespace-nowrap",
													)}
												>
													添加
												</Button>
											</div>
										</div>
									)}

									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>
					</div>

					{/* 视觉内容 */}
					<div className="space-y-6">
						<div className="border-b border-hh-line pb-2">
							<h2
								className={cn(
									HH_SEC_TITLE,
									"flex items-center",
								)}
							>
								<div className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hh-ink text-xs font-bold text-hh-white">
									3
								</div>
								视觉内容
							</h2>
							<p className={cn(HH_MUTED_TEXT, "ml-9 mt-1")}>
								上传组织标识，提升品牌形象
							</p>
						</div>

						<FormField
							control={form.control}
							name="logo"
							render={({ field }) => (
								<FormItem>
									<FormControl>
										<ImageUpload
											label="组织 Logo"
											description="建议使用正方形图片，将作为组织的标识在各处展示。可稍后在设置中上传。"
											value={field.value}
											onChange={field.onChange}
											onRemove={() => field.onChange("")}
											aspectRatio="square"
											moderationMode="avatar"
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>
					</div>

					{/* 社区管理（桌面 lg 档两列平铺：二维码上传通栏、加入条件+可见性并排；
						DOM 顺序=视觉顺序不变，X-8 禁令合规） */}
					<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
						<div className="border-b border-hh-line pb-2 lg:col-span-2">
							<h2
								className={cn(
									HH_SEC_TITLE,
									"flex items-center",
								)}
							>
								<div className="mr-3 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-hh-ink text-xs font-bold text-hh-white">
									4
								</div>
								社区管理
							</h2>
							<p className={cn(HH_MUTED_TEXT, "ml-9 mt-1")}>
								设置社区管理相关信息
							</p>
						</div>

						<FormField
							control={form.control}
							name="audienceQrCode"
							render={({ field }) => (
								<FormItem className="lg:col-span-2">
									<FormControl>
										<ImageUpload
											label="观众群二维码"
											description="用于新用户加入的微信群二维码或其他公开的联系方式（如微信二维码），将公开展示"
											value={field.value}
											onChange={field.onChange}
											onRemove={() => field.onChange("")}
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="membershipRequirements"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_FIELD_LABEL}>
										加入条件
									</FormLabel>
									<FormControl>
										<Textarea
											{...field}
											placeholder="描述加入组织的条件和要求，例如：技能要求、活跃度要求等..."
											rows={3}
											maxLength={500}
											className={HH_TEXTAREA}
										/>
									</FormControl>
									<FormDescription className={HH_FIELD_HELP}>
										支持 Markdown 格式，留空表示无特殊要求
										<span className="ml-2 text-xs text-hh-muted">
											(
											{
												(membershipRequirements || "")
													.length
											}
											/500)
										</span>
									</FormDescription>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>

						{/* OR-2（T-ORG-V32-01）：公开/私有开关（默认公开）——
							私有组织不出现在发现列表，仅成员与受邀者可见；
							选项语言复用 §10.3 chip（选中 orange 底白字） */}
						<FormField
							control={form.control}
							name="isPublic"
							render={({ field }) => (
								<FormItem>
									<FormLabel className={HH_FIELD_LABEL}>
										组织可见性
									</FormLabel>
									<FormDescription className={HH_FIELD_HELP}>
										{field.value
											? "公开组织：所有人可见，出现在组织列表，可申请加入"
											: "私有组织：不出现在组织列表，仅本组织成员与受邀者可通过链接访问"}
									</FormDescription>
									<FormControl>
										<div className="flex gap-2">
											{[
												{
													value: true,
													label: "公开组织",
												},
												{
													value: false,
													label: "私有组织",
												},
											].map((option) => (
												<button
													key={String(option.value)}
													type="button"
													className={cn(
														HH_CHIP,
														field.value ===
															option.value
															? HH_CHIP_SELECTED
															: HH_CHIP_DEFAULT,
													)}
													onClick={() =>
														field.onChange(
															option.value,
														)
													}
												>
													{option.label}
												</button>
											))}
										</div>
									</FormControl>
									<FormMessage className={HH_FIELD_ERROR} />
								</FormItem>
							)}
						/>
					</div>

					<div className="flex gap-4 pt-6">
						<Button
							type="button"
							variant="outline"
							onClick={() => router.back()}
							className={cn(HH_BTN_GHOST, "flex-1")}
						>
							取消
						</Button>
						<Button
							type="submit"
							disabled={form.formState.isSubmitting}
							className={cn(HH_BTN_PRIMARY, HH_BTN_LG, "flex-1")}
						>
							{form.formState.isSubmitting
								? "创建中..."
								: "创建组织"}
						</Button>
					</div>
				</form>
			</Form>
		</div>
	);
}
