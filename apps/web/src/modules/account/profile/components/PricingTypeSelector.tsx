"use client";

import { PricingType } from "@community/lib-shared/prisma-enums";
import { cn } from "@community/lib-shared/utils";
import { Label } from "@community/ui/ui/label";
import { RadioGroup, RadioGroupItem } from "@community/ui/ui/radio-group";
import { Banknote, Crown, Gift, Zap } from "lucide-react";

/**
 * 值表 §10.5 标签三色口径（AC-07，花火无 green/blue/purple 色系）：
 * 免费→hot（orange-soft/orange-d）、付费→warn（#FFF4D6/#8A6400）、
 * 免费增值/暂未决定→默认（fill/muted）。选中态按 C-05 用 ink 边
 * （选中不是橙），未选中 1px line。
 */
type PricingTone = "hot" | "warn" | "muted";

const PRICING_TYPE_OPTIONS: Array<{
	value: PricingType | null;
	label: string;
	description: string;
	icon: typeof Gift;
	tone: PricingTone;
}> = [
	{
		value: PricingType.FREE,
		label: "免费",
		description: "完全免费，无需付费",
		icon: Gift,
		tone: "hot",
	},
	{
		value: PricingType.PAID,
		label: "付费",
		description: "需要一次性或订阅付费",
		icon: Banknote,
		tone: "warn",
	},
	{
		value: PricingType.FREEMIUM,
		label: "免费增值",
		description: "基础免费，高级功能收费",
		icon: Crown,
		tone: "muted",
	},
	{
		value: null,
		label: "暂未决定",
		description: "还在考虑定价策略",
		icon: Zap,
		tone: "muted",
	},
];

/** 值表 §10.5 tone → 选中卡底色/图标与标签字色（与 HH_TAG_HOT/HH_TAG_WARN/
 * HH_TAG_MUTED 三色口径同底同字：orange-soft/orange-d、#FFF4D6/#8A6400、
 * fill/muted） */
const TONE_SELECTED: Record<PricingTone, { bg: string; text: string }> = {
	hot: { bg: "bg-hh-orange-soft", text: "text-hh-orange-d" },
	warn: { bg: "bg-hh-warn-bg", text: "text-hh-warn-text" },
	muted: { bg: "bg-hh-fill", text: "text-hh-muted" },
};

interface PricingTypeSelectorProps {
	value: PricingType | null;
	onChange: (pricingType: PricingType | null) => void;
	showTitle?: boolean;
}

export function PricingTypeSelector({
	value,
	onChange,
	showTitle = true,
}: PricingTypeSelectorProps) {
	return (
		<div className="space-y-4">
			{showTitle && (
				<div>
					<h4 className="font-medium text-sm mb-1">定价模式</h4>
					<p className="text-xs text-muted-foreground">
						选择你的产品定价策略
					</p>
				</div>
			)}

			<RadioGroup
				value={value || "null"}
				onValueChange={(newValue) =>
					onChange(
						newValue === "null" ? null : (newValue as PricingType),
					)
				}
				className="grid grid-cols-1 gap-4 sm:grid-cols-2"
			>
				{PRICING_TYPE_OPTIONS.map((option) => {
					const IconComponent = option.icon;
					const isSelected = value === option.value;

					return (
						<div key={option.value || "null"} className="relative">
							<Label
								htmlFor={option.value || "null"}
								className={cn(
									"flex cursor-pointer items-center space-x-3 rounded-[14px] border p-4 transition-all hover:shadow-sm",
									isSelected
										? cn(
												// C-05：选中态 ink 边（不是橙）
												"border-hh-ink",
												TONE_SELECTED[option.tone].bg,
											)
										: "border-hh-line bg-hh-surface hover:border-hh-line",
								)}
							>
								<RadioGroupItem
									value={option.value || "null"}
									id={option.value || "null"}
								/>
								<div className="flex-1 space-y-1">
									<div className="flex items-center gap-2">
										<IconComponent
											className={cn(
												"h-4 w-4",
												isSelected
													? TONE_SELECTED[option.tone]
															.text
													: "text-hh-muted",
											)}
										/>
										<Label
											htmlFor={option.value || "null"}
											className={cn(
												"cursor-pointer text-sm font-medium",
												isSelected
													? TONE_SELECTED[option.tone]
															.text
													: "text-hh-ink",
											)}
										>
											{option.label}
										</Label>
									</div>
								</div>
							</Label>

							{/* Tooltip（浮层：值表 §10.5 sp-item 14px 圆角 + hh token） */}
							{isSelected && (
								<div className="absolute top-full left-1/2 z-10 mt-2 -translate-x-1/2 rounded-[14px] border border-hh-line bg-hh-ink px-3 py-2 text-xs text-hh-white shadow-hh-lg whitespace-nowrap">
									{option.description}
									<div className="absolute bottom-full left-1/2 -translate-x-1/2 border-r-4 border-b-4 border-l-4 border-transparent border-b-hh-ink" />
								</div>
							)}
						</div>
					);
				})}
			</RadioGroup>
		</div>
	);
}
