"use client";

import {
	HH_CARD_BODY,
	HH_CARD_FLUSH,
	HH_CARD_HEAD,
	HH_CARD_SOFT,
	HH_CHIP_DEFAULT,
	HH_CHIP_SELECTED,
	HH_FIELD_INPUT,
	HH_FIELD_TEXTAREA,
	HH_H3,
	HH_MUTED_TEXT_EMPTY,
	HH_TAG,
} from "@/modules/public/projects/components/huahuo-projects";
import { cn } from "@community/lib-shared/utils";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	FormControl,
	FormDescription,
	FormField,
	FormItem,
	FormLabel,
	FormMessage,
} from "@community/ui/ui/form";
import { Input } from "@community/ui/ui/input";
import { Label } from "@community/ui/ui/label";
import { Switch } from "@community/ui/ui/switch";
import { Textarea } from "@community/ui/ui/textarea";
import { Mail, MessageCircle, Plus, Users, X } from "lucide-react";
import { useState } from "react";

// 招募岗位标签选项
const RECRUITMENT_TAG_OPTIONS = [
	"#寻求联合创始人",
	"#招募技术合伙人",
	"#寻找运营伙伴",
	"#招募设计师",
	"#寻求投资人",
	"#招募前端开发",
	"#招募后端开发",
	"#招募产品经理",
	"#寻找营销专家",
	"#招募数据分析师",
	"#寻求技术顾问",
	"#招募UI/UX设计师",
];

interface TeamRecruitmentSectionProps {
	form: any;
}

/**
 * P061/P062 团队招募分组（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉：旧蓝渐变（from-blue-50/indigo-50/blue-200、blue-600 选中 chip）弃用，
 * 走 §11.3 分组卡 + §10.3 chip 语言（选中 orange 底白字、默认 fill 底 muted 字）
 * + `.input` 花火基类；开关行 `.card.soft`。
 *
 * 行为零改动：RECRUITMENT_TAG_OPTIONS、最多 5 个的上限判定、自定义 #标签
 * 规范化、form.setValue/watch 全部原样。
 */
export function TeamRecruitmentSection({ form }: TeamRecruitmentSectionProps) {
	const [customRecruitmentTag, setCustomRecruitmentTag] = useState("");

	const isRecruiting = form.watch("isRecruiting");
	const selectedRecruitmentTags = form.watch("recruitmentTags") || [];

	const handleToggleRecruitmentTag = (tag: string) => {
		const currentTags = selectedRecruitmentTags;
		if (currentTags.includes(tag)) {
			form.setValue(
				"recruitmentTags",
				currentTags.filter((t: string) => t !== tag),
			);
		} else {
			if (currentTags.length < 5) {
				// 最多5个招募标签
				form.setValue("recruitmentTags", [...currentTags, tag]);
			}
		}
	};

	const handleAddCustomRecruitmentTag = () => {
		const trimmedTag = customRecruitmentTag.trim();
		if (
			trimmedTag &&
			!selectedRecruitmentTags.includes(trimmedTag) &&
			selectedRecruitmentTags.length < 5
		) {
			const tagWithHash = trimmedTag.startsWith("#")
				? trimmedTag
				: `#${trimmedTag}`;
			form.setValue("recruitmentTags", [
				...selectedRecruitmentTags,
				tagWithHash,
			]);
			setCustomRecruitmentTag("");
		}
	};

	const handleRemoveRecruitmentTag = (tag: string) => {
		form.setValue(
			"recruitmentTags",
			selectedRecruitmentTags.filter((t: string) => t !== tag),
		);
	};

	return (
		<div className={HH_CARD_FLUSH}>
			<div className={HH_CARD_HEAD}>
				<Users className="h-5 w-5 text-hh-orange-d" />
				<div>
					<h3 className={HH_H3}>团队招募</h3>
					<p className={HH_MUTED_TEXT_EMPTY}>
						开启招募模式，让其他开发者找到你的作品
					</p>
				</div>
			</div>

			<div className={cn(HH_CARD_BODY, "space-y-6")}>
				{/* 招募开关 */}
				<FormField
					control={form.control}
					name="isRecruiting"
					render={({ field }) => (
						<FormItem
							className={cn(
								HH_CARD_SOFT,
								"flex items-center justify-between p-4",
							)}
						>
							<div className="space-y-0.5">
								<FormLabel className="font-medium text-hh-ink">
									开启团队招募
								</FormLabel>
								<FormDescription className="text-hh-muted">
									作品将在"寻找团队"页面中展示，并显示招募徽章
								</FormDescription>
							</div>
							<FormControl>
								<Switch
									checked={field.value}
									onCheckedChange={field.onChange}
								/>
							</FormControl>
						</FormItem>
					)}
				/>

				{/* 当开启招募时显示详细选项 */}
				{isRecruiting && (
					<div className="space-y-6">
						{/* 招募状态说明 */}
						<FormField
							control={form.control}
							name="recruitmentStatus"
							render={({ field }) => (
								<FormItem>
									<FormLabel>招募状态</FormLabel>
									<FormControl>
										<Input
											{...field}
											placeholder="如：急需前端开发，远程合作优先"
											className={HH_FIELD_INPUT}
										/>
									</FormControl>
									<FormDescription>
										简短说明当前招募状态和偏好
									</FormDescription>
									<FormMessage />
								</FormItem>
							)}
						/>

						{/* 招募岗位标签 */}
						<div className="space-y-4">
							{/* 原 FormLabel 裸用（不在 FormField 内）会让 useFormField
							    抛 "should be used within <FormField>"，P061 编辑页对
							    isRecruiting 项目在基线即白屏崩溃（HEAD 同位同错）；
							    改普通 Label 修复崩溃，字号字重与 FormLabel 默认一致 */}
							<Label>招募岗位标签（最多5个）</Label>

							{/* 已选择的标签 */}
							{selectedRecruitmentTags.length > 0 && (
								<div className="space-y-2">
									<p className="text-sm text-hh-muted">
										已选择 ({selectedRecruitmentTags.length}
										/5)
									</p>
									<div className="flex flex-wrap gap-2">
										{selectedRecruitmentTags.map(
											(tag: string) => (
												<Badge
													key={tag}
													variant="default"
													className={cn(
														HH_TAG,
														"bg-hh-primary pr-1 text-hh-white",
													)}
												>
													{tag}
													<button
														type="button"
														onClick={() =>
															handleRemoveRecruitmentTag(
																tag,
															)
														}
														className="ml-1 rounded-full p-0.5 hover:bg-hh-white/20"
													>
														<X className="h-3 w-3" />
													</button>
												</Badge>
											),
										)}
									</div>
								</div>
							)}

							{/* 预设标签选择 */}
							<div className="grid grid-cols-2 gap-2 md:grid-cols-3 lg:grid-cols-4">
								{RECRUITMENT_TAG_OPTIONS.map((tag) => {
									const isSelected =
										selectedRecruitmentTags.includes(tag);
									const isDisabled =
										!isSelected &&
										selectedRecruitmentTags.length >= 5;

									return (
										<Button
											key={tag}
											type="button"
											variant={
												isSelected
													? "default"
													: "outline"
											}
											size="sm"
											className={cn(
												"h-8 justify-start text-xs",
												isSelected
													? HH_CHIP_SELECTED
													: HH_CHIP_DEFAULT,
											)}
											onClick={() =>
												handleToggleRecruitmentTag(tag)
											}
											disabled={isDisabled}
										>
											{tag}
											{isSelected ? (
												<X className="ml-1 h-3 w-3" />
											) : (
												<Plus className="ml-1 h-3 w-3" />
											)}
										</Button>
									);
								})}
							</div>

							{/* 自定义标签输入 */}
							<div className="flex gap-2">
								<Input
									placeholder="输入自定义招募标签..."
									value={customRecruitmentTag}
									onChange={(e) =>
										setCustomRecruitmentTag(e.target.value)
									}
									onKeyDown={(e) => {
										if (e.key === "Enter") {
											e.preventDefault();
											handleAddCustomRecruitmentTag();
										}
									}}
									disabled={
										selectedRecruitmentTags.length >= 5
									}
									className={cn(HH_FIELD_INPUT, "flex-1")}
								/>
								<Button
									type="button"
									size="sm"
									onClick={handleAddCustomRecruitmentTag}
									disabled={
										!customRecruitmentTag.trim() ||
										selectedRecruitmentTags.includes(
											customRecruitmentTag.trim(),
										) ||
										selectedRecruitmentTags.length >= 5
									}
									className="bg-none bg-hh-primary text-hh-white shadow-hh-primary hover:shadow-[var(--hh-shadow-primary-hover)]"
								>
									<Plus className="h-4 w-4" />
								</Button>
							</div>
						</div>

						{/* 详细描述 */}
						<FormField
							control={form.control}
							name="teamDescription"
							render={({ field }) => (
								<FormItem>
									<FormLabel className="flex items-center gap-2">
										<MessageCircle className="h-4 w-4" />
										团队需求描述
									</FormLabel>
									<FormControl>
										<Textarea
											{...field}
											placeholder="详细描述你在寻找什么样的团队成员，他们需要具备什么技能，将要负责什么工作..."
											className={cn(
												HH_FIELD_TEXTAREA,
												"min-h-[100px]",
											)}
										/>
									</FormControl>
									<FormDescription>
										详细说明你需要的团队成员类型、技能要求、工作内容等
									</FormDescription>
									<FormMessage />
								</FormItem>
							)}
						/>

						{/* 所需技能和团队规模 */}
						<div className="grid grid-cols-1 gap-4 md:grid-cols-2">
							<FormField
								control={form.control}
								name="teamSkills"
								render={({ field }) => (
									<FormItem>
										<FormLabel>所需技能</FormLabel>
										<FormControl>
											<Input
												{...field}
												placeholder="React, Python, UI设计, 产品运营"
												className={HH_FIELD_INPUT}
											/>
										</FormControl>
										<FormDescription>
											用逗号分隔技能关键词
										</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>

							<FormField
								control={form.control}
								name="teamSize"
								render={({ field }) => (
									<FormItem>
										<FormLabel>期望团队规模</FormLabel>
										<FormControl>
											<Input
												{...field}
												type="number"
												min="1"
												max="20"
												placeholder="2"
												value={field.value || ""}
												onChange={(e) => {
													const value =
														e.target.value;
													field.onChange(
														value
															? Number.parseInt(
																	value,
																	10,
																)
															: null,
													);
												}}
												className={HH_FIELD_INPUT}
											/>
										</FormControl>
										<FormDescription>
											希望招募多少人？
										</FormDescription>
										<FormMessage />
									</FormItem>
								)}
							/>
						</div>

						{/* 联系方式 */}
						<FormField
							control={form.control}
							name="contactInfo"
							render={({ field }) => (
								<FormItem>
									<FormLabel className="flex items-center gap-2">
										<Mail className="h-4 w-4" />
										联系方式
									</FormLabel>
									<FormControl>
										<Textarea
											{...field}
											placeholder="感兴趣的伙伴可以通过以下方式联系我：&#10;📧 Email: your@email.com&#10;💬 微信: your_wechat&#10;🐦 Twitter: @yourhandle"
											className={cn(
												HH_FIELD_TEXTAREA,
												"min-h-[80px]",
											)}
										/>
									</FormControl>
									<FormDescription>
										提供多种联系方式，方便其他人联系你
									</FormDescription>
									<FormMessage />
								</FormItem>
							)}
						/>
					</div>
				)}
			</div>
		</div>
	);
}
