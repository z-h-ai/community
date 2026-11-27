"use client";

import { HH_BTN_PRIMARY } from "@/modules/account/auth/components/huahuo-form";
import { cn } from "@community/lib-shared/utils";
import { getLifeStatusLabel } from "@community/lib-shared/utils/life-status";
import { Badge } from "@community/ui/ui/badge";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { AlertCircle, Edit, Plus, User } from "lucide-react";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_H3,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "./huahuo-profile";

interface ProfileCorePreviewProps {
	bio?: string | null;
	userRoleString?: string | null;
	currentWorkOn?: string | null;
	lifeStatus?: string | null;
	onManageCore: () => void;
}

const truncateText = (text: string | null | undefined, maxLength: number) => {
	if (!text) return "";
	return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

const getLifeStatusDisplay = (status: string | null | undefined) => {
	if (!status) return "";

	const label = getLifeStatusLabel(status);
	if (!label) return { label: status, variant: "outline" as const };

	// Return with appropriate variant based on status
	return { label, variant: "default" as const };
};

export function ProfileCorePreview({
	bio,
	userRoleString,
	currentWorkOn,
	lifeStatus,
	onManageCore,
}: ProfileCorePreviewProps) {
	const hasBasicInfo = bio || userRoleString;
	const missingInfo: string[] = [];

	if (!bio) missingInfo.push("个人简介");
	if (!userRoleString) missingInfo.push("主要角色");

	const statusInfo = getLifeStatusDisplay(lifeStatus);

	// 值表 §10.3 .field label：13px/700 --ink（卡内字段小标）
	const fieldLabelClass = "mb-1 block text-[13px] font-bold text-hh-ink";
	// 值表 §10.2 卡内字段格：14px 圆角 fill 底（AC-08，去 dark: 分支）
	const fieldPanelClass = "rounded-[14px] bg-hh-fill p-3";

	if (!hasBasicInfo) {
		return (
			<Card className={cn(HH_CARD, "gap-4")}>
				<CardHeader className="border-b border-hh-line pb-3">
					<CardTitle
						className={cn(
							HH_H3,
							"flex items-center justify-between",
						)}
					>
						<div className="flex items-center gap-2">
							<User className="h-4 w-4" />
							核心档案
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={onManageCore}
							className={cn(
								HH_BTN_SM,
								"rounded-full border border-hh-line bg-hh-surface font-semibold text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-hh-lg",
							)}
						>
							<Plus className="mr-1 h-3 w-3" />
							完善档案
						</Button>
					</CardTitle>
				</CardHeader>
				<CardContent className="pt-4">
					<div className="rounded-[14px] bg-hh-fill p-6 text-center">
						<div className="space-y-3">
							<div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-hh-line bg-hh-surface">
								<AlertCircle className="h-6 w-6 text-hh-muted" />
							</div>
							<div className="space-y-1">
								<p className="text-sm font-bold text-hh-ink">
									核心档案信息待完善
								</p>
								<p className="text-xs leading-[1.6] text-hh-muted">
									缺少：{missingInfo.join("、")}
								</p>
							</div>
							{/* AC-16：bg-black/gray-800 → 值表 §10.1 .btn-primary */}
							<Button
								type="button"
								size="sm"
								onClick={onManageCore}
								className={cn(
									HH_BTN_PRIMARY,
									HH_BTN_SM,
									"mt-2",
								)}
							>
								<Plus className="mr-1 h-3 w-3" />
								完善档案
							</Button>
						</div>
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card className={cn(HH_CARD, "gap-4")}>
			<CardHeader className="border-b border-hh-line pb-3">
				<CardTitle
					className={cn(HH_H3, "flex items-center justify-between")}
				>
					<div className="flex items-center gap-2">
						<User className="h-4 w-4" />
						核心档案
						{missingInfo.length > 0 && (
							// 值表 §10.5 .tag.warn：#FFF4D6/#8A6400（花火唯一警告色对）
							<Badge variant="outline" className={HH_TAG_WARN}>
								待完善
							</Badge>
						)}
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onManageCore}
						className={cn(
							HH_BTN_SM,
							"rounded-full border border-hh-line bg-hh-surface font-semibold text-hh-ink shadow-hh hover:bg-hh-fill hover:shadow-hh-lg",
						)}
					>
						<Edit className="mr-1 h-3 w-3" />
						编辑档案
					</Button>
				</CardTitle>
			</CardHeader>
			<CardContent className="pt-4">
				<div className="space-y-4">
					{bio && (
						<div>
							<label className={fieldLabelClass}>个人简介</label>
							<p className="text-sm leading-[1.6] text-hh-ink">
								{truncateText(bio, 80)}
							</p>
						</div>
					)}

					{(userRoleString || currentWorkOn || lifeStatus) && (
						// MODAL-FIT-R1 X-ORG-2（MAIN 验收亲修）：字段栅格两列封顶+gap-4，
						// 撤 md:grid-cols-3 三列（org 申请页「核心档案」卡 1280 实证三列
						// 值块拥挤，同 BasicInfoSection 病根，统筹三·补口径）
						<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
							{userRoleString && (
								<div className={fieldPanelClass}>
									<label className={fieldLabelClass}>
										主要角色
									</label>
									<p className="text-sm font-bold text-hh-ink">
										{userRoleString}
									</p>
								</div>
							)}

							{currentWorkOn && (
								<div className={fieldPanelClass}>
									<label className={fieldLabelClass}>
										当前在做
									</label>
									<p className="text-sm text-hh-ink">
										{truncateText(currentWorkOn, 30)}
									</p>
								</div>
							)}

							{lifeStatus && (
								<div className={fieldPanelClass}>
									<label className={fieldLabelClass}>
										当前状态
									</label>
									{statusInfo &&
										typeof statusInfo === "object" &&
										statusInfo.label && (
											<Badge
												variant={statusInfo.variant}
												className={HH_TAG_MUTED}
											>
												{statusInfo.label}
											</Badge>
										)}
								</div>
							)}
						</div>
					)}

					{missingInfo.length > 0 && (
						<div className="mt-4 border-t border-hh-line pt-3">
							<div className="flex items-center gap-2 text-xs text-hh-warn-text">
								<AlertCircle className="h-3 w-3" />
								<span>还需完善：{missingInfo.join("、")}</span>
							</div>
						</div>
					)}

					<div className="mt-3 hidden border-t border-hh-line pt-3 md:block">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={onManageCore}
							className="h-auto p-0 text-[13px] font-semibold text-hh-muted hover:bg-transparent hover:text-hh-ink"
						>
							查看和编辑完整档案 →
						</Button>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
