"use client";
import { useRouter } from "@/hooks/router";
import { HH_FIELD_ERROR } from "@/modules/public/organizations/components/huahuo-org-forms";
import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
	HH_BTN_SM,
	HH_CARD,
	HH_GROUP_TITLE,
	HH_H3,
	HH_INPUT,
	HH_META,
	HH_MUTED_TEXT,
	HH_TAG_SOFT,
	HH_TEXTAREA,
} from "@account/organizations/components/huahuo-org-settings";
import { useActiveOrganization } from "@account/organizations/hooks/use-active-organization";
import { organizationListQueryKey } from "@account/organizations/lib/api";
import { TAG_PRESETS } from "@community/lib-shared/utils";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { ImageUpload } from "@community/ui/ui/image-upload";
import { Input } from "@community/ui/ui/input";
// ORG-012（票 B · 诊断 #3）：isPublic 既有 Switch 导出（PrivacySettingsForm 同源）
import { Switch } from "@community/ui/ui/switch";
import { Textarea } from "@community/ui/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { useQueryClient } from "@tanstack/react-query";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod/v4";
import { ContactInfoEditor } from "./ContactInfoEditor";

/**
 * 值表 §10.3 多选 chip `.chips`（B14 huahuo-org-forms.HH_CHIP 同值复写，取值源
 * 唯一：36px 高、横 14px、圆角 999、13px/600；`:checked + span` 底 var(--orange)
 * 字白 = 选中 CTA 橙）。常量模块不跨域 import（B15 域注释同口径）。
 */
const HH_CHIP_BASE =
	"inline-flex h-9 shrink-0 cursor-pointer select-none items-center gap-1 rounded-full border px-3.5 text-[13px] font-semibold whitespace-nowrap transition-colors duration-200 ease-hh outline-none focus-visible:shadow-[var(--hh-focus-ring)]";
const HH_CHIP_SELECTED = "border-transparent bg-hh-primary text-hh-white";
const HH_CHIP_DEFAULT =
	"border-transparent bg-hh-fill text-hh-ink hover:bg-hh-orange-soft hover:text-hh-orange-d";

const formSchema = z.object({
	summary: z.string().optional(),
	description: z.string().optional(),
	location: z.string().optional(),
	tags: z.array(z.string()),
	audienceQrCode: z.string().optional(),
	memberQrCode: z.string().optional(),
	contactInfo: z.string().optional(),
	// ORG-012（票 B · 诊断 #3）：创建表单（EnhancedCreateOrganizationForm）
	// 已支持 isPublic，创建后 settings 无任何切换入口——PUT 通道
	// （router.ts OrganizationUpdateSchema.isPublic）空转。补齐读改写闭环。
	isPublic: z.boolean(),
});

type FormSchema = z.infer<typeof formSchema>;

export function OrganizationCommunityForm() {
	const t = useTranslations();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { activeOrganization } = useActiveOrganization();
	const [newTag, setNewTag] = useState("");
	const [organizationData, setOrganizationData] = useState<any>(null);
	const [dataLoading, setDataLoading] = useState(true);

	const form = useForm<FormSchema>({
		resolver: zodResolver(formSchema),
		defaultValues: {
			summary: "",
			description: "",
			location: "",
			tags: [],
			audienceQrCode: "",
			memberQrCode: "",
			contactInfo: "",
			isPublic: true,
		},
	});

	const selectedTags = form.watch("tags");

	// 获取完整的组织数据
	useEffect(() => {
		if (activeOrganization?.id) {
			fetchOrganizationData(activeOrganization.id);
		}
	}, [activeOrganization?.id]);

	const fetchOrganizationData = async (organizationId: string) => {
		try {
			setDataLoading(true);
			const response = await fetch(
				`/api/organizations/${organizationId}`,
			);
			if (response.ok) {
				const data = await response.json();
				setOrganizationData(data);

				// 更新表单数据
				form.reset({
					summary: data.summary ?? "",
					description: data.description ?? "",
					location: data.location ?? "",
					tags: data.tags ?? [],
					audienceQrCode: data.audienceQrCode ?? "",
					memberQrCode: data.memberQrCode ?? "",
					contactInfo: data.contactInfo ?? "",
					// GET /api/organizations/:id 响应已含 isPublic（实测 a-fullorg.json）
					isPublic: data.isPublic ?? true,
				});
			}
		} catch (error) {
			console.error("Failed to fetch organization data:", error);
		} finally {
			setDataLoading(false);
		}
	};

	const addTag = (tag: string) => {
		if (tag && !selectedTags.includes(tag)) {
			// PV-ORG-004（T-ORG-V32-02 · P059）：补 shouldDirty 与 removeTag
			// 对称——否则只加标签时表单非 dirty、保存钮永不可用
			form.setValue("tags", [...selectedTags, tag], {
				shouldDirty: true,
			});
		}
	};

	const removeTag = (tagToRemove: string) => {
		const newTags = selectedTags.filter((tag) => tag !== tagToRemove);
		form.setValue("tags", newTags, { shouldDirty: true });
	};

	const addCustomTag = () => {
		if (newTag.trim() && !selectedTags.includes(newTag.trim())) {
			addTag(newTag.trim());
			setNewTag("");
		}
	};

	const onSubmit = form.handleSubmit(async (data) => {
		if (!activeOrganization) {
			return;
		}

		try {
			const response = await fetch(
				`/api/organizations/${activeOrganization.id}`,
				{
					method: "PUT",
					headers: {
						"Content-Type": "application/json",
					},
					body: JSON.stringify(data),
				},
			);

			if (!response.ok) {
				throw new Error("Failed to update organization");
			}

			toast.success("组织信息更新成功");

			queryClient.invalidateQueries({
				queryKey: organizationListQueryKey,
			});
			router.refresh();
		} catch {
			toast.error("组织信息更新失败");
		}
	});

	// 值表 §11.4 设置页推导：区块 = .card + `.field label` 13px/700 + `.field small`
	// 12px muted；表单控件全量 HH_INPUT/HH_TEXTAREA（focus 橙边橙环）；预设标签
	// = `.chips`（选中橙底白字）；保存 = `.btn-primary .btn-sm`。
	// fetchOrganizationData/PUT /api/organizations/:id 调用链零改动。
	return (
		<Card className={HH_CARD}>
			<CardHeader>
				<CardTitle className={HH_H3}>社区信息设置</CardTitle>
			</CardHeader>
			<CardContent>
				{dataLoading ? (
					<div className="flex items-center justify-center p-8">
						<div className="h-8 w-8 animate-spin rounded-full border-b-2 border-hh-primary" />
						<span className={cn("ml-2", HH_MUTED_TEXT)}>
							加载中...
						</span>
					</div>
				) : (
					<form
						onSubmit={onSubmit}
						className="grid w-full grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-x-8"
					>
						{/* DARK-R1 D-ORG-02 桌面平铺：长表单单列纵排 → 移动默认单列 +
							单 lg:grid-cols-2（无 sm/md+lg 同属性叠加）；短字段（一句话介绍/
							组织地址）并排，长字段（介绍/标签/二维码/联系方式/隐私行）
							lg:col-span-2 通栏，按钮行通栏右对齐。字段 DOM 顺序、校验与
							提交链路零改动。 */}
						{/* Summary（短字段：桌面与组织地址并排 row1 col1） */}
						<div className="lg:col-start-1 lg:row-start-1">
							<label className={HH_GROUP_TITLE} htmlFor="summary">
								组织一句话介绍
							</label>
							<Input
								id="summary"
								{...form.register("summary")}
								aria-invalid={!!form.formState.errors.summary}
								placeholder="用一句话简洁地介绍你的组织..."
								className={cn("mt-1.5 w-full", HH_INPUT)}
							/>
							{form.formState.errors.summary && (
								<p className={cn("mt-1.5", HH_FIELD_ERROR)}>
									{form.formState.errors.summary.message}
								</p>
							)}
							<p className={cn("mt-1.5", HH_META)}>
								这将在组织列表和首页标题下显示
							</p>
						</div>

						{/* Description（长字段：桌面通栏 row2） */}
						<div className="lg:col-span-2 lg:row-start-2">
							<label
								className={HH_GROUP_TITLE}
								htmlFor="description"
							>
								组织介绍 (支持 Markdown)
							</label>
							<Textarea
								id="description"
								{...form.register("description")}
								aria-invalid={
									!!form.formState.errors.description
								}
								placeholder="描述您的组织，使用 Markdown 格式..."
								rows={6}
								className={cn("mt-1.5 w-full", HH_TEXTAREA)}
							/>
							{form.formState.errors.description && (
								<p className={cn("mt-1.5", HH_FIELD_ERROR)}>
									{form.formState.errors.description.message}
								</p>
							)}
						</div>

						{/* Location（短字段：桌面与一句话介绍并排 row1 col2；DOM 顺序不变） */}
						<div className="lg:col-start-2 lg:row-start-1">
							<label
								className={HH_GROUP_TITLE}
								htmlFor="location"
							>
								组织地址
							</label>
							<Input
								id="location"
								{...form.register("location")}
								aria-invalid={!!form.formState.errors.location}
								placeholder="例如：北京市海淀区中关村 或 线上社区"
								className={cn("mt-1.5 w-full", HH_INPUT)}
							/>
							{form.formState.errors.location && (
								<p className={cn("mt-1.5", HH_FIELD_ERROR)}>
									{form.formState.errors.location.message}
								</p>
							)}
							<p className={cn("mt-1.5", HH_META)}>
								填写组织的主要活动地点或地区
							</p>
						</div>

						{/* Tags（长字段：桌面通栏） */}
						<div className="lg:col-span-2">
							<span className={HH_GROUP_TITLE}>组织标签</span>
							<div className="mt-2 space-y-4">
								{/* Selected tags（值表 §10.5 `.tag`：fill 底 ink 字 + 可移除） */}
								{selectedTags.length > 0 && (
									<div className="flex flex-wrap gap-2">
										{selectedTags.map((tag) => (
											<span
												key={tag}
												className={HH_TAG_SOFT}
											>
												{tag}
												<button
													type="button"
													aria-label={`移除标签 ${tag}`}
													/* G13-D V03：12px 命中区经 -m/p-2.5 扩为 32px，tag 视觉不变 */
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

								{/* Preset tags（值表 §10.3 `.chips`：选中橙底白字） */}
								{Object.entries(TAG_PRESETS).map(
									([category, tags]) => (
										<div key={category}>
											<h4
												className={cn(
													"mb-2",
													HH_GROUP_TITLE,
												)}
											>
												{category}
											</h4>
											<div className="flex flex-wrap gap-2">
												{tags.map((tag) => {
													const isSelected =
														selectedTags.includes(
															tag,
														);
													return (
														<button
															key={tag}
															type="button"
															aria-pressed={
																isSelected
															}
															className={cn(
																HH_CHIP_BASE,
																isSelected
																	? HH_CHIP_SELECTED
																	: HH_CHIP_DEFAULT,
															)}
															onClick={() =>
																isSelected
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

								{/* Custom tag input */}
								<div className="flex flex-col gap-2 sm:flex-row">
									<Input
										placeholder="添加自定义标签..."
										value={newTag}
										onChange={(e) =>
											setNewTag(e.target.value)
										}
										onKeyPress={(e) => {
											if (e.key === "Enter") {
												e.preventDefault();
												addCustomTag();
											}
										}}
										className={cn("flex-1", HH_INPUT)}
									/>
									<Button
										type="button"
										onClick={addCustomTag}
										size="sm"
										variant="outline"
										className={`${HH_BTN_GHOST} ${HH_BTN_SM} w-full sm:w-auto`}
									>
										添加
									</Button>
								</div>
							</div>
						</div>

						{/* QR Codes（桌面通栏容器，内部两码保持 lg 两列） */}
						<div className="grid grid-cols-1 gap-6 lg:col-span-2 lg:grid-cols-2">
							<div>
								<ImageUpload
									label="观众群二维码"
									value={form.watch("audienceQrCode")}
									onChange={(url) =>
										form.setValue("audienceQrCode", url, {
											shouldDirty: true,
										})
									}
									onRemove={() =>
										form.setValue("audienceQrCode", "", {
											shouldDirty: true,
										})
									}
									description="公开展示的微信群二维码，建议尺寸 400x400 像素"
									acceptedFileTypes={[
										"image/jpeg",
										"image/jpg",
										"image/png",
										"image/webp",
									]}
									maxSizeInMB={2}
									bucketType="public"
								/>
							</div>

							<div>
								<ImageUpload
									label="成员群二维码"
									value={form.watch("memberQrCode")}
									onChange={(url) =>
										form.setValue("memberQrCode", url, {
											shouldDirty: true,
										})
									}
									onRemove={() =>
										form.setValue("memberQrCode", "", {
											shouldDirty: true,
										})
									}
									description="仅社区成员可见的微信群二维码，建议尺寸 400x400 像素"
									acceptedFileTypes={[
										"image/jpeg",
										"image/jpg",
										"image/png",
										"image/webp",
									]}
									maxSizeInMB={2}
									bucketType="public"
								/>
							</div>
						</div>

						{/* Contact Info（长字段：桌面通栏） */}
						<div className="lg:col-span-2">
							<ContactInfoEditor
								value={form.watch("contactInfo")}
								onChange={(contactInfo) =>
									form.setValue("contactInfo", contactInfo, {
										shouldDirty: true,
									})
								}
							/>
						</div>

						{/* ORG-012（票 B · 诊断 #3）：公开/隐私切换。文案语义对齐创建表单
							EnhancedCreateOrganizationForm 的 isPublic chip（公开=出现在发现列表，
							私有=仅成员与受邀者可见）；行布局沿用 settings 域 Switch 行
							（PrivacySettingsForm flex justify-between 卡片行）。本页有 layout
							admin 守卫，开关天然仅 owner/admin 可达，PUT 侧 router.ts 亦鉴权。 */}
						<div className="flex flex-row items-center justify-between gap-4 rounded-[14px] border border-hh-line bg-hh-surface p-4 lg:col-span-2">
							<div className="space-y-0.5">
								<label
									className={HH_GROUP_TITLE}
									htmlFor="isPublic"
								>
									公开组织
								</label>
								<p className={cn("mt-1", HH_META)}>
									{form.watch("isPublic")
										? "公开后任何人都可发现并查看本组织，组织将出现在发现列表"
										: "私有组织：不出现在组织列表，仅本组织成员与受邀者可通过链接访问"}
								</p>
							</div>
							<Switch
								id="isPublic"
								checked={form.watch("isPublic")}
								onCheckedChange={(checked) =>
									form.setValue("isPublic", checked, {
										shouldDirty: true,
									})
								}
								aria-label="公开组织"
							/>
						</div>

						{/* 按钮行：桌面通栏右对齐（lg:col-span-2） */}
						<div className="flex justify-end lg:col-span-2">
							<Button
								type="submit"
								size="sm"
								className={`${HH_BTN_PRIMARY} ${HH_BTN_SM} w-full sm:w-auto`}
								disabled={
									form.formState.isSubmitting ||
									!form.formState.isDirty
								}
							>
								{form.formState.isSubmitting
									? "保存中..."
									: "保存设置"}
							</Button>
						</div>
					</form>
				)}
			</CardContent>
		</Card>
	);
}
