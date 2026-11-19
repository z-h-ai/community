"use client";

import {
	HH_H3,
	HH_MUTED_TEXT_EMPTY,
} from "@/modules/public/projects/components/huahuo-projects";
import { ProjectStage } from "@community/lib-shared/prisma-enums";
import { cn } from "@community/lib-shared/utils";
import { Label } from "@community/ui/ui/label";
import { RadioGroup, RadioGroupItem } from "@community/ui/ui/radio-group";
import {
	Code,
	Lightbulb,
	Rocket,
	TrendingUp,
	Trophy,
	Users,
	Wrench,
} from "lucide-react";

/**
 * P062 阶段选择器（花火形态）· 工单 IMPL-R1-11
 *
 * 视觉：旧彩虹阶段色（yellow/blue/green/emerald/purple/indigo/amber 边框+
 * 底色）全部弃用，统一 §10.3 选项卡语言——未选中 surface 底 + 1px line，
 * 选中 ink 边（§1.1 边线加深 #141413/60）+ orange-soft 底 + orange-d 图标
 * （D 系列主操作橙、但「选中态」不整片橙底，保留 C-05 语义层次）；
 * tooltip 走 ink 深底白字。
 *
 * 行为零改动：PROJECT_STAGE_OPTIONS 的 value/label/description、RadioGroup
 * 受控 value/onChange、选中项 tooltip 条件渲染全部原样。
 */

const PROJECT_STAGE_OPTIONS = [
	{
		value: ProjectStage.IDEA_VALIDATION,
		label: "💡 想法验证",
		description: "概念构思、市场调研、可行性分析、团队组建、合伙人寻找",
		icon: Lightbulb,
	},
	{
		value: ProjectStage.DEVELOPMENT,
		label: "🔧 产品开发",
		description: "原型制作、MVP开发、产品迭代、技术架构搭建、核心功能实现",
		icon: Code,
	},
	{
		value: ProjectStage.LAUNCH,
		label: "🚀 产品发布",
		description: "产品正式发布、初期用户获取、市场验证、用户反馈收集",
		icon: Rocket,
	},
	{
		value: ProjectStage.GROWTH,
		label: "📈 用户增长",
		description: "用户规模扩张、产品优化迭代、运营策略执行、市场推广",
		icon: TrendingUp,
	},
	{
		value: ProjectStage.MONETIZATION,
		label: "💰 商业变现",
		description: "盈利模式验证、收入增长、商业模式优化、付费用户转化",
		icon: Wrench,
	},
	{
		value: ProjectStage.FUNDING,
		label: "💼 融资扩张",
		description: "寻求投资、融资谈判、团队扩张、业务规模化",
		icon: Users,
	},
	{
		value: ProjectStage.COMPLETED,
		label: "🎯 项目完结",
		description: "成功退出、被收购、转型、项目暂停、归档或失败总结",
		icon: Trophy,
	},
];

interface ProjectStageSelectorProps {
	value: ProjectStage;
	onChange: (stage: ProjectStage) => void;
	showTitle?: boolean;
}

export function ProjectStageSelector({
	value,
	onChange,
	showTitle = true,
}: ProjectStageSelectorProps) {
	return (
		<div className="space-y-4">
			{showTitle && (
				<div>
					<h4 className={cn(HH_H3, "mb-1")}>项目阶段</h4>
					<p className={HH_MUTED_TEXT_EMPTY}>
						选择项目当前所处的阶段
					</p>
				</div>
			)}

			<RadioGroup
				value={value}
				onValueChange={(newValue) => onChange(newValue as ProjectStage)}
				className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3"
			>
				{PROJECT_STAGE_OPTIONS.map((option) => {
					const IconComponent = option.icon;
					const isSelected = value === option.value;

					return (
						<div key={option.value} className="relative">
							<Label
								htmlFor={option.value}
								className={cn(
									"flex cursor-pointer items-center space-x-3 rounded-[14px] border px-3.5 py-2.5 transition-[border-color,background-color,box-shadow] duration-200 ease-hh hover:shadow-hh",
									isSelected
										? "border-hh-ink/60 bg-hh-orange-soft shadow-none"
										: "border-hh-line bg-hh-surface hover:border-hh-muted/40",
								)}
							>
								<RadioGroupItem
									value={option.value}
									id={option.value}
								/>
								<IconComponent
									className={cn(
										"h-4 w-4",
										isSelected
											? "text-hh-orange-d"
											: "text-hh-muted",
									)}
								/>
								<span
									className={cn(
										"text-sm font-semibold",
										isSelected
											? "text-hh-ink"
											: "text-hh-ink/80",
									)}
								>
									{option.label}
								</span>
							</Label>

							{/* Tooltip */}
							{isSelected && (
								<div className="absolute top-full left-1/2 z-10 mt-2 w-fit -translate-x-1/2 rounded-[10px] bg-hh-ink px-3 py-2 text-xs whitespace-nowrap text-hh-white shadow-hh-lg">
									{option.description}
									<div className="absolute bottom-full left-1/2 h-0 w-0 -translate-x-1/2 border-r-4 border-b-4 border-l-4 border-transparent border-b-hh-ink" />
								</div>
							)}
						</div>
					);
				})}
			</RadioGroup>
		</div>
	);
}
