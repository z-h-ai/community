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
	HH_TAG_MUTED,
} from "@/modules/account/profile/components/huahuo-profile";
import { cn } from "@community/lib-shared/utils";
import { Button } from "@community/ui/ui/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@community/ui/ui/card";
import { Star, Edit, Plus } from "lucide-react";

interface SkillsPreviewProps {
	skills: string[];
	onManageSkills: () => void;
	maxDisplay?: number;
}

export function SkillsPreview({
	skills = [],
	onManageSkills,
	maxDisplay = 6,
}: SkillsPreviewProps) {
	const displaySkills = skills.slice(0, maxDisplay);
	const hiddenCount = skills.length - maxDisplay;

	if (skills.length === 0) {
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
							<Star className="h-4 w-4 text-hh-muted" />
							核心技能
						</div>
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={onManageSkills}
							className={cn(HH_BTN_GHOST, HH_BTN_SM)}
						>
							<Plus className="mr-1 h-3 w-3" />
							添加技能
						</Button>
					</CardTitle>
				</CardHeader>
				<CardContent className="pt-4">
					{/* 空态（值表 §10.2 .card.dashed + .badge i 40px orange-soft 圆形图标位） */}
					<div className={cn(HH_CARD_DASHED, "bg-hh-bg")}>
						<div className="space-y-3">
							<div className="mx-auto flex size-10 items-center justify-center rounded-full bg-hh-orange-soft text-hh-orange">
								<Star className="size-[18px]" />
							</div>
							<div className="space-y-1">
								<p className="text-sm font-bold text-hh-ink">
									还没有添加技能
								</p>
								<p className="text-xs leading-[1.6] text-hh-muted">
									添加您擅长的技能，让其他人更好地了解您
								</p>
							</div>
							<Button
								type="button"
								size="sm"
								onClick={onManageSkills}
								className={cn(
									HH_BTN_PRIMARY,
									HH_BTN_SM,
									"mt-2",
								)}
							>
								<Plus className="mr-1 h-3 w-3" />
								添加技能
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
						<Star className="h-4 w-4 text-hh-muted" />
						核心技能
						<span className="font-brand text-xs text-hh-muted">
							({skills.length} 项)
						</span>
					</div>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onManageSkills}
						className={cn(HH_BTN_GHOST, HH_BTN_SM)}
					>
						<Edit className="mr-1 h-3 w-3" />
						管理技能
					</Button>
				</CardTitle>
			</CardHeader>
			<CardContent className="pt-4">
				{/* 技能 chips（值表 §10.5 .tag 语言） */}
				<div className="flex flex-wrap gap-2">
					{displaySkills.map((skill) => (
						<span key={skill} className={HH_TAG_MUTED}>
							{skill}
						</span>
					))}
					{hiddenCount > 0 && (
						<button
							type="button"
							className={cn(
								HH_TAG_MUTED,
								"cursor-pointer transition-colors duration-200 ease-hh hover:bg-hh-orange-soft hover:text-hh-orange-d",
							)}
							onClick={(e) => {
								e.preventDefault();
								onManageSkills();
							}}
						>
							+{hiddenCount} 更多
						</button>
					)}
				</div>

				{skills.length > 0 && (
					<div className="mt-3 border-t border-hh-line pt-3">
						<button
							type="button"
							onClick={onManageSkills}
							className="text-xs font-bold text-hh-muted transition-colors duration-200 ease-hh hover:text-hh-orange-d"
						>
							查看和编辑所有技能 →
						</button>
					</div>
				)}
			</CardContent>
		</Card>
	);
}
