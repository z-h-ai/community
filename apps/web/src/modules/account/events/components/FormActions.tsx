import {
	HH_BTN_GHOST,
	HH_BTN_PRIMARY,
} from "@/modules/account/auth/components/huahuo-form";
import { Button } from "@community/ui/ui/button";
import type { UseFormHandleSubmit } from "react-hook-form";
import { toast } from "sonner";
import type { EventFormData } from "./types";

interface FormActionsProps {
	onSubmit: (data: any, status?: "DRAFT" | "PUBLISHED") => void;
	onSaveAsTemplate?: (data: any) => void;
	handleSubmit: UseFormHandleSubmit<EventFormData>;
	// T-EV2-03: 保存草稿不走全量校验，由父组件直接以当前表单值构造 payload
	onSaveDraft: () => void;
	isLoading?: boolean;
	isEdit?: boolean;
	isEditMode?: boolean;
	hideTemplateAction?: boolean;
}

export function FormActions({
	onSubmit,
	onSaveAsTemplate,
	handleSubmit,
	onSaveDraft,
	isLoading = false,
	isEdit = false,
	isEditMode = false,
	hideTemplateAction = false,
}: FormActionsProps) {
	const handleSaveAsTemplate = () => {
		handleSubmit(
			(data) => {
				console.log("Saving as template with data:", data);
				onSaveAsTemplate?.(data);
			},
			(errors) => {
				console.error("Form validation errors (template):", errors);
				// 显示具体的验证错误
				const errorMessages = Object.entries(errors)
					.map(([field, error]) => {
						const fieldName =
							{
								title: "活动标题",
								richContent: "活动详情",
								startTime: "开始时间",
								endTime: "结束时间",
								location: "活动地点",
							}[field] || field;
						return `${fieldName}: ${error?.message || "验证失败"}`;
					})
					.join("\n");
				toast.error(`保存模板失败，请完善以下字段：\n${errorMessages}`);
			},
		)();
	};

	// T-EV2-03: 草稿保存跳过 form 全量校验，仅要求 title（前后端口径一致）
	const handleSaveDraft = () => {
		onSaveDraft();
	};

	return (
		<div className="flex flex-wrap justify-end gap-3">
			{onSaveAsTemplate && !hideTemplateAction && (
				<Button
					type="button"
					variant="secondary"
					disabled={isLoading}
					onClick={handleSaveAsTemplate}
					className={HH_BTN_GHOST}
				>
					保存为模板
				</Button>
			)}
			<Button
				type="button"
				variant="outline"
				disabled={isLoading}
				onClick={handleSaveDraft}
				className={HH_BTN_GHOST}
			>
				{isLoading ? "保存中..." : "保存草稿"}
			</Button>
			<Button
				type="submit"
				disabled={isLoading}
				className={HH_BTN_PRIMARY}
			>
				{isLoading
					? isEditMode
						? "更新中..."
						: "发布中..."
					: isEditMode
						? "更新模板"
						: isEdit
							? "更新活动"
							: "发布活动"}
			</Button>
		</div>
	);
}
