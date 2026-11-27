"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_H3,
} from "@/modules/account/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import {
	CircleDotIcon,
	MailIcon,
	MapPinIcon,
	MessageCircleIcon,
	PencilIcon,
	PhoneIcon,
	UserIcon,
	WandSparklesIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast as sonnerToast } from "sonner";

const GENDER_OPTIONS = [
	{ value: "MALE", label: "男" },
	{ value: "FEMALE", label: "女" },
	{ value: "OTHER", label: "其他" },
	{ value: "NOT_SPECIFIED", label: "不愿透露" },
] as const;

interface BasicInfoSectionProps {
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
	onOpenDialog: () => void;
}

export function BasicInfoSection({
	initialData,
	onOpenDialog,
}: BasicInfoSectionProps) {
	const t = useTranslations();
	const router = useRouter();
	const [isGeneratingUsername, setIsGeneratingUsername] = useState(false);
	const genderLabel =
		GENDER_OPTIONS.find((option) => option.value === initialData.gender)
			?.label ?? "未填写";

	/**
	 * DEF-ACCOUNT-006（B4）：接线 POST /api/profile/generate-username——
	 * 此前该端点零前端调用（B2 §3.2 无入口端点簇）。端点语义：无用户名时
	 * 生成并直接落库（幂等：已有用户名原样返回），故按钮仅在未设置用户名
	 * 时出现；成功后 router.refresh() 让服务端页回读最新 username。
	 */
	const handleGenerateUsername = async () => {
		setIsGeneratingUsername(true);
		try {
			const response = await fetch("/api/profile/generate-username", {
				method: "POST",
			});
			const data = await response.json();

			if (!response.ok || !data.success) {
				sonnerToast.error("生成用户名失败", {
					description: data.error || "请稍后重试",
				});
				return;
			}

			sonnerToast.success(
				data.message === "Username already exists"
					? "你已设置过用户名"
					: `已生成并保存用户名：${data.username}`,
			);
			router.refresh();
		} catch {
			sonnerToast.error("生成用户名失败", { description: "请稍后重试" });
		} finally {
			setIsGeneratingUsername(false);
		}
	};

	// 值表 §10.2 卡内字段格：14px 圆角 fill 底（AC-08，去 dark: 分支）
	const fieldClassName = "rounded-[14px] bg-hh-fill p-3";
	// 值表 §10.3 .field label：13px/700 --ink
	const labelClassName =
		"mb-1 flex items-center gap-1.5 text-[13px] font-bold text-hh-ink";
	const valueClassName = "text-sm font-medium text-hh-ink";

	return (
		<Card className={cn(HH_CARD, "gap-4")}>
			<CardHeader className="border-b border-hh-line pb-3">
				<div className="flex items-center justify-between">
					<div>
						<CardTitle
							className={cn(HH_H3, "flex items-center gap-2")}
						>
							<UserIcon className="h-4 w-4" />
							{t("profile.tabs.basicInfo")}
						</CardTitle>
						<CardDescription className="mt-1 text-sm leading-[1.6] text-hh-muted">
							{t("profile.basicInfo.description")}
						</CardDescription>
					</div>
					<Button
						type="button"
						size="sm"
						variant="outline"
						onClick={onOpenDialog}
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
					>
						<PencilIcon className="mr-1 h-3.5 w-3.5" />
						管理
					</Button>
				</div>
			</CardHeader>
			<CardContent className="pt-4">
				{/* MODAL-FIT-R1-E：字段展示栅格两列封顶 + gap-4（用户点名「组织申请拥挤」病根一半） */}
				<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
					<div className={fieldClassName}>
						<label className={labelClassName}>
							<UserIcon className="h-3 w-3" />
							{t("profile.name.label")}
						</label>
						<p className={valueClassName}>
							{initialData.name || "未填写"}
						</p>
					</div>

					<div className={fieldClassName}>
						<label className={labelClassName}>
							<UserIcon className="h-3 w-3" />
							{t("profile.basicInfo.username.label")}
						</label>
						<p className={valueClassName}>
							{initialData.username || "未填写"}
						</p>
						{!initialData.username && (
							<Button
								type="button"
								size="sm"
								variant="outline"
								disabled={isGeneratingUsername}
								onClick={handleGenerateUsername}
								className={cn(HH_BTN_GHOST, HH_BTN_SM, "mt-2")}
							>
								<WandSparklesIcon className="mr-1 h-3.5 w-3.5" />
								{isGeneratingUsername ? "生成中…" : "自动生成"}
							</Button>
						)}
					</div>

					<div className={fieldClassName}>
						<label className={labelClassName}>
							<MapPinIcon className="h-3 w-3" />
							地区
						</label>
						<p className={valueClassName}>
							{initialData.region || "未填写"}
						</p>
					</div>

					<div className={fieldClassName}>
						<label className={labelClassName}>
							<CircleDotIcon className="h-3 w-3" />
							性别
						</label>
						<p className={valueClassName}>{genderLabel}</p>
					</div>

					<div className={fieldClassName}>
						<label className={labelClassName}>
							<PhoneIcon className="h-3 w-3" />
							手机号
						</label>
						<p className={valueClassName}>
							{initialData.phoneNumber || "未填写"}
							<span className="ml-2 text-[10px] font-normal text-hh-muted">
								（仅互关可见）
							</span>
						</p>
					</div>

					<div className={fieldClassName}>
						<label className={labelClassName}>
							<MessageCircleIcon className="h-3 w-3" />
							微信号
						</label>
						<p className={valueClassName}>
							{initialData.wechatId || "未填写"}
							<span className="ml-2 text-[10px] font-normal text-hh-muted">
								（仅互关可见）
							</span>
						</p>
					</div>

					<div className={fieldClassName}>
						<label className={labelClassName}>
							<MailIcon className="h-3 w-3" />
							邮箱
						</label>
						<p className={valueClassName}>
							{initialData.email || "未填写"}
						</p>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
