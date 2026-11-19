"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_CARD_BODY,
	HH_CARD_FLUSH,
	HH_CARD_HEAD,
	HH_FIELD_HELP,
	HH_FIELD_LABEL,
	HH_H3,
} from "@/modules/account/events/components/huahuo-events";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import { Checkbox } from "@community/ui/ui/checkbox";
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
import { Label } from "@community/ui/ui/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@community/ui/ui/select";
import { Textarea } from "@community/ui/ui/textarea";
import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod/v4";

export interface EventSeriesFormOrganization {
	id: string;
	name: string;
}

export interface EventSeriesFormValues {
	title: string;
	slug: string;
	description: string;
	richContent: string;
	coverImage: string;
	logoImage: string;
	tags: string;
	organizationId: string;
	isActive: boolean;
}

export interface EventSeriesSubmitPayload {
	title: string;
	slug?: string;
	description?: string;
	richContent?: string;
	coverImage?: string;
	logoImage?: string;
	tags: string[];
	organizationId: string | null;
	isActive: boolean;
}

interface EventSeriesFormProps {
	mode: "create" | "edit";
	organizations: EventSeriesFormOrganization[];
	initialValues?: Partial<EventSeriesFormValues>;
	isSubmitting?: boolean;
	onSubmit: (payload: EventSeriesSubmitPayload) => void;
	onCancel: () => void;
}

/**
 * P038/P037 系列表单（花火形态）· 工单 IMPL-R1-05
 *
 * 视觉真值：docs/design-system/rules/huahuo-derived-v1.md（值表）+ auth 域
 * EmailLoginForm（IMPL-R2-02 已签收）的 useFormField 接线模式同构：
 * - 输入（§10.3 .input）：高 44px、左右 14px、圆角 14px、1px line、底 --bg；
 *   focus 边 --orange + 环 rgba(217,119,87,.15) + 底 --surface；错误态
 *   （§10.3 .input.err）边 --orange + 底 --orange-soft，经 FormControl 的
 *   aria-invalid 驱动（共享 Input/Textarea/SelectTrigger 禁改，页侧类覆写）。
 * - 字段（§10.3 .field）：label 13px/700（错误态随 data-error 换 --orange-d）、
 *   说明 small 12px muted、错误文案 13px --orange-d（压掉 FormMessage 的
 *   destructive 红——花火无红色系）。
 * - 表单（§10.3 .form）：gap 18px；卡壳沿用 B06 卡头/卡体语言
 *   （HH_CARD_FLUSH + HH_CARD_HEAD + HH_CARD_BODY）。
 * - 主操作（§10.1）：橙胶囊（HH_BTN_PRIMARY）；次操作 ghost（HH_BTN_GHOST）。
 * - 提交 payload / 组织归属 / isActive 语义零改动；仅把 useState 受控改为
 *   react-hook-form + zod（必填拦截从 HTML5 静默阻断改为字段级错误反馈，
 *   即 P038 页卡要求的「校验必填和表单错误反馈」）。
 */
const HH_FIELD_INPUT =
	"h-11 rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-[15px] text-hh-ink placeholder:text-hh-muted shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";
const HH_FIELD_TEXTAREA =
	"min-h-24 rounded-[14px] border-hh-line bg-hh-bg px-3.5 py-3 text-[15px] leading-[1.6] text-hh-ink placeholder:text-hh-muted shadow-none focus-visible:border-hh-orange focus-visible:bg-hh-surface focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15";
const HH_FIELD_SELECT =
	"h-11 w-full rounded-[14px] border-hh-line bg-hh-bg px-3.5 text-[15px] text-hh-ink shadow-none focus-visible:border-hh-orange focus-visible:ring-hh-orange/15 aria-invalid:border-hh-orange aria-invalid:bg-hh-orange-soft aria-invalid:ring-hh-orange/15 data-[placeholder]:text-hh-muted";
const HH_FIELD_CHECKBOX =
	"border-hh-line data-[state=checked]:border-hh-primary data-[state=checked]:bg-hh-primary data-[state=checked]:text-hh-white";
const HH_FIELD_MESSAGE = "text-[13px] text-hh-orange-d";

const formSchema = z.object({
	title: z.string().min(1, "请输入系列名称").max(120, "系列名称最长 120 字"),
	slug: z.string(),
	description: z.string(),
	richContent: z.string(),
	coverImage: z.string(),
	logoImage: z.string(),
	tags: z.string(),
	organizationId: z.string(),
	isActive: z.boolean(),
});

type FormSchemaValues = z.infer<typeof formSchema>;

const DEFAULT_VALUES: FormSchemaValues = {
	title: "",
	slug: "",
	description: "",
	richContent: "",
	coverImage: "",
	logoImage: "",
	tags: "",
	organizationId: "none",
	isActive: true,
};

export function EventSeriesForm({
	mode,
	organizations,
	initialValues,
	isSubmitting = false,
	onSubmit,
	onCancel,
}: EventSeriesFormProps) {
	const mergedInitialValues = useMemo(
		() => ({
			...DEFAULT_VALUES,
			...initialValues,
		}),
		[initialValues],
	);

	const form = useForm<FormSchemaValues>({
		resolver: zodResolver(formSchema),
		defaultValues: mergedInitialValues,
	});

	// 编辑态：详情异步到达后回填（与旧 useState 版同一时机语义）
	useEffect(() => {
		form.reset(mergedInitialValues);
	}, [form, mergedInitialValues]);

	return (
		<Form {...form}>
			<form
				onSubmit={form.handleSubmit((values) => {
					onSubmit({
						title: values.title.trim(),
						slug: values.slug.trim() || undefined,
						description: values.description.trim() || undefined,
						richContent: values.richContent.trim() || undefined,
						coverImage: values.coverImage.trim() || undefined,
						logoImage: values.logoImage.trim() || undefined,
						tags: values.tags
							.split(",")
							.map((tag) => tag.trim())
							.filter(Boolean),
						organizationId:
							values.organizationId === "none"
								? null
								: values.organizationId,
						isActive: values.isActive,
					});
				})}
				className="flex flex-col gap-6"
			>
				<div className={HH_CARD_FLUSH}>
					<div className={HH_CARD_HEAD}>
						<h2 className={HH_H3}>
							{mode === "create"
								? "创建系列活动"
								: "编辑系列活动"}
						</h2>
					</div>
					<div
						className={cn(HH_CARD_BODY, "flex flex-col gap-[18px]")}
					>
						<FormField
							control={form.control}
							name="title"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_FIELD_LABEL}>
										系列名称 *
									</FormLabel>
									<FormControl>
										<Input
											id="series-title"
											maxLength={120}
											className={HH_FIELD_INPUT}
											placeholder="例如：AI 创业每周分享"
											{...field}
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_MESSAGE} />
								</FormItem>
							)}
						/>

						<div className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
							<FormField
								control={form.control}
								name="slug"
								render={({ field }) => (
									<FormItem className="gap-2">
										<FormLabel className={HH_FIELD_LABEL}>
											Slug（可选）
										</FormLabel>
										<FormControl>
											<Input
												id="series-slug"
												className={HH_FIELD_INPUT}
												placeholder="留空自动生成"
												{...field}
											/>
										</FormControl>
										<FormDescription
											className={HH_FIELD_HELP}
										>
											留空将根据系列名称自动生成
										</FormDescription>
										<FormMessage
											className={HH_FIELD_MESSAGE}
										/>
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="organizationId"
								render={({ field }) => (
									<FormItem className="gap-2">
										<FormLabel className={HH_FIELD_LABEL}>
											归属主办方
										</FormLabel>
										<FormControl>
											<Select
												value={field.value}
												onValueChange={field.onChange}
											>
												<SelectTrigger
													id="series-org"
													className={HH_FIELD_SELECT}
												>
													<SelectValue placeholder="选择归属（可选）" />
												</SelectTrigger>
												<SelectContent className="rounded-[14px] border-hh-line bg-hh-surface shadow-hh-lg">
													<SelectItem
														value="none"
														className="rounded-[10px] text-[15px] text-hh-ink data-[highlighted]:bg-hh-fill data-[highlighted]:text-hh-ink"
													>
														个人主办
													</SelectItem>
													{organizations.map(
														(organization) => (
															<SelectItem
																key={
																	organization.id
																}
																value={
																	organization.id
																}
																className="rounded-[10px] text-[15px] text-hh-ink data-[highlighted]:bg-hh-fill data-[highlighted]:text-hh-ink"
															>
																{
																	organization.name
																}
															</SelectItem>
														),
													)}
												</SelectContent>
											</Select>
										</FormControl>
										<FormMessage
											className={HH_FIELD_MESSAGE}
										/>
									</FormItem>
								)}
							/>
						</div>

						<FormField
							control={form.control}
							name="description"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_FIELD_LABEL}>
										简介
									</FormLabel>
									<FormControl>
										<Textarea
											id="series-description"
											rows={3}
											className={HH_FIELD_TEXTAREA}
											placeholder="一句话介绍这个系列活动"
											{...field}
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_MESSAGE} />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="richContent"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_FIELD_LABEL}>
										详细介绍（可选）
									</FormLabel>
									<FormControl>
										<Textarea
											id="series-rich-content"
											rows={6}
											className={HH_FIELD_TEXTAREA}
											placeholder="可用于介绍系列背景、常见议题、参与方式等"
											{...field}
										/>
									</FormControl>
									<FormMessage className={HH_FIELD_MESSAGE} />
								</FormItem>
							)}
						/>

						<div className="grid grid-cols-1 gap-[18px] md:grid-cols-2">
							<FormField
								control={form.control}
								name="coverImage"
								render={({ field }) => (
									<FormItem className="gap-2">
										<FormLabel className={HH_FIELD_LABEL}>
											封面图 URL
										</FormLabel>
										<FormControl>
											<Input
												id="series-cover"
												className={HH_FIELD_INPUT}
												placeholder="https://..."
												{...field}
											/>
										</FormControl>
										<FormMessage
											className={HH_FIELD_MESSAGE}
										/>
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="logoImage"
								render={({ field }) => (
									<FormItem className="gap-2">
										<FormLabel className={HH_FIELD_LABEL}>
											Logo URL
										</FormLabel>
										<FormControl>
											<Input
												id="series-logo"
												className={HH_FIELD_INPUT}
												placeholder="https://..."
												{...field}
											/>
										</FormControl>
										<FormMessage
											className={HH_FIELD_MESSAGE}
										/>
									</FormItem>
								)}
							/>
						</div>

						<FormField
							control={form.control}
							name="tags"
							render={({ field }) => (
								<FormItem className="gap-2">
									<FormLabel className={HH_FIELD_LABEL}>
										标签（逗号分隔）
									</FormLabel>
									<FormControl>
										<Input
											id="series-tags"
											className={HH_FIELD_INPUT}
											placeholder="AI, 创业, 分享"
											{...field}
										/>
									</FormControl>
									<FormDescription className={HH_FIELD_HELP}>
										多个标签用英文逗号分隔，最多展示前 3 个
									</FormDescription>
									<FormMessage className={HH_FIELD_MESSAGE} />
								</FormItem>
							)}
						/>

						<FormField
							control={form.control}
							name="isActive"
							render={({ field }) => (
								<FormItem className="flex flex-row items-center gap-2.5 space-y-0">
									<FormControl>
										<Checkbox
											id="series-active"
											checked={field.value}
											onCheckedChange={(checked) =>
												field.onChange(Boolean(checked))
											}
											className={HH_FIELD_CHECKBOX}
										/>
									</FormControl>
									<Label
										htmlFor="series-active"
										className={HH_FIELD_LABEL}
									>
										公开显示该系列
									</Label>
								</FormItem>
							)}
						/>
					</div>
				</div>

				<div className="flex flex-wrap justify-end gap-3">
					<Button
						type="button"
						variant="outline"
						onClick={onCancel}
						disabled={isSubmitting}
						className={HH_BTN_GHOST}
					>
						取消
					</Button>
					<Button
						type="submit"
						disabled={isSubmitting}
						className={HH_BTN_PRIMARY}
					>
						{isSubmitting
							? "提交中..."
							: mode === "create"
								? "创建系列"
								: "保存修改"}
					</Button>
				</div>
			</form>
		</Form>
	);
}
