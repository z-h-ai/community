"use client";

import { config } from "@community/config";
import { Button } from "@community/ui/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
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
import { PhoneInput } from "@community/ui/ui/phone-input";
import { zodResolver } from "@hookform/resolvers/zod";
import {
	MailIcon,
	MapPinIcon,
	MessageSquare,
	PhoneIcon,
	User,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useForm } from "react-hook-form";
import { useDebounceCallback } from "usehooks-ts";
import { z } from "zod/v4";
import { WechatQrCodeUpload } from "@account/profile/components/WechatQrCodeUpload";

// 性别选项配置
const GENDER_OPTIONS = [
	{ value: "MALE", label: "男", icon: "👨" },
	{ value: "FEMALE", label: "女", icon: "👩" },
	{ value: "OTHER", label: "其他", icon: "🌈" },
	{ value: "NOT_SPECIFIED", label: "不愿透露", icon: "🤐" },
] as const;

const basicInfoSchema = z.object({
	name: z.string().min(1, "姓名不能为空").max(100, "姓名不能超过100个字符"),
	username: z
		.string()
		.min(2, "用户名至少需要2个字符")
		.max(20, "用户名不能超过20个字符")
		.regex(
			/^[a-zA-Z0-9][a-zA-Z0-9_]*[a-zA-Z0-9]$|^[a-zA-Z0-9]$/,
			"用户名只能包含字母、数字和下划线，不能以下划线开头或结尾",
		),
	region: z.string().max(50, "地区名称不能超过50个字符").optional(),
	gender: z.enum(["MALE", "FEMALE", "OTHER", "NOT_SPECIFIED"]).optional(),
	phoneNumber: z
		.string()
		.regex(/^\+?[1-9]\d{1,14}|1[3-9]\d{9}$|^$/, "手机号格式不正确")
		.optional(),
	wechatId: z.string().max(50, "微信号不能超过50个字符").optional(),
	wechatQrCode: z.string().optional(),
	// email 不进表单 schema：服务端 updateProfileSchema 已收口（email 走账号
	// 安全 + 邮件验证链路），此处保留可编辑输入会伪装成可保存，toast 报成功
	// 但 DB 永不变化（S3ACCT-3 假保存）。email 只读展示见下方 FormItem。
});

type BasicInfoFormValues = z.infer<typeof basicInfoSchema>;

interface BasicInfoDialogProps {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	userId: string; // 添加 userId 参数
	initialData: {
		name?: string | null;
		username?: string | null;
		region?: string | null;
		gender?: string | null;
		phoneNumber?: string | null;
		wechatId?: string | null;
		wechatQrCode?: string | null;
		email?: string | null;
	};
	onSave: (data: BasicInfoFormValues) => Promise<boolean>;
	isLoading?: boolean;
}

export function BasicInfoDialog({
	open,
	onOpenChange,
	userId,
	initialData,
	onSave,
	isLoading,
}: BasicInfoDialogProps) {
	const t = useTranslations();
	const [usernameStatus, setUsernameStatus] = useState<
		"idle" | "checking" | "available" | "taken" | "invalid"
	>("idle");
	const [usernameMessage, setUsernameMessage] = useState("");

	const form = useForm<BasicInfoFormValues>({
		resolver: zodResolver(basicInfoSchema),
		defaultValues: {
			name: initialData.name || "",
			username: initialData.username || "",
			region: initialData.region || "",
			gender: (initialData.gender as any) || undefined,
			phoneNumber: initialData.phoneNumber || "",
			wechatId: initialData.wechatId || "",
			wechatQrCode: initialData.wechatQrCode || "",
		},
	});

	const checkUsername = useCallback(async (username: string) => {
		if (!username || username.length < 2) {
			setUsernameStatus("idle");
			setUsernameMessage("");
			return;
		}

		setUsernameStatus("checking");

		try {
			const response = await fetch(
				`/api/profile/check-username?username=${encodeURIComponent(username)}`,
			);
			const data = await response.json();

			if (response.ok) {
				setUsernameStatus(data.available ? "available" : "taken");
				setUsernameMessage(data.message);
			} else {
				setUsernameStatus("invalid");
				setUsernameMessage(data.error || "检查用户名时出错");
			}
		} catch (error) {
			setUsernameStatus("invalid");
			setUsernameMessage("检查用户名时出错");
		}
	}, []);

	const debouncedCheckUsername = useDebounceCallback(checkUsername, 500);

	const handleSave = async (data: BasicInfoFormValues) => {
		// S3ACCT-2：展示层归一过的同源回读路径（/api/uploads/file/<bucket>/...）
		// 剥回存储 path 再入库，避免把展示 URL 当持久值写脏 DB
		const readPrefix = `/api/uploads/file/${config.storage.bucketNames.public}/`;
		const payload: BasicInfoFormValues = {
			...data,
			wechatQrCode: data.wechatQrCode?.startsWith(readPrefix)
				? data.wechatQrCode.slice(readPrefix.length)
				: data.wechatQrCode,
		};
		const success = await onSave(payload);
		if (success) {
			onOpenChange(false);
		}
	};

	const handleCancel = () => {
		form.reset();
		onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			{/* MODAL-FIT-R1-C（统筹方案 §三）：宽度档 sm:max-w-[700px] 非三档
				口径 → sm:max-w-2xl（672 表单/内容类主档）；外层 flex flex-col +
				max-h + overflow-hidden，滚动收进 body，footer 常驻可点
				（EventRegistrationModal HH_MODAL_BOX 同坑：缺 flex 时
				overflow-hidden 会裁掉 footer、body 永不滚动）；移动端 <901px
				统一底部 sheet 形态。 */}
			<DialogContent className="flex flex-col overflow-hidden max-h-[92vh] sm:max-w-2xl lg:max-h-[88vh] max-lg:top-auto max-lg:bottom-0 max-lg:max-w-none max-lg:translate-y-0 max-lg:rounded-b-none max-lg:rounded-t-[24px]">
				<DialogHeader>
					<DialogTitle className="flex items-center gap-2">
						<User className="h-5 w-5" />
						编辑基本信息
					</DialogTitle>
					<DialogDescription>
						完善您的基本信息，让其他人更好地了解您
					</DialogDescription>
				</DialogHeader>

				<Form {...form}>
					<form
						onSubmit={form.handleSubmit(handleSave)}
						className="flex min-h-0 flex-1 flex-col space-y-6"
					>
						{/* MODAL-FIT-R1-C：滚动收进 body 兜底，DialogFooter 常驻可点，不随字段区滚出视口。 */}
						{/* MODAL-FIT-R1-D 表单字段栅格规范：字段栅格一律 grid-cols-1 sm:grid-cols-2 + gap-4； */}
						{/* 不做三列；纵向行距保持 space-y-4~6（用户反馈要呼吸感，撤销 space-y 压缩方向）。 */}
						<div className="min-h-0 flex-1 space-y-6 overflow-y-auto">
							{/* 基础身份信息 */}
							<div className="space-y-4">
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									<FormField
										control={form.control}
										name="name"
										render={({ field }) => (
											<FormItem>
												<FormLabel>
													{t("profile.name.label")}
												</FormLabel>
												<FormControl>
													<Input
														{...field}
														placeholder={t(
															"profile.name.placeholder",
														)}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>

									<FormField
										control={form.control}
										name="username"
										render={({ field }) => (
											<FormItem>
												<FormLabel>
													{t(
														"profile.basicInfo.username.label",
													)}
												</FormLabel>
												<FormControl>
													<div className="relative">
														<Input
															{...field}
															placeholder={t(
																"profile.basicInfo.username.placeholder",
															)}
															className="pr-8"
															onChange={(e) => {
																field.onChange(
																	e,
																);
																debouncedCheckUsername(
																	e.target
																		.value,
																);
															}}
														/>
														<div className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4">
															{usernameStatus ===
																"checking" && (
																<div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
															)}
															{usernameStatus ===
																"available" && (
																<div className="w-4 h-4 bg-green-500 rounded-full flex items-center justify-center">
																	<div className="w-2 h-2 bg-white rounded-full" />
																</div>
															)}
															{usernameStatus ===
																"taken" && (
																<div className="w-4 h-4 bg-red-500 rounded-full flex items-center justify-center">
																	<div className="w-2 h-2 bg-white rounded-full" />
																</div>
															)}
														</div>
													</div>
												</FormControl>
												<FormDescription>
													独特的用户名，用于个人主页链接，如：/u/yourname
												</FormDescription>
												{usernameMessage && (
													<div
														className={`text-xs mt-1 ${
															usernameStatus ===
															"available"
																? "text-green-600"
																: usernameStatus ===
																			"taken" ||
																		usernameStatus ===
																			"invalid"
																	? "text-red-600"
																	: "text-muted-foreground"
														}`}
													>
														{usernameMessage}
													</div>
												)}
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>
							</div>

							{/* 地区和性别信息 */}
							<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
								{/* 地区信息 */}
								<FormField
									control={form.control}
									name="region"
									render={({ field }) => (
										<FormItem>
											<FormLabel className="flex items-center gap-2">
												<MapPinIcon className="h-4 w-4" />
												所在地区
											</FormLabel>
											<FormControl>
												<Input
													{...field}
													placeholder="如：北京、上海、深圳、远程等"
												/>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>

								{/* 性别信息 */}
								<FormField
									control={form.control}
									name="gender"
									render={({ field }) => (
										<FormItem>
											<FormLabel>性别</FormLabel>
											<FormControl>
												<div className="flex flex-wrap gap-2">
													{GENDER_OPTIONS.map(
														(option) => (
															<Button
																key={
																	option.value
																}
																type="button"
																variant={
																	field.value ===
																	option.value
																		? "default"
																		: "outline"
																}
																size="sm"
																className="h-8 px-3 text-sm"
																onClick={() =>
																	field.onChange(
																		option.value,
																	)
																}
															>
																<span className="mr-1 text-sm">
																	{
																		option.icon
																	}
																</span>
																{option.label}
															</Button>
														),
													)}
												</div>
											</FormControl>
											<FormMessage />
										</FormItem>
									)}
								/>
							</div>

							{/* 联系方式信息：原 md:grid-cols-3 字段三列超口径，MODAL-FIT-R1-D 改两列封顶 */}
							<div className="space-y-4">
								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									<FormField
										control={form.control}
										name="phoneNumber"
										render={({ field }) => (
											<FormItem>
												<FormLabel className="flex items-center gap-2">
													<PhoneIcon className="h-4 w-4" />
													手机号
												</FormLabel>
												<FormControl>
													<PhoneInput
														value={
															field.value || ""
														}
														onChange={(value) =>
															field.onChange(
																value,
															)
														}
														defaultCountry="+86"
														placeholder="请输入手机号"
														showValidation={false}
													/>
												</FormControl>
												<FormDescription>
													手机号将用于联系方式和账号安全，仅互关可见
												</FormDescription>
												<FormMessage />
											</FormItem>
										)}
									/>

									<FormField
										control={form.control}
										name="wechatId"
										render={({ field }) => (
											<FormItem>
												<FormLabel className="flex items-center gap-2">
													<MessageSquare className="h-4 w-4" />
													微信号
												</FormLabel>
												<FormControl>
													<Input
														{...field}
														value={
															field.value || ""
														}
														placeholder="请输入微信号"
													/>
												</FormControl>
												<FormDescription>
													微信号仅互相关注的成员可见
												</FormDescription>
												<FormMessage />
											</FormItem>
										)}
									/>

									{/* email 只读展示：修改走「账号安全」（需邮件验证），
										不再提供假的可编辑入口（S3ACCT-3）。注意：这里脱离
										FormField 渲染，只能用纯元素（FormLabel/FormDescription
										依赖 useFormField 上下文，脱离会 throw） */}
									<FormItem>
										<label className="flex items-center gap-2 text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
											<MailIcon className="h-4 w-4" />
											邮箱
										</label>
										<Input
											value={initialData.email || ""}
											readOnly
											aria-readonly="true"
											placeholder="未绑定邮箱"
											type="email"
											className="text-hh-muted cursor-not-allowed"
											tabIndex={-1}
										/>
										<p className="text-sm text-muted-foreground">
											邮箱用于活动通知与联系，仅互关可见；如需修改请前往
											「账号安全」设置，需完成邮件验证
										</p>
									</FormItem>
								</div>

								{/* 微信二维码上传 */}
								<div className="mt-4">
									<FormField
										control={form.control}
										name="wechatQrCode"
										render={({ field }) => (
											<FormItem>
												<FormControl>
													<WechatQrCodeUpload
														userId={userId}
														currentQrCode={
															field.value
														}
														onSuccess={(
															imageUrl,
														) => {
															field.onChange(
																imageUrl,
															);
														}}
														onRemove={() => {
															field.onChange("");
														}}
														disabled={isLoading}
													/>
												</FormControl>
												<FormMessage />
											</FormItem>
										)}
									/>
								</div>
							</div>
						</div>
						<DialogFooter>
							<Button
								type="button"
								variant="outline"
								onClick={handleCancel}
								disabled={isLoading}
							>
								取消
							</Button>
							<Button type="submit" disabled={isLoading}>
								{isLoading ? "保存中..." : "保存"}
							</Button>
						</DialogFooter>
					</form>
				</Form>
			</DialogContent>
		</Dialog>
	);
}
