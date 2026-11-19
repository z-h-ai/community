"use client";

import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import {
	HH_BTN_SM,
	HH_CARD,
	HH_CARD_DASHED,
	HH_H3,
} from "@/modules/account/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { HandHeart, Search, Edit, Plus, AlertCircle } from "lucide-react";

interface ResourceMatchingPreviewProps {
	whatICanOffer?: string | null;
	whatIAmLookingFor?: string | null;
	onManageResourceMatching: () => void;
}

const truncateText = (text: string | null | undefined, maxLength: number) => {
	if (!text) return "";
	return text.length > maxLength ? `${text.slice(0, maxLength)}...` : text;
};

export function ResourceMatchingPreview({
	whatICanOffer,
	whatIAmLookingFor,
	onManageResourceMatching,
}: ResourceMatchingPreviewProps) {
	const hasInfo = whatICanOffer || whatIAmLookingFor;
	const missingInfo: string[] = [];

	if (!whatICanOffer) missingInfo.push("能提供的帮助");
	if (!whatIAmLookingFor) missingInfo.push("寻找的合作");

	if (!hasInfo) {
		return (
			<Card id="resource-matching" className={cn(HH_CARD, "gap-4")}>
				<CardHeader className="border-b border-hh-line pb-3">
					<CardTitle
						className={cn(
							HH_H3,
							"flex items-center justify-between",
						)}
					>
						<div className="flex items-center gap-2">
							<HandHeart className="h-4 w-4 text-hh-muted" />
							资源匹配
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={onManageResourceMatching}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<Plus className="mr-1 h-3 w-3" />
							添加匹配信息
						</Button>
					</CardTitle>
				</CardHeader>
				<CardContent className="pt-4">
					<div className={cn(HH_CARD_DASHED, "bg-hh-bg")}>
						<div className="space-y-3">
							<div className="mx-auto flex size-10 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
								<HandHeart className="size-[18px]" />
							</div>
							<div className="space-y-1">
								<p className="text-sm font-bold text-hh-ink">
									还没有填写资源匹配信息
								</p>
								<p className="text-xs leading-[1.6] text-hh-muted">
									描述您能提供的帮助和寻找的合作，促进资源互换
								</p>
							</div>
							<Button
								type="button"
								size="sm"
								onClick={onManageResourceMatching}
								className={cn(
									HH_BTN_PRIMARY,
									HH_BTN_SM,
									"mt-2",
								)}
							>
								<Plus className="mr-1 h-3 w-3" />
								添加匹配信息
							</Button>
						</div>
					</div>
				</CardContent>
			</Card>
		);
	}

	return (
		<Card id="resource-matching" className={cn(HH_CARD, "gap-4")}>
			<CardHeader className="border-b border-hh-line pb-3">
				<CardTitle
					className={cn(HH_H3, "flex items-center justify-between")}
				>
					<div className="flex items-center gap-2">
						<HandHeart className="h-4 w-4 text-hh-muted" />
						资源匹配
						{missingInfo.length > 0 && (
							<span className="text-xs font-bold text-hh-warn-text">
								(待完善)
							</span>
						)}
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onManageResourceMatching}
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
					>
						<Edit className="mr-1 h-3 w-3" />
						编辑匹配
					</Button>
				</CardTitle>
			</CardHeader>
			<CardContent className="pt-4">
				<div className="space-y-4">
					{whatICanOffer && (
						<div>
							<div className="flex items-center gap-2 mb-2">
								<HandHeart className="h-4 w-4 text-hh-muted" />
								<label className="font-brand text-[11px] uppercase tracking-wide text-hh-muted">
									我能提供什么
								</label>
							</div>
							<p className="pl-6 text-sm leading-[1.7] text-hh-ink">
								{truncateText(whatICanOffer, 100)}
							</p>
						</div>
					)}

					{whatIAmLookingFor && (
						<div>
							<div className="flex items-center gap-2 mb-2">
								<Search className="h-4 w-4 text-hh-muted" />
								<label className="font-brand text-[11px] uppercase tracking-wide text-hh-muted">
									我在寻找什么
								</label>
							</div>
							<p className="pl-6 text-sm leading-[1.7] text-hh-ink">
								{truncateText(whatIAmLookingFor, 100)}
							</p>
						</div>
					)}

					{missingInfo.length > 0 && (
						<div className="mt-4 border-t border-hh-line pt-3">
							<div className="flex items-center gap-2 text-xs font-medium text-hh-warn-text">
								<AlertCircle className="h-3 w-3" />
								<span>还需完善：{missingInfo.join("、")}</span>
							</div>
						</div>
					)}

					<div className="mt-3 border-t border-hh-line pt-3">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={onManageResourceMatching}
							className="h-auto p-0 text-xs font-bold text-hh-muted transition-colors duration-200 ease-hh hover:bg-transparent hover:text-hh-orange-d"
						>
							查看和编辑完整资源匹配信息 →
						</Button>
					</div>
				</div>
			</CardContent>
		</Card>
	);
}
