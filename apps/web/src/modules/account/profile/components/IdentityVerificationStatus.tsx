"use client";

import { HH_BTN_GHOST } from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_H3,
	HH_TAG_HOT,
	HH_TAG_MUTED,
	HH_TAG_WARN,
} from "@/modules/account/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Shield, CheckCircle, AlertCircle, Plus, Settings } from "lucide-react";

interface IdentityVerificationStatusProps {
	hasData: boolean;
	isVerified: boolean;
	onManageIdentity: () => void;
}

export function IdentityVerificationStatus({
	hasData,
	isVerified,
	onManageIdentity,
}: IdentityVerificationStatusProps) {
	const getStatusConfig = () => {
		if (isVerified) {
			return {
				icon: CheckCircle,
				status: "已验证",
				description: "您的身份信息已通过验证",
				statusColor: "text-hh-orange-d",
				bgColor: "bg-hh-orange-soft",
				borderColor: "border-hh-line",
				tagClass: HH_TAG_HOT,
				buttonText: "管理身份信息",
				buttonIcon: Settings,
			};
		}

		if (hasData) {
			return {
				icon: AlertCircle,
				status: "待验证",
				description: "身份信息已填写，等待验证",
				statusColor: "text-hh-warn-text",
				bgColor: "bg-hh-warn-bg",
				borderColor: "border-hh-line",
				tagClass: HH_TAG_WARN,
				buttonText: "管理身份信息",
				buttonIcon: Settings,
			};
		}

		return {
			icon: Shield,
			status: "未填写",
			description: "参与实名活动时需要填写身份信息",
			statusColor: "text-hh-muted",
			bgColor: "bg-hh-fill",
			borderColor: "border-hh-line",
			tagClass: HH_TAG_MUTED,
			buttonText: "填写身份信息",
			buttonIcon: Plus,
		};
	};

	const config = getStatusConfig();
	const StatusIcon = config.icon;
	const ButtonIcon = config.buttonIcon;

	return (
		<Card className={cn(HH_CARD, "gap-4")}>
			<CardHeader className="border-b border-hh-line pb-3">
				<CardTitle
					className={cn(HH_H3, "flex items-center justify-between")}
				>
					<div className="flex items-center gap-2">
						<Shield className="h-4 w-4 text-hh-muted" />
						身份验证
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onManageIdentity}
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
					>
						<ButtonIcon className="mr-1 h-3 w-3" />
						{config.buttonText}
					</Button>
				</CardTitle>
			</CardHeader>
			<CardContent className="pt-4">
				<div
					className={`rounded-[14px] border p-4 ${config.bgColor} ${config.borderColor}`}
				>
					<div className="flex items-start gap-3">
						<StatusIcon
							className={`mt-0.5 h-5 w-5 shrink-0 ${config.statusColor}`}
						/>
						<div className="flex-1 space-y-1">
							<div className="flex items-center gap-2">
								<span
									className={`text-sm font-semibold ${config.statusColor}`}
								>
									{config.status}
								</span>
								{isVerified && (
									<div className={config.tagClass}>
										已验证
									</div>
								)}
							</div>
							<p className="text-xs leading-[1.6] text-hh-muted">
								{config.description}
							</p>
						</div>
					</div>
				</div>

				<div className="mt-3 border-t border-hh-line pt-3">
					<div className="space-y-1 text-xs leading-[1.6] text-hh-muted">
						<p>• 身份信息严格保密，仅用于实名制活动验证</p>
						<p>• 快递信息仅在奖品邮寄时使用</p>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
